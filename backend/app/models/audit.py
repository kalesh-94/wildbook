"""Audit log — append-only record of security-relevant / admin actions."""
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Nullable actor: some events (failed login, webhook) have no authenticated user.
    actor_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    actor_label: Mapped[Optional[str]] = mapped_column(String(150))   # e.g. username or "razorpay-webhook"

    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)  # e.g. "order.status.update"
    entity_type: Mapped[Optional[str]] = mapped_column(String(60), index=True)    # e.g. "order"
    entity_id: Mapped[Optional[str]] = mapped_column(String(60))

    ip_address: Mapped[Optional[str]] = mapped_column(String(64))
    detail: Mapped[Optional[str]] = mapped_column(Text)               # JSON string with extra context

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
