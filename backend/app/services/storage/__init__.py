"""Storage backend factory.

Choose the backend from settings so routes stay storage-agnostic. Local disk
is used in development; S3-compatible object storage (AWS S3 or Supabase
Storage / MinIO via S3_ENDPOINT_URL) is used in production.
"""
from functools import lru_cache

from app.core.config import settings
from app.services.storage.base import StorageBackend
from app.services.storage.local import LocalStorage


@lru_cache
def get_storage() -> StorageBackend:
    if settings.storage_backend.lower() == "s3":
        # Imported lazily so boto3 isn't required for local-only setups.
        from app.services.storage.s3 import S3Storage

        return S3Storage()
    return LocalStorage()
