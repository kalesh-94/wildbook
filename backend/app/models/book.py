"""Book model — the single product the whole site sells.

The table can hold many rows, but the app treats one row (the active book) as
the product. Monetary values are stored as INTEGER rupees (INR) to match the
frontend, which works in whole rupees; conversion to paise happens only at the
Razorpay boundary.
"""
from typing import Optional

from sqlalchemy import BigInteger, Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin


class Book(Base, TimestampMixin):
    __tablename__ = "book"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    subtitle: Mapped[Optional[str]] = mapped_column(String(255))
    description: Mapped[Optional[str]] = mapped_column(Text)

    price: Mapped[int] = mapped_column(Integer, nullable=False)            # current selling price, INR
    original_price: Mapped[Optional[int]] = mapped_column(Integer)         # MRP / strike-through, INR
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)

    stock: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    isbn: Mapped[Optional[str]] = mapped_column(String(20))
    pages: Mapped[Optional[int]] = mapped_column(Integer)
    edition: Mapped[Optional[str]] = mapped_column(String(100))
    cover_image_url: Mapped[Optional[str]] = mapped_column(String(512))

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Website view counter shown in the footer (kept on the first book row).
    # Not part of BookOut/BookUpdate, so it never mixes with product edits.
    view_count: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0", nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Book {self.title} ₹{self.price}>"
