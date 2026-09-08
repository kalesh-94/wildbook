"""Public order-tracking schemas (look up by phone number)."""
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class TrackRequest(BaseModel):
    phone: str


class TrackItemOut(BaseModel):
    title: str
    quantity: int


class TrackEvent(BaseModel):
    status: str
    note: Optional[str] = None
    created_at: datetime


class TrackOrderOut(BaseModel):
    order_number: str
    customer_name: str
    created_at: datetime
    status: str                        # our stored status (Confirmed/Packed/Shipped/…)
    live_status: Optional[str] = None  # granular live courier status (Out for Delivery, …)
    expected_delivery: Optional[str] = None
    awb_code: Optional[str] = None
    courier_name: Optional[str] = None
    tracking_url: Optional[str] = None
    total_amount: int
    items: List[TrackItemOut]
    history: List[TrackEvent] = []
