"""Public shipping endpoints (Shiprocket-backed).

Currently: real-time serviceability for the Shop PIN-code check. Degrades
gracefully — when Shiprocket is disabled or errors, it returns the same friendly
fallback the site used before, so the page never breaks.
"""
import logging

from fastapi import APIRouter, Request

from app.core.rate_limit import limiter
from app.services import shiprocket_service

logger = logging.getLogger("shipping")
router = APIRouter(prefix="/api/shipping", tags=["shipping"])

_FALLBACK_MSG = "Delivery available! Estimated delivery in 5-7 business days."


@router.get("/serviceability")
@limiter.limit("30/minute")
def serviceability(request: Request, pincode: str = ""):
    pin = (pincode or "").strip()
    if not (pin.isdigit() and len(pin) == 6):
        return {"serviceable": None, "message": "Please enter a valid 6-digit PIN code.", "couriers": []}

    # Feature-flag off -> behave exactly like the old hardcoded check.
    if not shiprocket_service.is_enabled():
        return {"serviceable": True, "message": _FALLBACK_MSG, "couriers": []}

    try:
        res = shiprocket_service.serviceability(pin)
    except Exception:  # noqa: BLE001 - never break the page on a Shiprocket hiccup
        logger.exception("serviceability check failed for pincode=%s", pin)
        return {"serviceable": True, "message": _FALLBACK_MSG, "couriers": []}

    if not res["serviceable"]:
        return {"serviceable": False, "message": "Sorry, delivery isn't available to this PIN code yet.", "couriers": []}

    cheapest = res["cheapest"]
    if cheapest and cheapest.get("estimated_days"):
        msg = f"Delivery available! Estimated {cheapest['estimated_days']} business days."
    else:
        msg = _FALLBACK_MSG
    return {
        "serviceable": True,
        "message": msg,
        "cheapest": cheapest,
        "couriers": res["couriers"],
    }
