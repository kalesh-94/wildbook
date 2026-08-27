"""Shiprocket API client.

Used only when ``settings.shiprocket_enabled`` is true. Resilience is the rule:
every public call is wrapped so a Shiprocket failure logs and surfaces a
controlled error — it must NEVER crash the order/payment flow (mirrors the
email-service pattern).

This module (S3) covers authentication + read-only calls (pickup lookup and
courier serviceability). Shipment-creation writes are added in a later step.
"""
import logging
import threading
import time
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.core.config import settings

logger = logging.getLogger("shiprocket")

# In-memory token cache (single process). Re-login when missing / stale / on 401.
_token: Optional[str] = None
_token_ts: float = 0.0
_TOKEN_TTL_SECONDS = 9 * 24 * 3600      # ~9 days (Shiprocket tokens last ~10)
_lock = threading.Lock()

_TIMEOUT = httpx.Timeout(30.0)


class ShiprocketError(Exception):
    """Raised for any Shiprocket API problem (auth, HTTP, unexpected shape)."""


def is_enabled() -> bool:
    return bool(settings.shiprocket_enabled)


def _url(path: str) -> str:
    # Build absolute URLs explicitly (avoids httpx base_url path-join surprises).
    return settings.shiprocket_base_url.rstrip("/") + path


def _login() -> str:
    if not settings.shiprocket_email or not settings.shiprocket_password:
        raise ShiprocketError("Shiprocket credentials are not configured")
    try:
        resp = httpx.post(
            _url("/auth/login"),
            json={"email": settings.shiprocket_email, "password": settings.shiprocket_password},
            timeout=_TIMEOUT,
        )
    except httpx.HTTPError as exc:
        raise ShiprocketError(f"Shiprocket login request failed: {exc}") from exc
    if resp.status_code != 200:
        raise ShiprocketError(f"Shiprocket login HTTP {resp.status_code}: {resp.text[:200]}")
    data = resp.json()
    token = data.get("token")
    if not token:
        raise ShiprocketError(f"Shiprocket login returned no token: {str(data)[:200]}")
    return token


def _get_token(force: bool = False) -> str:
    global _token, _token_ts
    with _lock:
        stale = (time.monotonic() - _token_ts) > _TOKEN_TTL_SECONDS
        if force or _token is None or stale:
            _token = _login()
            _token_ts = time.monotonic()
        return _token


def _request(method: str, path: str, **kwargs: Any) -> Any:
    """Authenticated request with one automatic re-login on a 401."""
    token = _get_token()
    headers = {"Authorization": f"Bearer {token}", **kwargs.pop("headers", {})}
    try:
        resp = httpx.request(method, _url(path), headers=headers, timeout=_TIMEOUT, **kwargs)
        if resp.status_code == 401:  # token likely expired — refresh once
            token = _get_token(force=True)
            headers["Authorization"] = f"Bearer {token}"
            resp = httpx.request(method, _url(path), headers=headers, timeout=_TIMEOUT, **kwargs)
    except httpx.HTTPError as exc:
        raise ShiprocketError(f"{method} {path} request failed: {exc}") from exc
    if resp.status_code >= 400:
        raise ShiprocketError(f"{method} {path} HTTP {resp.status_code}: {resp.text[:300]}")
    return resp.json()


# ---------------- Read-only calls ----------------
_pickup_pincode_cache: Optional[str] = None


def get_pickup_locations() -> list[dict]:
    """List the account's pickup addresses (to find our configured nickname's pincode)."""
    data = _request("GET", "/settings/company/pickup")
    return (data.get("data") or {}).get("shipping_address") or []


def get_pickup_pincode() -> str:
    """Pincode of the configured pickup nickname (cached after first lookup)."""
    global _pickup_pincode_cache
    if _pickup_pincode_cache:
        return _pickup_pincode_cache
    nickname = (settings.shiprocket_pickup_location or "").strip().lower()
    for loc in get_pickup_locations():
        if str(loc.get("pickup_location", "")).strip().lower() == nickname:
            pin = str(loc.get("pin_code") or "").strip()
            if pin:
                _pickup_pincode_cache = pin
                return pin
    raise ShiprocketError(
        f"Pickup location '{settings.shiprocket_pickup_location}' not found / has no pincode"
    )


def serviceability(delivery_pincode: str, *, weight: Optional[float] = None, cod: int = 0) -> dict:
    """Public entrypoint: serviceability from our configured pickup to a delivery pincode."""
    w = weight if weight is not None else settings.package_weight_kg
    return check_serviceability(
        delivery_pincode=delivery_pincode, weight=w, pickup_pincode=get_pickup_pincode(), cod=cod
    )


def check_serviceability(
    *, delivery_pincode: str, weight: float, pickup_pincode: str, cod: int = 0
) -> dict:
    """Which couriers can deliver pickup->delivery for `weight` kg, + cheapest option."""
    data = _request(
        "GET",
        "/courier/serviceability/",
        params={
            "pickup_postcode": pickup_pincode,
            "delivery_postcode": delivery_pincode,
            "weight": weight,
            "cod": cod,
        },
    )
    couriers = (data.get("data") or {}).get("available_courier_companies") or []
    normalized = [
        {
            "courier_id": c.get("courier_company_id"),
            "courier": c.get("courier_name"),
            "rate": c.get("rate"),
            "etd": c.get("etd"),
            "estimated_days": c.get("estimated_delivery_days"),
        }
        for c in couriers
    ]
    priced = [n for n in normalized if n["rate"] is not None]
    cheapest = min(priced, key=lambda n: n["rate"]) if priced else None
    return {"serviceable": bool(normalized), "couriers": normalized, "cheapest": cheapest}


def cheapest_courier_id(delivery_pincode: str, weight: Optional[float] = None) -> Optional[int]:
    """The cheapest serviceable courier's id (to assign explicitly, controlling cost)."""
    w = weight if weight is not None else settings.package_weight_kg
    res = check_serviceability(delivery_pincode=delivery_pincode, weight=w, pickup_pincode=get_pickup_pincode())
    priced = [c for c in res["couriers"] if c.get("courier_id") and c.get("rate") is not None]
    if not priced:
        return None
    return min(priced, key=lambda c: c["rate"])["courier_id"]


# ---------------- Write calls (create shipment -> AWB -> pickup) ----------------
def _digits10(phone: str) -> str:
    """Shiprocket wants a 10-digit phone; strip +91/spaces and keep the last 10."""
    d = "".join(ch for ch in (phone or "") if ch.isdigit())
    return d[-10:] if len(d) >= 10 else d


def _build_order_payload(order: Any) -> dict:
    """Build the /orders/create/adhoc payload from an Order row."""
    items = [
        {
            "name": it.title,
            "sku": f"book-{getattr(it, 'book_id', None) or 'x'}",
            "units": it.quantity,
            "selling_price": it.unit_price,
        }
        for it in order.items
    ]
    created = getattr(order, "created_at", None)
    order_date = (created or datetime.now(timezone.utc)).strftime("%Y-%m-%d %H:%M")
    return {
        "order_id": order.order_number,
        "order_date": order_date,
        "pickup_location": settings.shiprocket_pickup_location,
        "billing_customer_name": order.customer_name,
        "billing_last_name": "",
        "billing_address": order.address,
        "billing_city": order.city,
        "billing_pincode": order.pincode,
        "billing_state": order.state,
        "billing_country": "India",
        "billing_email": order.customer_email,
        "billing_phone": _digits10(order.customer_phone),
        "shipping_is_billing": True,
        "order_items": items,
        "payment_method": "Prepaid",
        "sub_total": order.subtotal,
        "length": settings.package_length_cm,
        "breadth": settings.package_breadth_cm,
        "height": settings.package_height_cm,
        "weight": settings.package_weight_kg,
    }


def create_shipment(order: Any) -> dict:
    """Create a Shiprocket order (no charge until AWB). Returns ids + raw response."""
    data = _request("POST", "/orders/create/adhoc", json=_build_order_payload(order))
    return {
        "shiprocket_order_id": str(data.get("order_id") or ""),
        "shipment_id": str(data.get("shipment_id") or ""),
        "status": data.get("status"),
        "raw": data,
    }


def assign_awb(shipment_id: str, courier_id: Optional[int] = None) -> dict:
    """Assign a courier + AWB to a shipment. THIS charges the wallet."""
    payload: dict[str, Any] = {"shipment_id": shipment_id}
    if courier_id is not None:
        payload["courier_id"] = courier_id
    data = _request("POST", "/courier/assign/awb", json=payload)
    resp = (data.get("response") or {}).get("data") or {}
    return {
        "awb_code": resp.get("awb_code"),
        "courier_name": resp.get("courier_name"),
        "raw": data,
    }


def schedule_pickup(shipment_id: str) -> dict:
    """Request a courier pickup for the shipment."""
    return _request("POST", "/courier/generate/pickup", json={"shipment_id": [shipment_id]})


def get_label(shipment_id: str) -> Optional[str]:
    """Generate the shipping-label PDF; returns its URL if available."""
    data = _request("POST", "/courier/generate/label", json={"shipment_id": [shipment_id]})
    return data.get("label_url")


def track(awb_code: str) -> dict:
    """Live tracking for an AWB (normalised current status + raw)."""
    data = _request("GET", f"/courier/track/awb/{awb_code}")
    tracking = (data.get("tracking_data") or {})
    return {
        "current_status": tracking.get("shipment_track", [{}])[0].get("current_status")
        if tracking.get("shipment_track") else None,
        "track_url": tracking.get("track_url"),
        "raw": data,
    }


def cancel_order(shiprocket_order_id: str) -> dict:
    """Cancel a Shiprocket order (used to clean up test orders / cancellations)."""
    return _request("POST", "/orders/cancel", json={"ids": [int(shiprocket_order_id)]})
