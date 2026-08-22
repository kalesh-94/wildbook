"""User and Role models (RBAC).

Only admin accounts are created for now (guest checkout for buyers), but the
schema fully supports end-user accounts so the user-facing features can be
added later without a migration to the core shape.
"""
from datetime import datetime
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin


class Role(Base, TimestampMixin):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255))

    users: Mapped[List["User"]] = relationship(back_populates="role")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Role {self.name}>"


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Legacy / admin-only. Customers don't have a username, so it's now nullable.
    username: Mapped[Optional[str]] = mapped_column(String(100), unique=True, index=True, nullable=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    # Optional second login identifier.
    phone: Mapped[Optional[str]] = mapped_column(String(20), unique=True, index=True, nullable=True)
    # Nullable: Google-only accounts have no password.
    hashed_password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    # Set when the account is linked to a Google identity.
    google_id: Mapped[Optional[str]] = mapped_column(String(255), unique=True, index=True, nullable=True)
    full_name: Mapped[Optional[str]] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Set whenever the password changes (incl. via reset). A password-reset token
    # is only accepted if it was issued AFTER this time, making reset links
    # single-use: performing a reset stamps this to now, invalidating that link
    # (and any older outstanding ones). Null = never changed since account creation.
    password_changed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"), nullable=False, index=True)
    role: Mapped["Role"] = relationship(back_populates="users", lazy="joined")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User {self.username}>"
