"""Thin wrapper around the Razorpay SDK with explicit signature verification.

Security stance:
- We NEVER skip signature verification (the old prototype skipped it when keys
  were placeholders — removed).
- Order confirmation is driven by the webhook; the /verify endpoint is a
  best-effort fast path and also verifies the signature.
"""
import hashlib
import hmac
import logging

import razorpay

from app.core.config import settings

logger = logging.getLogger("razorpay")

client = razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))


def create_razorpay_order(amount_paise: int, currency: str = "INR", receipt: str | None = None) -> dict:
    """Create a Razorpay order. `amount_paise` must already be in paise."""
    return client.order.create(
        {
            "amount": amount_paise,
            "currency": currency,
            "receipt": receipt or "",
            "payment_capture": 1,
        }
    )


def refund_payment(razorpay_payment_id: str, amount_paise: int) -> dict:
    """Refund a captured payment (full amount, in paise). Raises on failure so the
    caller does not mark the order cancelled if the money didn't go back."""
    return client.payment.refund(razorpay_payment_id, {"amount": amount_paise, "speed": "normal"})


def verify_payment_signature(razorpay_order_id: str, razorpay_payment_id: str, razorpay_signature: str) -> bool:
    """Verify the checkout handler signature (order_id|payment_id)."""
    try:
        client.utility.verify_payment_signature(
            {
                "razorpay_order_id": razorpay_order_id,
                "razorpay_payment_id": razorpay_payment_id,
                "razorpay_signature": razorpay_signature,
            }
        )
        return True
    except razorpay.errors.SignatureVerificationError:
        return False
    except Exception:  # noqa: BLE001
        logger.exception("Unexpected error verifying payment signature")
        return False


def verify_webhook_signature(body: bytes, signature: str) -> bool:
    """Verify an incoming webhook using the webhook secret (HMAC-SHA256)."""
    if not settings.razorpay_webhook_secret or settings.razorpay_webhook_secret == "replace_me":
        logger.error("RAZORPAY_WEBHOOK_SECRET is not configured; rejecting webhook")
        return False
    expected = hmac.new(
        settings.razorpay_webhook_secret.encode("utf-8"),
        body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature or "")
