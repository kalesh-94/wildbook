"""Rate limiting via slowapi (in-memory by default).

For a single-instance deployment the in-memory limiter is fine. For multiple
instances, point slowapi at Redis by setting a storage_uri.
"""
from fastapi import Request
from slowapi import Limiter

from app.core.config import settings


def real_client_ip(request: Request) -> str:
    """The real client IP, used both as the rate-limit key and for audit logs.

    Honours ``X-Forwarded-For`` ONLY when the direct peer is a trusted reverse
    proxy (our nginx, on localhost by default — configurable via
    ``TRUSTED_PROXY_IPS``). This matters two ways:

    * Behind a proxy, every request's ``request.client.host`` is the proxy's IP,
      so without this all users would collapse into a single rate-limit bucket
      (breaking both abuse limits and login brute-force protection).
    * If we blindly trusted the header instead, a directly-exposed app could be
      fed a spoofed ``X-Forwarded-For`` to dodge limits. Trusting it only from
      known proxies avoids that.
    """
    peer = request.client.host if request.client else "unknown"
    if peer in settings.trusted_proxy_ips_list:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            # Left-most entry is the original client (each proxy appends its own).
            return forwarded.split(",")[0].strip()
    return peer


limiter = Limiter(
    key_func=real_client_ip,
    default_limits=[settings.rate_limit_default],
    # headers_enabled stays False: when True, slowapi's per-route decorator tries
    # to inject X-RateLimit-* headers and requires every decorated endpoint to
    # declare a `response: Response` param, raising on those that return a model.
    # Enforcement (429s) works regardless; SlowAPIMiddleware adds headers safely.
    headers_enabled=False,
)
