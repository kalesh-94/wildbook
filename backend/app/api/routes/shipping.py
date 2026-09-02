"""Public shipping endpoints (Shiprocket-backed).

Currently: real-time serviceability for the Shop PIN-code check. Degrades
gracefully — when Shiprocket is disabled or errors, it returns the same friendly
fallback the site used before, so the page never breaks.
"""
import logging
import math

from fastapi import APIRouter, Header, HTTPException, Request, status

from app.core.config import settings
from app.core.rate_limit import limiter
from app.services import shipment_service, shiprocket_service

logger = logging.getLogger("shipping")
router = APIRouter(prefix="/api/shipping", tags=["shipping"])

_FALLBACK_MSG = "Delivery available! Estimated delivery in 5-7 business days."


@router.get("/serviceability")
@limiter.limit("30/minute")
def serviceability(request: Request, pincode: str = ""):
    pin = (pincode or "").strip()
    if not (pin.isdigit() and len(pin) == 6):
        return {"serviceable": None, "message": "Please enter a valid 6-digit PIN code.", "couriers": [], "shipping_fee": None}

    # Feature-flag off -> behave exactly like the old hardcoded check (flat fee).
    if not shiprocket_service.is_enabled():
        return {"serviceable": True, "message": _FALLBACK_MSG, "couriers": [], "shipping_fee": settings.shipping_fallback_fee}

    try:
        res = shiprocket_service.serviceability(pin)
    except Exception:  # noqa: BLE001 - never break the page on a Shiprocket hiccup
        logger.exception("serviceability check failed for pincode=%s", pin)
        return {"serviceable": True, "message": _FALLBACK_MSG, "couriers": [], "shipping_fee": settings.shipping_fallback_fee}

    if not res["serviceable"]:
        return {"serviceable": False, "message": "Sorry, delivery isn't available to this PIN code yet.", "couriers": [], "shipping_fee": None}

    cheapest = res["cheapest"]
    # Delivery fee shown to the buyer = the fee the backend will actually charge.
    if cheapest and cheapest.get("rate") is not None:
        shipping_fee = int(math.ceil(float(cheapest["rate"])))
    else:
        shipping_fee = settings.shipping_fallback_fee
    # Reliable ETA: use the real courier transit days, but floor it (a book from
    # our Mumbai pickup is never a same-day delivery) and show a small range so we
    # under-promise rather than over-promise. Falls back to the flat message when
    # the courier gives no ETA.
    try:
        days = int(cheapest["estimated_days"]) if cheapest and cheapest.get("estimated_days") else None
    except (TypeError, ValueError):
        days = None
    if days:
        low = max(days, 3)
        high = low + 2
        msg = f"Delivery available! Estimated {low}-{high} business days."
    else:
        msg = _FALLBACK_MSG
    return {
        "serviceable": True,
        "message": msg,
        "cheapest": cheapest,
        "couriers": res["couriers"],
        "shipping_fee": shipping_fee,
    }


@router.post("/webhook")
async def shiprocket_webhook(request: Request, x_api_key: str = Header(default="")):
    """Shiprocket status webhook — verified by a shared token (x-api-key).

    Maps the courier status onto our OrderStatus and updates the order. Always
    returns 200 for authenticated calls so Shiprocket stops retrying.
    """
    token = settings.shiprocket_webhook_token
    if not token or x_api_key != token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid webhook token")

    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Malformed payload")

    awb = str(body.get("awb") or "").strip()
    raw_status = str(body.get("current_status") or body.get("shipment_status") or "").strip()
    if awb and raw_status:
        shipment_service.apply_tracking_update(awb, raw_status)
    else:
        logger.info("webhook: ignored payload missing awb/status: %s", str(body)[:200])
    return {"status": "ok"}
