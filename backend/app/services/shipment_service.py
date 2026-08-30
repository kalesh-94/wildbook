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
from typing import Optional

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.base import OrderStatus
from app.models.order import Order, OrderStatusHistory
from app.models.shipment import Shipment
from app.services import email_service, shiprocket_service

logger = logging.getLogger("shipment")


def map_shiprocket_status(raw_status: str) -> Optional[OrderStatus]:
    """Map a raw Shiprocket status string onto our OrderStatus. None = ignore."""
    s = (raw_status or "").strip().upper()
    if not s:
        return None
    if "RTO" in s or "CANCEL" in s or "LOST" in s:
        return OrderStatus.CANCELLED
    if "DELIVERED" in s:
        return OrderStatus.DELIVERED
    if any(k in s for k in ("PICKED", "TRANSIT", "OUT FOR DELIVERY", "DISPATCH", "SHIPPED")):
        return OrderStatus.SHIPPED
    if any(k in s for k in ("PICKUP", "NEW", "PACK", "MANIFEST", "AWB")):
        return OrderStatus.PACKED
    return None


def apply_tracking_update(awb_code: str, raw_status: str) -> bool:
    """Apply a Shiprocket status webhook: update the shipment + order status.

    Idempotent-ish (only writes a history row when the mapped status changes).
    Resilient — never raises. Returns True if the order status was advanced.
    """
    db = SessionLocal()
    try:
        sh = db.query(Shipment).filter(Shipment.awb_code == awb_code).first()
        if sh is None:
            logger.info("webhook: no shipment for awb=%s", awb_code)
            return False
        sh.status = raw_status
        order = sh.order
        new_status = map_shiprocket_status(raw_status)
        advanced = False
        if new_status and order is not None and order.status != new_status:
            order.status = new_status
            order.status_history.append(
                OrderStatusHistory(status=new_status, note=f"Shiprocket update: {raw_status}")
            )
            advanced = True
        db.commit()
        if advanced and order is not None:
            try:
                email_service.send_order_status_email(
                    order.customer_email, order.customer_name, order.order_number, new_status.value
                )
            except Exception:  # noqa: BLE001
                logger.warning("webhook: status email failed for %s", order.order_number)
        return advanced
    except Exception:  # noqa: BLE001
        logger.exception("webhook: apply_tracking_update failed for awb=%s", awb_code)
        db.rollback()
        return False
    finally:
        db.close()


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

    # 2) Assign AWB (the tracking number) — THIS charges the wallet. Assign the
    #    cheapest serviceable courier explicitly to control cost.
    if shipment.shipment_id and not shipment.awb_code:
        courier_id = None
        try:
            courier_id = shiprocket_service.cheapest_courier_id(order.pincode)
        except Exception:  # noqa: BLE001
            logger.warning("shipment: cheapest-courier lookup failed for %s", order.order_number)
        awb = shiprocket_service.assign_awb(shipment.shipment_id, courier_id=courier_id)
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

    # 4) Once an AWB (tracking label) exists, the order is PACKED — ready to ship,
    #    label generated — NOT yet Shipped. It only becomes Shipped when the courier
    #    actually picks it up (Shiprocket 'PICKED'/'TRANSIT' webhook -> SHIPPED via
    #    apply_tracking_update). Keeping it at PACKED preserves the customer's
    #    cancellation window (cancel is allowed up to the moment of pickup).
    if shipment.awb_code and order.status not in (OrderStatus.PACKED, OrderStatus.SHIPPED, OrderStatus.DELIVERED):
        order.status = OrderStatus.PACKED
        order.status_history.append(
            OrderStatusHistory(
                status=OrderStatus.PACKED,
                note=f"Packed - label generated via {shipment.courier_name} "
                f"(AWB {shipment.awb_code}); awaiting courier pickup",
            )
        )
        db.commit()
        try:
            email_service.send_order_status_email(
                order.customer_email, order.customer_name, order.order_number, OrderStatus.PACKED.value
            )
        except Exception:  # noqa: BLE001
            logger.warning("shipment: packed email failed for %s", order.order_number)
