"""Shipment model — 1:1 with an order, holding Shiprocket courier/tracking data.

A row is created when a shipment is booked in Shiprocket (automatically, after a
payment is confirmed). It stores the AWB tracking number, courier, label +
tracking links, and the latest raw Shiprocket status, so the admin panel and the
customer's order page can show live delivery info.
"""
from typing import Optional

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin


class Shipment(Base, TimestampMixin):
    __tablename__ = "shipments"

    id: Mapped[int] = mapped_column(primary_key=True)
    # One shipment per order (unique implies an index for order_id lookups).
    order_id: Mapped[int] = mapped_column(
        ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False
    )

    shiprocket_order_id: Mapped[Optional[str]] = mapped_column(String(64))
    shipment_id: Mapped[Optional[str]] = mapped_column(String(64))
    awb_code: Mapped[Optional[str]] = mapped_column(String(64), index=True)   # tracking number
    courier_name: Mapped[Optional[str]] = mapped_column(String(128))
    label_url: Mapped[Optional[str]] = mapped_column(String(512))
    tracking_url: Mapped[Optional[str]] = mapped_column(String(512))
    status: Mapped[Optional[str]] = mapped_column(String(64))                 # raw Shiprocket status
    raw_response: Mapped[Optional[str]] = mapped_column(Text)

    # One-directional link to the order (no change to the Order model needed).
    order: Mapped["Order"] = relationship("Order")  # noqa: F821

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Shipment order_id={self.order_id} awb={self.awb_code}>"
