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
from app.services import order_service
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
