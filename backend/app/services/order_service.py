"""Order business logic.

Payment-trust model (per spec — never trust the frontend):
1. `create_pending_order` makes a PENDING order + a Razorpay order + a
   Payment(CREATED) row. Amounts are computed from the DB book row, NOT from
   the client's `total_price`.
2. The order is only CONFIRMED (revenue-counted, stock decremented, email
   sent) by `mark_order_paid`, which is called after signature verification —
   primarily by the webhook, with /verify as a fast-path. It is idempotent, so
   the webhook and /verify firing for the same payment confirm exactly once.
"""
import json
import logging
import math
import secrets
from datetime import datetime, timezone
from typing import Optional

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.base import OrderStatus, PaymentStatus
from app.models.book import Book
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.payment import Payment
from app.schemas.checkout import ShippingIn
from app.services import email_service

logger = logging.getLogger("orders")


def compute_shipping_fee(pincode: str, weight: Optional[float] = None) -> int:
    """Delivery fee (integer INR) for a pincode, from the live courier rate.

    Uses the real cheapest serviceable courier for the destination. Falls back to
    a flat fee (`settings.shipping_fallback_fee`) if Shiprocket is disabled or the
    lookup fails/errors — so checkout is never blocked.
    """
    from app.services import shiprocket_service  # lazy to avoid import coupling

    if not shiprocket_service.is_enabled():
        return settings.shipping_fallback_fee
    try:
        res = shiprocket_service.serviceability(pincode, weight=weight)
        cheapest = res.get("cheapest")
        if cheapest and cheapest.get("rate") is not None:
            return int(math.ceil(float(cheapest["rate"])))
    except Exception:  # noqa: BLE001 - never break checkout on a Shiprocket hiccup
        logger.warning("shipping fee lookup failed for pincode=%s; using fallback", pincode)
    return settings.shipping_fallback_fee


def generate_order_number() -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    return f"EOW-{stamp}-{secrets.token_hex(3).upper()}"


def get_active_book(db: Session) -> Optional[Book]:
    return (
        db.query(Book)
        .filter(Book.is_active.is_(True))
        .order_by(Book.id.asc())
        .first()
    )


def create_pending_order(
    db: Session,
    *,
    book: Book,
    quantity: int,
    shipping: ShippingIn,
    user_id: Optional[int] = None,
) -> Order:
    """Create a PENDING order with server-computed amounts. Caller commits.

    `user_id` links the order to a logged-in customer; None = guest checkout.
    """
    quantity = max(1, quantity)
    subtotal = book.price * quantity
    # Real-time delivery fee for the destination pincode (server-authoritative).
    shipping_fee = compute_shipping_fee(shipping.pincode, weight=settings.package_weight_kg * quantity)
    total = subtotal + shipping_fee

    order = Order(
        order_number=generate_order_number(),
        user_id=user_id,
        customer_name=shipping.name,
        customer_email=str(shipping.email),
        customer_phone=shipping.phone,
        address=shipping.address,
        city=shipping.city,
        state=shipping.state,
        pincode=shipping.pincode,
        subtotal=subtotal,
        shipping_fee=shipping_fee,
        total_amount=total,
        currency=book.currency,
        status=OrderStatus.PENDING,
    )
    order.items.append(
        OrderItem(
            book_id=book.id,
            title=book.title,
            unit_price=book.price,
            quantity=quantity,
            line_total=subtotal,
        )
    )
    order.status_history.append(
        OrderStatusHistory(status=OrderStatus.PENDING, note="Order created, awaiting payment")
    )
    db.add(order)
    db.flush()  # assign order.id without committing
    return order


def attach_payment(db: Session, order: Order, *, razorpay_order_id: str, amount_paise: int) -> Payment:
    payment = Payment(
        order_id=order.id,
        razorpay_order_id=razorpay_order_id,
        amount=amount_paise,
        currency=order.currency,
        status=PaymentStatus.CREATED,
    )
    db.add(payment)
    db.flush()
    return payment


def find_order_by_razorpay_order_id(db: Session, razorpay_order_id: str) -> Optional[Order]:
    payment = (
        db.query(Payment)
        .filter(Payment.razorpay_order_id == razorpay_order_id)
        .first()
    )
    return payment.order if payment else None


def mark_order_paid(
    db: Session,
    order: Order,
    *,
    razorpay_payment_id: Optional[str] = None,
    razorpay_signature: Optional[str] = None,
    method: Optional[str] = None,
    raw: Optional[dict] = None,
    background_tasks: Optional[BackgroundTasks] = None,
) -> bool:
    """Confirm payment for an order. Idempotent.

    Returns True if this call performed the transition (newly confirmed), False
    if it was already paid (so callers don't double-send confirmation emails).
    """
    payment = order.payment
    if payment is None:
        logger.error("mark_order_paid called for order %s with no payment row", order.order_number)
        return False

    if payment.status == PaymentStatus.PAID:
        return False  # already confirmed — no-op

    payment.status = PaymentStatus.PAID
    if razorpay_payment_id:
        payment.razorpay_payment_id = razorpay_payment_id
    if razorpay_signature:
        payment.razorpay_signature = razorpay_signature
    if method:
        payment.method = method
    if raw is not None:
        payment.raw_response = json.dumps(raw, default=str)

    # Confirm the order and decrement stock for each line item.
    order.status = OrderStatus.CONFIRMED
    order.status_history.append(
        OrderStatusHistory(status=OrderStatus.CONFIRMED, note="Payment verified")
    )
    for item in order.items:
        if item.book_id:
            book = db.get(Book, item.book_id)
            if book is not None:
                book.stock = max(0, book.stock - item.quantity)

    db.commit()
    db.refresh(order)

    if background_tasks is not None:
        background_tasks.add_task(
            email_service.send_order_confirmation_email,
            order.customer_email, order.customer_name, order.order_number, order.total_amount,
        )
        # Auto-create the Shiprocket shipment (trigger = on payment). This is a
        # no-op when shiprocket_enabled=false, and fully resilient — it can never
        # break this already-confirmed order. Local import avoids import coupling.
        from app.services import shipment_service
        background_tasks.add_task(shipment_service.create_shipment_for_order, order.id)
    return True


def update_order_status(
    db: Session,
    order: Order,
    new_status: OrderStatus,
    *,
    changed_by_user_id: Optional[int] = None,
    note: Optional[str] = None,
    background_tasks: Optional[BackgroundTasks] = None,
) -> Order:
    order.status = new_status
    order.status_history.append(
        OrderStatusHistory(
            status=new_status,
            note=note,
            changed_by_user_id=changed_by_user_id,
        )
    )
    db.commit()
    db.refresh(order)

    if background_tasks is not None:
        background_tasks.add_task(
            email_service.send_order_status_email,
            order.customer_email, order.customer_name, order.order_number, new_status.value,
        )
    return order


# Orders can be cancelled only before they're handed to the courier.
CANCELLABLE_STATUSES = (OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PACKED)


def cancel_order(
    db: Session,
    order: Order,
    *,
    changed_by_user_id: Optional[int] = None,
    reason: Optional[str] = None,
    background_tasks: Optional[BackgroundTasks] = None,
) -> Order:
    """Cancel a pre-ship order: refund (if paid), cancel the Shiprocket shipment,
    restore stock, mark Cancelled, email the buyer.

    - Idempotent: already-Cancelled returns as-is; refund only fires while the
      payment is still PAID (a REFUNDED payment is skipped), so a retry can't
      double-refund.
    - Order of operations: refund FIRST and commit it (lock the money state);
      then Shiprocket-cancel (best-effort); then stock + status in one commit.
    - Raises ValueError if the order is past cancellation (shipped/delivered).
    """
    from app.services import razorpay_service, shiprocket_service

    if order.status == OrderStatus.CANCELLED:
        return order
    if order.status not in CANCELLABLE_STATUSES:
        raise ValueError("This order can no longer be cancelled (it has already shipped).")

    payment = order.payment
    stock_was_decremented = order.status in (OrderStatus.CONFIRMED, OrderStatus.PACKED)

    # 1) Refund first, then lock the REFUNDED state before touching anything else.
    if payment and payment.status == PaymentStatus.PAID and payment.razorpay_payment_id:
        refund = razorpay_service.refund_payment(payment.razorpay_payment_id, payment.amount)
        payment.status = PaymentStatus.REFUNDED
        try:
            prev = json.loads(payment.raw_response) if payment.raw_response else {}
        except (ValueError, TypeError):
            prev = {}
        payment.raw_response = json.dumps({"payment": prev, "refund": refund}, default=str)[:6000]
        db.commit()

    # 2) Cancel the Shiprocket shipment (best-effort — never blocks the refund).
    if order.shipment and order.shipment.shiprocket_order_id:
        try:
            shiprocket_service.cancel_order(order.shipment.shiprocket_order_id)
        except Exception:  # noqa: BLE001
            logger.warning("cancel: Shiprocket shipment cancel failed for %s", order.order_number)

    # 3) Restore stock (only if it was decremented at confirm) + mark Cancelled — one commit.
    if stock_was_decremented:
        for item in order.items:
            if item.book_id:
                book = db.get(Book, item.book_id)
                if book is not None:
                    book.stock += item.quantity
    order.status = OrderStatus.CANCELLED
    order.status_history.append(
        OrderStatusHistory(
            status=OrderStatus.CANCELLED,
            note=reason or "Order cancelled",
            changed_by_user_id=changed_by_user_id,
        )
    )
    db.commit()
    db.refresh(order)

    if background_tasks is not None:
        background_tasks.add_task(
            email_service.send_order_status_email,
            order.customer_email, order.customer_name, order.order_number, OrderStatus.CANCELLED.value,
        )
    return order
