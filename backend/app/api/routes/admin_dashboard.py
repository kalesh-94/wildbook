"""Admin dashboard statistics."""
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.base import OrderStatus, PaymentStatus
from app.models.order import Order
from app.models.payment import Payment
from app.models.user import User
from app.schemas.admin import AdminOrderOut, DashboardStats

router = APIRouter(prefix="/api/admin/dashboard", tags=["admin-dashboard"])


@router.get("", response_model=DashboardStats)
def dashboard(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    total_orders = db.query(func.count(Order.id)).scalar() or 0

    # Revenue counts only orders with a captured/paid payment.
    total_revenue = (
        db.query(func.coalesce(func.sum(Order.total_amount), 0))
        .join(Payment, Payment.order_id == Order.id)
        .filter(Payment.status == PaymentStatus.PAID)
        .scalar()
    ) or 0

    total_users = db.query(func.count(User.id)).scalar() or 0
    pending_orders = (
        db.query(func.count(Order.id)).filter(Order.status == OrderStatus.PENDING).scalar()
    ) or 0

    recent = db.query(Order).order_by(Order.created_at.desc()).limit(5).all()

    return DashboardStats(
        total_orders=total_orders,
        total_revenue=int(total_revenue),
        total_users=total_users,
        pending_orders=pending_orders,
        recent_orders=[AdminOrderOut.from_order(o) for o in recent],
    )
