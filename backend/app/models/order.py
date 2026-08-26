"""Order, OrderItem and OrderStatusHistory models.

`order_items` is an explicit line-item table (normalisation): even though the
store sells one product, snapshotting title/price per line keeps historical
orders correct if the book's price or title later changes.
"""
from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import OrderStatus, TimestampMixin

# Store the enum *values* ("Pending", ...) — matches the Postgres enum type the
# migration created. Without this, SQLAlchemy would store member names ("PENDING").
_order_status_enum = SAEnum(
    OrderStatus, name="order_status", values_callable=lambda e: [m.value for m in e]
)


class Order(Base, TimestampMixin):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Human-friendly, unique order reference shown to customers/admin.
    order_number: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)

    # Nullable: guest checkout today; links to a user account when those ship.
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)

    # Shipping / contact snapshot (also kept on the order for guest checkout).
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    customer_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    customer_phone: Mapped[str] = mapped_column(String(30), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    state: Mapped[str] = mapped_column(String(120), nullable=False)
    pincode: Mapped[str] = mapped_column(String(12), nullable=False)

    # Money, INR (integer rupees).
    subtotal: Mapped[int] = mapped_column(Integer, nullable=False)
    shipping_fee: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_amount: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)

    status: Mapped[OrderStatus] = mapped_column(
        _order_status_enum,
        default=OrderStatus.PENDING,
        nullable=False,
        index=True,
    )

    items: Mapped[List["OrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin"
    )
    payment: Mapped[Optional["Payment"]] = relationship(  # noqa: F821
        back_populates="order", uselist=False, cascade="all, delete-orphan", lazy="selectin"
    )
    status_history: Mapped[List["OrderStatusHistory"]] = relationship(
        back_populates="order", cascade="all, delete-orphan",
        order_by="OrderStatusHistory.id", lazy="selectin",
    )
    shipment: Mapped[Optional["Shipment"]] = relationship(  # noqa: F821
        back_populates="order", uselist=False, cascade="all, delete-orphan", lazy="selectin",
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Order {self.order_number} {self.status}>"


class OrderItem(Base, TimestampMixin):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    book_id: Mapped[Optional[int]] = mapped_column(ForeignKey("book.id"), nullable=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)   # snapshot
    unit_price: Mapped[int] = mapped_column(Integer, nullable=False)  # snapshot, INR
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    line_total: Mapped[int] = mapped_column(Integer, nullable=False)

    order: Mapped["Order"] = relationship(back_populates="items")


class OrderStatusHistory(Base):
    """Append-only audit trail of an order's status transitions."""
    __tablename__ = "order_status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[OrderStatus] = mapped_column(_order_status_enum, nullable=False)
    note: Mapped[Optional[str]] = mapped_column(Text)
    changed_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    order: Mapped["Order"] = relationship(back_populates="status_history")
