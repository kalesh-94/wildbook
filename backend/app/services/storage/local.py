"""Local-disk storage backend (development).

Files are written under settings.upload_dir and served by FastAPI's
StaticFiles mount at /static. URLs are absolute (settings.public_base_url) so
they work when the frontend runs on a different origin.

NOTE: on ephemeral hosts (Render/Railway) local files are lost on redeploy —
use the S3 backend in production.
"""
import os
import re
import secrets
from pathlib import Path

from app.core.config import settings
from app.services.storage.base import StorageBackend, StoredFile

_SAFE_NAME = re.compile(r"[^A-Za-z0-9._-]")


def _safe_filename(filename: str) -> str:
    base = os.path.basename(filename or "file")
    base = _SAFE_NAME.sub("_", base).strip("._") or "file"
    # Prefix with random token to avoid collisions / overwrites.
    return f"{secrets.token_hex(8)}_{base}"


class LocalStorage(StorageBackend):
    def __init__(self) -> None:
        self.root = Path(settings.upload_dir)
        self.root.mkdir(parents=True, exist_ok=True)

    def save(self, *, data: bytes, filename: str, content_type: str, folder: str = "") -> StoredFile:
        safe = _safe_filename(filename)
        rel_dir = Path(folder) if folder else Path(".")
        target_dir = self.root / rel_dir
        target_dir.mkdir(parents=True, exist_ok=True)

        target_path = target_dir / safe
        target_path.write_bytes(data)

        # key is the path relative to upload_dir, using forward slashes.
        key = str((rel_dir / safe)).replace("\\", "/")
        url = f"{settings.public_base_url.rstrip('/')}/static/{key}"
        return StoredFile(key=key, url=url)

    def delete(self, key: str) -> None:
        target = self.root / key
        try:
            if target.is_file():
                target.unlink()
        except OSError:
            pass  # idempotent: ignore missing/locked files
