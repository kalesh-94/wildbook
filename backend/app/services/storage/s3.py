"""S3-compatible storage backend (production).

Works with AWS S3 (leave S3_ENDPOINT_URL blank) or any S3-compatible service
such as Supabase Storage / MinIO (set S3_ENDPOINT_URL). Public URLs are built
from S3_PUBLIC_URL_BASE when provided, else from the endpoint/bucket.
"""
from app.core.config import settings
from app.services.storage.base import StorageBackend, StoredFile
from app.services.storage.local import _safe_filename


class S3Storage(StorageBackend):
    def __init__(self) -> None:
        import boto3  # imported here so local-only installs don't need boto3

        if not settings.s3_bucket:
            raise RuntimeError("STORAGE_BACKEND=s3 but S3_BUCKET is not configured")

        self.bucket = settings.s3_bucket
        self.client = boto3.client(
            "s3",
            region_name=settings.s3_region or None,
            endpoint_url=settings.s3_endpoint_url or None,
            aws_access_key_id=settings.s3_access_key_id or None,
            aws_secret_access_key=settings.s3_secret_access_key or None,
        )

    def _public_url(self, key: str) -> str:
        if settings.s3_public_url_base:
            return f"{settings.s3_public_url_base.rstrip('/')}/{key}"
        if settings.s3_endpoint_url:
            return f"{settings.s3_endpoint_url.rstrip('/')}/{self.bucket}/{key}"
        region = settings.s3_region or "us-east-1"
        return f"https://{self.bucket}.s3.{region}.amazonaws.com/{key}"

    def save(self, *, data: bytes, filename: str, content_type: str, folder: str = "") -> StoredFile:
        safe = _safe_filename(filename)
        key = f"{folder.strip('/')}/{safe}" if folder else safe
        self.client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=data,
            ContentType=content_type or "application/octet-stream",
        )
        return StoredFile(key=key, url=self._public_url(key))

    def delete(self, key: str) -> None:
        try:
            self.client.delete_object(Bucket=self.bucket, Key=key)
        except Exception:  # noqa: BLE001 - idempotent delete
            pass
