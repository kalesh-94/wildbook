"""Abstract storage interface implemented by Local and S3 backends."""
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class StoredFile:
    key: str       # backend-specific identifier used for deletion
    url: str       # publicly accessible URL


class StorageBackend(ABC):
    @abstractmethod
    def save(self, *, data: bytes, filename: str, content_type: str, folder: str = "") -> StoredFile:
        """Persist `data` and return its key + public URL."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Remove a previously stored object by its key. Idempotent."""
