"""Admin order management.

Live endpoints consumed by AdminDashboard.tsx:
- GET /api/admin/orders                  -> {orders: [...]} (exact frontend shape)
- PUT /api/admin/orders/{order_id}/status -> {message}

Additive (admin panel): order detail, invoice PDF, CSV export.
"""
import csv
import io
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
from app.models.base import OrderStatus
from app.models.order import Order
from app.models.user import User
from app.schemas.admin import AdminOrderListOut, AdminOrderOut, StatusUpdate
from app.schemas.common import Message
from app.services import order_service, shipment_service, shiprocket_service
from app.services.invoice_service import generate_invoice_pdf

router = APIRouter(prefix="/api/admin/orders", tags=["admin-orders"])


def _parse_status(raw: str) -> OrderStatus:
    for s in OrderStatus:
        if s.value.lower() == raw.strip().lower():
            return s
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail=f"Invalid status. Allowed: {', '.join(s.value for s in OrderStatus)}",
    )


def _get_order_or_404(db: Session, order_id: int) -> Order:
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


@router.get("", response_model=AdminOrderListOut)
def list_orders(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    q = db.query(Order)
    if status_filter:
        q = q.filter(Order.status == _parse_status(status_filter))
    orders = q.order_by(Order.created_at.desc()).all()
    return AdminOrderListOut(orders=[AdminOrderOut.from_order(o) for o in orders])


@router.get("/{order_id}", response_model=AdminOrderOut)
def get_order(order_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return AdminOrderOut.from_order(_get_order_or_404(db, order_id))


@router.put("/{order_id}/status", response_model=Message)
def update_status(
    order_id: int,
    payload: StatusUpdate,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    order = _get_order_or_404(db, order_id)
    new_status = _parse_status(payload.status)
    old_status = order.status.value

    order_service.update_order_status(
        db, order, new_status,
        changed_by_user_id=admin.id,
        note=f"Changed by {admin.username}",
        background_tasks=background_tasks,
    )
    write_audit_log(
        db, action="order.status.update", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="order", entity_id=order.order_number, ip_address=client_ip(request),
        detail={"from": old_status, "to": new_status.value},
    )
    return Message(message="Order status updated successfully")


@router.post("/{order_id}/ship")
def ship_order(
    order_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Manually create/retry the Shiprocket shipment for an order (admin button)."""
    if not shiprocket_service.is_enabled():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Shiprocket is not enabled")
    order = _get_order_or_404(db, order_id)
    try:
        shipment = shipment_service.ship_order(db, order)
    except Exception as exc:  # noqa: BLE001 - surface the reason to the admin
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Shipment failed: {exc}")
    write_audit_log(
        db, action="order.ship", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="order", entity_id=order.order_number, ip_address=client_ip(request),
        detail={"awb": shipment.awb_code if shipment else None},
    )
    has_awb = bool(shipment and shipment.awb_code)
    return {
        "awb_code": shipment.awb_code if shipment else None,
        "courier_name": shipment.courier_name if shipment else None,
        "tracking_url": shipment.tracking_url if shipment else None,
        "shipment_status": shipment.status if shipment else None,
        "message": "Shipment booked with tracking number." if has_awb
        else "Order created in Shiprocket, but no AWB yet — check wallet balance and retry.",
    }


@router.get("/{order_id}/track")
def track_order(order_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    """Live courier tracking for an order (admin)."""
    order = _get_order_or_404(db, order_id)
    sh = order.shipment
    if not sh or not sh.awb_code:
        return {"tracked": False, "message": "No tracking number yet for this order."}
    try:
        data = shiprocket_service.track(sh.awb_code)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Tracking failed: {exc}")
    return {"tracked": True, "awb_code": sh.awb_code, "courier_name": sh.courier_name, **data}


@router.post("/{order_id}/cancel", response_model=Message)
def cancel_order_admin(
    order_id: int,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Admin cancels an order (refund + shipment cancel + stock restore). Pre-ship only."""
    order = _get_order_or_404(db, order_id)
    try:
        order_service.cancel_order(
            db, order, changed_by_user_id=admin.id,
            reason=f"Cancelled by admin {admin.username}", background_tasks=background_tasks,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except Exception as exc:  # noqa: BLE001 - refund/gateway failure
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Could not cancel: {exc}")
    write_audit_log(
        db, action="order.cancel.admin", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="order", entity_id=order.order_number, ip_address=client_ip(request),
    )
    return Message(message="Order cancelled and refund initiated.")


@router.get("/{order_id}/invoice")
def download_invoice(order_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    order = _get_order_or_404(db, order_id)
    pdf_bytes = generate_invoice_pdf(order)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="invoice-{order.order_number}.pdf"'},
    )


@router.get("/export/csv")
def export_orders_csv(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Order Number", "Date", "Customer", "Email", "Phone",
        "City", "State", "Pincode", "Items", "Total (INR)", "Status", "Payment Status",
    ])
    for o in orders:
        item_count = sum(i.quantity for i in o.items)
        writer.writerow([
            o.order_number, o.created_at.strftime("%Y-%m-%d %H:%M"), o.customer_name,
            o.customer_email, o.customer_phone, o.city, o.state, o.pincode,
            item_count, o.total_amount, o.status.value,
            o.payment.status.value if o.payment else "",
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="orders.csv"'},
    )
