"""Rate limiting via slowapi (in-memory by default).

For a single-instance deployment the in-memory limiter is fine. For multiple
instances, point slowapi at Redis by setting a storage_uri.
"""
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[settings.rate_limit_default],
    # headers_enabled stays False: when True, slowapi's per-route decorator tries
    # to inject X-RateLimit-* headers and requires every decorated endpoint to
    # declare a `response: Response` param, raising on those that return a model.
    # Enforcement (429s) works regardless; SlowAPIMiddleware adds headers safely.
    headers_enabled=False,
)
