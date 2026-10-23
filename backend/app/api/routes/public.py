"""Public (unauthenticated) routes: content, contact form, order tracking.

These power the public website. The content endpoints return the data the
frontend currently hardcodes, so its components can be wired to the API later
without backend changes. The contact endpoint backs the Contact form (which is
currently a no-op alert).
"""
import re
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import func, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.book import Book
from app.models.content import FAQ, GalleryImage, Testimonial, Video
from app.schemas.book import BookOut
from app.schemas.common import Message
from app.schemas.contact import ContactCreate
from app.schemas.content import (
    FAQOut,
    GalleryOut,
    TestimonialOut,
    TestimonialSubmit,
    VideoOut,
)
from app.models.base import OrderStatus
from app.models.contact import ContactMessage
from app.services import email_service, order_service

router = APIRouter(prefix="/api", tags=["public"])


# ---------------- Book ----------------
@router.get("/book", response_model=BookOut)
def get_book(db: Session = Depends(get_db)):
    book = order_service.get_active_book(db)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    return book


# ---------------- Website view counter (footer) ----------------
# Stored in `book.view_count` on the first book row (no extra table). Every
# page open counts, refreshes included; crawlers/scripts are shown the count
# without adding to it.
class ViewCount(BaseModel):
    views: int


_NON_VISITOR_UA = re.compile(
    r"bot|crawl|spider|slurp|externalhit|preview|headless|lighthouse|monitor|curl|wget|python-|httpx|axios",
    re.IGNORECASE,
)


def _counter_book_id(db: Session) -> Optional[int]:
    return db.query(func.min(Book.id)).scalar()


@router.get("/stats/views", response_model=ViewCount)
def get_site_views(db: Session = Depends(get_db)):
    book_id = _counter_book_id(db)
    value = db.query(Book.view_count).filter(Book.id == book_id).scalar() if book_id else 0
    return ViewCount(views=int(value or 0))


@router.post("/stats/views", response_model=ViewCount)
@limiter.limit("60/minute")
def count_site_view(request: Request, db: Session = Depends(get_db)):
    """+1 for this page open (one atomic UPDATE, so simultaneous visits never lose a count)."""
    user_agent = request.headers.get("user-agent", "")
    book_id = _counter_book_id(db)
    if book_id is None or not user_agent or _NON_VISITOR_UA.search(user_agent):
        return get_site_views(db)
    value = db.execute(
        update(Book)
        .where(Book.id == book_id)
        # Keep updated_at as-is: a page view isn't a product edit.
        .values(view_count=Book.view_count + 1, updated_at=Book.updated_at)
        .returning(Book.view_count)
    ).scalar()
    db.commit()
    return ViewCount(views=int(value or 0))


# ---------------- Content ----------------
@router.get("/gallery", response_model=List[GalleryOut])
def list_gallery(category: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(GalleryImage).filter(GalleryImage.is_active.is_(True))
    if category and category.lower() != "all":
        q = q.filter(GalleryImage.category == category)
    return q.order_by(GalleryImage.sort_order, GalleryImage.id).all()


@router.get("/videos", response_model=List[VideoOut])
def list_videos(db: Session = Depends(get_db)):
    return (
        db.query(Video).filter(Video.is_active.is_(True))
        .order_by(Video.sort_order, Video.id).all()
    )


@router.get("/testimonials", response_model=List[TestimonialOut])
def list_testimonials(db: Session = Depends(get_db)):
    return (
        db.query(Testimonial).filter(Testimonial.is_active.is_(True))
        .order_by(Testimonial.sort_order, Testimonial.id).all()
    )


@router.post("/testimonials", response_model=TestimonialOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def submit_testimonial(
    request: Request,
    payload: TestimonialSubmit,
    db: Session = Depends(get_db),
):
    """Visitor-submitted review. Auto-published (is_active=True) so it appears on
    the site immediately; the admin can edit or remove it afterward."""
    # New reviews join at the end of the admin-chosen order.
    max_order = db.query(func.max(Testimonial.sort_order)).scalar()
    obj = Testimonial(
        name=payload.name.strip(),
        role=(payload.role or "").strip() or None,
        quote=payload.quote.strip(),
        rating=payload.rating,
        avatar_url=None,      # server-controlled; visitors can't set an avatar
        sort_order=0 if max_order is None else max_order + 1,
        is_active=True,
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("/faq", response_model=List[FAQOut])
def list_faq(db: Session = Depends(get_db)):
    return (
        db.query(FAQ).filter(FAQ.is_active.is_(True))
        .order_by(FAQ.sort_order, FAQ.id).all()
    )


# ---------------- Contact ----------------
@router.post("/contact", response_model=Message, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def submit_contact(
    request: Request,
    payload: ContactCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    msg = ContactMessage(
        name=payload.name,
        email=str(payload.email),
        phone=payload.phone,
        subject=payload.subject,
        message=payload.message,
    )
    db.add(msg)
    db.commit()

    # Notify the site owner (and acknowledge the sender) in the background.
    # email_service silently no-ops to the console if SMTP isn't configured,
    # so this never blocks or breaks the request.
    recipient = settings.contact_notify_email or settings.first_admin_email
    if recipient:
        background_tasks.add_task(
            email_service.send_contact_notification,
            recipient,
            name=payload.name,
            email=str(payload.email),
            phone=payload.phone,
            subject=payload.subject,
            message=payload.message,
        )
    background_tasks.add_task(
        email_service.send_contact_acknowledgement, str(payload.email), payload.name
    )

    return Message(message="Thank you for your message! We'll be in touch soon.")


# ---------------- Order tracking ----------------
class OrderStatusEvent(BaseModel):
    status: str
    note: Optional[str] = None
    created_at: datetime


class OrderTrackingOut(BaseModel):
    order_number: str
    status: str
    total_amount: int
    created_at: datetime
    history: List[OrderStatusEvent]
    awb_code: Optional[str] = None
    courier_name: Optional[str] = None
    tracking_url: Optional[str] = None


@router.get("/orders/track", response_model=OrderTrackingOut)
@limiter.limit("30/minute")
def track_order(request: Request, order_number: str, email: str, db: Session = Depends(get_db)):
    """Guest-safe order tracking: requires both order number AND the email used."""
    from app.models.order import Order

    order = (
        db.query(Order)
        .filter(Order.order_number == order_number, Order.customer_email == email)
        .first()
    )
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    sh = order.shipment
    return OrderTrackingOut(
        order_number=order.order_number,
        status=order.status.value,
        total_amount=order.total_amount,
        created_at=order.created_at,
        history=[
            OrderStatusEvent(status=h.status.value, note=h.note, created_at=h.created_at)
            for h in order.status_history
        ],
        awb_code=sh.awb_code if sh else None,
        courier_name=sh.courier_name if sh else None,
        tracking_url=sh.tracking_url if sh else None,
    )
