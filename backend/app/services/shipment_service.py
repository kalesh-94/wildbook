"""Orchestrates Shiprocket shipment creation for a paid order.

Runs as a background task after payment is confirmed (trigger = automatic on
payment). Design guarantees:
- **No-op when disabled** (`shiprocket_enabled=false`) — safe to deploy dormant.
- **Idempotent** — re-running skips work already done (checks the Shipment row);
  won't double-create even if /verify and the webhook both fire.
- **Resilient** — never raises into the caller; a partial failure (e.g. empty
  wallet at AWB) leaves the order paid/confirmed with the Shipment row recording
  how far it got, so an admin can retry.
"""
import json
import logging

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.base import OrderStatus
from app.models.order import Order, OrderStatusHistory
from app.models.shipment import Shipment
from app.services import email_service, shiprocket_service

logger = logging.getLogger("shipment")


def create_shipment_for_order(order_id: int) -> None:
    """Background entrypoint: build the Shiprocket shipment for a paid order."""
    if not shiprocket_service.is_enabled():
        return
    db = SessionLocal()
    try:
        order = db.get(Order, order_id)
        if order is None:
            logger.warning("shipment: order_id=%s not found", order_id)
            return
        _process(db, order)
    except Exception:  # noqa: BLE001 - must never break the (already-paid) order
        logger.exception("shipment: creation failed for order_id=%s", order_id)
        db.rollback()
    finally:
        db.close()


def ship_order(db: Session, order: Order) -> "Shipment":
    """Synchronous shipment creation for the admin 'Ship'/retry button.

    Returns the Shipment row (awb_code may be None if the AWB step couldn't
    complete, e.g. empty wallet). Raises on a hard failure (e.g. create rejected)
    so the admin sees the reason.
    """
    _process(db, order)
    return db.query(Shipment).filter(Shipment.order_id == order.id).first()


def _process(db: Session, order: Order) -> None:
    shipment = db.query(Shipment).filter(Shipment.order_id == order.id).first()
    if shipment and shipment.awb_code:
        return  # already fully shipped — idempotent no-op
    if shipment is None:
        shipment = Shipment(order_id=order.id)
        db.add(shipment)

    # 1) Create the Shiprocket order (no wallet charge yet).
    if not shipment.shiprocket_order_id:
        created = shiprocket_service.create_shipment(order)
        shipment.shiprocket_order_id = created["shiprocket_order_id"]
        shipment.shipment_id = created["shipment_id"]
        shipment.status = created.get("status")
        shipment.raw_response = json.dumps(created["raw"], default=str)[:6000]
        db.commit()

    # 2) Assign AWB (the tracking number) — THIS charges the wallet.
    if shipment.shipment_id and not shipment.awb_code:
        awb = shiprocket_service.assign_awb(shipment.shipment_id)
        shipment.awb_code = awb.get("awb_code")
        shipment.courier_name = awb.get("courier_name")
        if shipment.awb_code:
            # Public tracking URL — confirmed/adjusted during the live go-live test (S8).
            shipment.tracking_url = f"https://shiprocket.co/tracking/{shipment.awb_code}"
        db.commit()

    # 3) Schedule pickup (best-effort — never fatal).
    if shipment.shipment_id:
        try:
            shiprocket_service.schedule_pickup(shipment.shipment_id)
        except Exception:  # noqa: BLE001
            logger.warning("shipment: pickup scheduling failed for %s", order.order_number)

    # 4) Once an AWB exists, move the order to Shipped and email the buyer.
    if shipment.awb_code and order.status != OrderStatus.SHIPPED:
        order.status = OrderStatus.SHIPPED
        order.status_history.append(
            OrderStatusHistory(
                status=OrderStatus.SHIPPED,
                note=f"Shipped via {shipment.courier_name} (AWB {shipment.awb_code})",
            )
        )
        db.commit()
        try:
            email_service.send_order_status_email(
                order.customer_email, order.customer_name, order.order_number, OrderStatus.SHIPPED.value
            )
        except Exception:  # noqa: BLE001
            logger.warning("shipment: tracking email failed for %s", order.order_number)
