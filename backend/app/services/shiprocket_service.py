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
