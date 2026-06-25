"""Checkout & payment routes.

Endpoints (shapes preserved for the existing Checkout.tsx):
- POST /api/checkout/create-order  -> {order_id, amount, currency, key_id, order_number}
- POST /api/checkout/verify        -> {status, message}
- POST /api/checkout/webhook       -> Razorpay-driven confirmation (source of truth)

Security: client `total_price` is ignored; the amount is computed from the
active book row. Orders are confirmed only after a verified payment.
"""
import json
import logging

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import client_ip, get_optional_customer
from app.core.rate_limit import limiter
from app.models.user import User
from app.schemas.checkout import CreateOrderRequest, CreateOrderResponse, VerifyPaymentRequest
from app.schemas.common import StatusMessage
from app.services import order_service, razorpay_service

logger = logging.getLogger("checkout")
router = APIRouter(prefix="/api/checkout", tags=["checkout"])


@router.post("/create-order", response_model=CreateOrderResponse)
@limiter.limit("20/minute")
def create_order(
    request: Request,
    payload: CreateOrderRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_customer),
):
    book = order_service.get_active_book(db)
    if book is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="No product available for purchase")

    quantity = sum(item.quantity for item in payload.items) or 1
    if book.stock < quantity:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Insufficient stock")

    # Server-authoritative order + amount (client total_price is ignored).
    # Links to the logged-in customer when present; otherwise guest checkout.
    order = order_service.create_pending_order(
        db, book=book, quantity=quantity, shipping=payload.shipping,
        user_id=current_user.id if current_user else None,
    )
    amount_paise = order.total_amount * 100

    try:
        rzp_order = razorpay_service.create_razorpay_order(
            amount_paise=amount_paise, currency=order.currency, receipt=order.order_number
        )
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        logger.exception("Razorpay order creation failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Payment gateway error") from exc

    order_service.attach_payment(db, order, razorpay_order_id=rzp_order["id"], amount_paise=amount_paise)
    db.commit()

    return CreateOrderResponse(
        order_id=rzp_order["id"],
        amount=amount_paise,
        currency=order.currency,
        key_id=settings.razorpay_key_id,
        order_number=order.order_number,
    )


@router.post("/verify", response_model=StatusMessage)
@limiter.limit("30/minute")
def verify_payment(
    request: Request,
    payload: VerifyPaymentRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    # 1. Verify the signature — never skipped.
    if not razorpay_service.verify_payment_signature(
        payload.razorpay_order_id, payload.razorpay_payment_id, payload.razorpay_signature
    ):
        write_audit_log(
            db, action="payment.verify.invalid_signature", actor_label="checkout",
            entity_type="payment", entity_id=payload.razorpay_order_id, ip_address=client_ip(request),
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid signature")

    # 2. Locate our pending order created at create-order time.
    order = order_service.find_order_by_razorpay_order_id(db, payload.razorpay_order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    # 3. Confirm (idempotent — webhook may also confirm this same payment).
    newly_paid = order_service.mark_order_paid(
        db, order,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
        background_tasks=background_tasks,
    )
    write_audit_log(
        db, action="payment.verify.success", actor_label="checkout",
        entity_type="order", entity_id=order.order_number, ip_address=client_ip(request),
        detail={"newly_paid": newly_paid},
    )
    return StatusMessage(status="success", message="Payment verified and order confirmed!")


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_razorpay_signature: str = Header(default=""),
    db: Session = Depends(get_db),
):
    """Razorpay webhook — the authoritative payment confirmation path.

    Configure the endpoint URL + secret in the Razorpay dashboard and subscribe
    to `payment.captured` (and optionally `order.paid`).
    """
    body = await request.body()
    if not razorpay_service.verify_webhook_signature(body, x_razorpay_signature):
        write_audit_log(
            db, action="webhook.invalid_signature", actor_label="razorpay-webhook",
            ip_address=client_ip(request),
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid webhook signature")

    try:
        event = json.loads(body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Malformed payload")

    event_type = event.get("event", "")
    payment_entity = (
        event.get("payload", {}).get("payment", {}).get("entity", {})
    )
    razorpay_order_id = payment_entity.get("order_id")

    if event_type in ("payment.captured", "order.paid") and razorpay_order_id:
        order = order_service.find_order_by_razorpay_order_id(db, razorpay_order_id)
        if order is not None:
            order_service.mark_order_paid(
                db, order,
                razorpay_payment_id=payment_entity.get("id"),
                method=payment_entity.get("method"),
                raw=event,
                background_tasks=background_tasks,
            )
            write_audit_log(
                db, action="webhook.payment_confirmed", actor_label="razorpay-webhook",
                entity_type="order", entity_id=order.order_number, detail={"event": event_type},
            )

    # Always 200 for accepted (signature-valid) events so Razorpay stops retrying.
    return {"status": "ok"}
