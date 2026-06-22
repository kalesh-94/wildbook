"""Payment model — one record per Razorpay transaction for an order."""
from typing import Optional

from sqlalchemy import Enum as SAEnum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import PaymentStatus, TimestampMixin

# Use enum values ("created", ...) to match the Postgres type from the migration.
_payment_status_enum = SAEnum(
    PaymentStatus, name="payment_status", values_callable=lambda e: [m.value for m in e]
)


class Payment(Base, TimestampMixin):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(
        ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )

    razorpay_order_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    razorpay_payment_id: Mapped[Optional[str]] = mapped_column(String(64), index=True)
    razorpay_signature: Mapped[Optional[str]] = mapped_column(String(256))

    amount: Mapped[int] = mapped_column(Integer, nullable=False)   # amount in paise (as sent to Razorpay)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    method: Mapped[Optional[str]] = mapped_column(String(40))      # upi / card / netbanking ...

    status: Mapped[PaymentStatus] = mapped_column(
        _payment_status_enum,
        default=PaymentStatus.CREATED,
        nullable=False,
        index=True,
    )

    # Raw provider payload (verify response / webhook body) for audit & disputes.
    raw_response: Mapped[Optional[str]] = mapped_column(Text)

    order: Mapped["Order"] = relationship(back_populates="payment")  # noqa: F821

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Payment {self.razorpay_order_id} {self.status}>"
