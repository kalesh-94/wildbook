"""Public 'Track Your Order' endpoint — look up orders by phone number.

Phone-only (no login), rate-limited. Returns each matching order's status
timeline plus the live courier status/ETA from Shiprocket when shipped.
"""
import logging
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.order import Order
from app.schemas.track import TrackEvent, TrackItemOut, TrackOrderOut, TrackRequest
from app.services import shiprocket_service

logger = logging.getLogger("track")
router = APIRouter(prefix="/api/orders", tags=["track"])


def _last10(s: str) -> str:
    """Last 10 digits of a phone (drops +91 / spaces / dashes)."""
    d = re.sub(r"\D", "", s or "")
    return d[-10:] if len(d) >= 10 else d


def _extract_edd(raw: dict) -> Optional[str]:
    """Pull the expected delivery date out of a Shiprocket track response."""
    try:
        td = raw.get("tracking_data") or {}
        st = td.get("shipment_track") or []
        if st and st[0].get("edd"):
            return st[0]["edd"]
        return td.get("etd")
    except Exception:  # noqa: BLE001
        return None


@router.post("/track", response_model=list[TrackOrderOut])
@limiter.limit("12/minute")
def track_orders(request: Request, payload: TrackRequest, db: Session = Depends(get_db)):
    phone10 = _last10(payload.phone)
    if len(phone10) != 10:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please enter a valid 10-digit mobile number.",
        )

    # Candidates whose stored phone ends with these 10 digits, then confirm the
    # normalised match (guards against formatting false-positives).
    candidates = (
        db.query(Order)
        .filter(Order.customer_phone.like(f"%{phone10}"))
        .order_by(Order.created_at.desc())
        .all()
    )
    orders = [o for o in candidates if _last10(o.customer_phone) == phone10]

    results: list[TrackOrderOut] = []
    for o in orders:
        sh = o.shipment
        awb = sh.awb_code if sh else None
        live_status: Optional[str] = None
        expected: Optional[str] = None

        # Live courier status + ETA (only for shipped orders; never fail on a hiccup).
        if awb and shiprocket_service.is_enabled():
            try:
                t = shiprocket_service.track(awb)
                live_status = t.get("current_status")
                expected = _extract_edd(t.get("raw") or {})
            except Exception:  # noqa: BLE001
                logger.warning("track: live lookup failed for awb=%s", awb)

        results.append(
            TrackOrderOut(
                order_number=o.order_number,
                customer_name=o.customer_name,
                created_at=o.created_at,
                status=o.status.value,
                live_status=live_status,
                expected_delivery=expected,
                awb_code=awb,
                courier_name=sh.courier_name if sh else None,
                tracking_url=sh.tracking_url if sh else None,
                total_amount=o.total_amount,
                items=[TrackItemOut(title=i.title, quantity=i.quantity) for i in o.items],
                history=[
                    TrackEvent(status=h.status.value, note=h.note, created_at=h.created_at)
                    for h in o.status_history
                ],
            )
        )
    return results
