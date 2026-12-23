"""
Supabase Storage backend for Django FileField and ImageField uploads.

Uses the official `supabase` Python SDK with the server-side service role key
when `USE_SUPABASE_STORAGE=True`. In local development and test runs, Django
falls back to `FileSystemStorage` automatically via `config.settings.STORAGES`.
"""

import logging
import mimetypes
import posixpath
from io import BytesIO
from typing import Optional

from django.conf import settings
from django.core.files.base import ContentFile, File
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible

logger = logging.getLogger(__name__)


def get_supabase_client():
    """Return a server-side Supabase client configured from Django settings."""
    from supabase import create_client

    url = getattr(settings, "SUPABASE_URL", "")
    key = getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured "
            "to use SupabaseStorage."
        )
    return create_client(url, key)


@deconstructible
class SupabaseStorage(Storage):
    """
    Django Storage implementation backed by Supabase Storage buckets.
    """

    def __init__(
        self,
        bucket_name: Optional[str] = None,
        public: Optional[bool] = None,
        signed_url_expiry: Optional[int] = None,
    ):
        self.bucket_name = bucket_name or getattr(
            settings, "SUPABASE_STORAGE_BUCKET", "keystone-media"
        )
        self.public = (
            public
            if public is not None
            else getattr(settings, "SUPABASE_STORAGE_PUBLIC", False)
        )
        self.signed_url_expiry = signed_url_expiry or getattr(
            settings, "SUPABASE_SIGNED_URL_EXPIRY", 3600
        )
        self._client = None

    @property
    def client(self):
        if self._client is None:
            self._client = get_supabase_client()
        return self._client

    @property
    def bucket(self):
        return self.client.storage.from_(self.bucket_name)

    @staticmethod
    def _normalize_name(name: str) -> str:
        # Normalize Windows backslashes and leading slashes to POSIX bucket paths
        cleaned = name.replace("\\", "/").lstrip("/")
        return posixpath.normpath(cleaned)

    def _open(self, name: str, mode: str = "rb") -> File:
        path = self._normalize_name(name)
        data = self.bucket.download(path)
        return ContentFile(data, name=path)

    def _save(self, name: str, content: File) -> str:
        path = self._normalize_name(name)
        content.seek(0)
        raw_bytes = content.read()
        if isinstance(raw_bytes, str):
            raw_bytes = raw_bytes.encode("utf-8")

        content_type, _ = mimetypes.guess_type(path)
        file_options = {
            "content-type": content_type or "application/octet-stream",
            "upsert": "true",
        }
        self.bucket.upload(path=path, file=raw_bytes, file_options=file_options)
        return path

    def delete(self, name: str) -> None:
        if not name:
            return
        path = self._normalize_name(name)
        self.bucket.remove([path])

    def exists(self, name: str) -> bool:
        if not name:
            return False
        path = self._normalize_name(name)
        folder = posixpath.dirname(path)
        filename = posixpath.basename(path)
        try:
            items = self.bucket.list(path=folder if folder != "." else "")
            return any(item.get("name") == filename for item in (items or []))
        except Exception as exc:
            logger.warning("SupabaseStorage.exists check failed for %s: %s", path, exc)
            return False

    def size(self, name: str) -> int:
        path = self._normalize_name(name)
        folder = posixpath.dirname(path)
        filename = posixpath.basename(path)
        items = self.bucket.list(path=folder if folder != "." else "")
        for item in items or []:
            if item.get("name") == filename:
                metadata = item.get("metadata") or {}
                return int(metadata.get("size") or 0)
        return 0

    def url(self, name: str) -> str:
        path = self._normalize_name(name)
        if self.public:
            return self.bucket.get_public_url(path)
        response = self.bucket.create_signed_url(path, self.signed_url_expiry)
        if isinstance(response, dict):
            return response.get("signedURL") or response.get("signedUrl") or ""
        return str(response)
