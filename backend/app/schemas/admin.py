"""Admin schemas.

The order serialization here is deliberately shaped to match exactly what the
existing AdminDashboard.tsx reads: `_id`, `razorpay_order_id`,
`shipping.{name,email,...}`, `items[].quantity`, `total_price`, `status`.
Do not rename these fields without changing the frontend.
"""
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.order import Order


class AdminShippingOut(BaseModel):
    name: str
    email: str
    phone: str
    address: str
    city: str
    state: str
    pincode: str


class AdminItemOut(BaseModel):
    title: str
    price: int
    quantity: int


class AdminOrderOut(BaseModel):
    # serialization_alias makes this render as "_id" in JSON (frontend reads order._id)
    id: int = Field(serialization_alias="_id")
    order_number: str
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    payment_status: Optional[str] = None
    shipping: AdminShippingOut
    items: List[AdminItemOut]
    total_price: int
    status: str
    created_at: datetime

    @classmethod
    def from_order(cls, order: Order) -> "AdminOrderOut":
        return cls(
            id=order.id,
            order_number=order.order_number,
            razorpay_order_id=order.payment.razorpay_order_id if order.payment else None,
            razorpay_payment_id=order.payment.razorpay_payment_id if order.payment else None,
            payment_status=order.payment.status.value if order.payment else None,
            shipping=AdminShippingOut(
                name=order.customer_name,
                email=order.customer_email,
                phone=order.customer_phone,
                address=order.address,
                city=order.city,
                state=order.state,
                pincode=order.pincode,
            ),
            items=[
                AdminItemOut(title=i.title, price=i.unit_price, quantity=i.quantity)
                for i in order.items
            ],
            total_price=order.total_amount,
            status=order.status.value,
            created_at=order.created_at,
        )


class AdminOrderListOut(BaseModel):
    orders: List[AdminOrderOut]


class StatusUpdate(BaseModel):
    status: str


class DashboardStats(BaseModel):
    total_orders: int
    total_revenue: int          # INR, only paid orders
    total_users: int
    pending_orders: int
    recent_orders: List[AdminOrderOut]
