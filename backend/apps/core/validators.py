"""
Reusable file upload validators for images and documents across operational divisions.
"""

from pathlib import Path
from django.core.exceptions import ValidationError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png"}

MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def validate_image_file(file_obj) -> None:
    ext = Path(file_obj.name).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError(
            f"Unsupported image extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS))}."
        )
    if file_obj.size > MAX_IMAGE_SIZE_BYTES:
        raise ValidationError("Image file size must not exceed 5 MB.")


def validate_document_file(file_obj) -> None:
    ext = Path(file_obj.name).suffix.lower()
    if ext not in ALLOWED_DOCUMENT_EXTENSIONS:
        raise ValidationError(
            f"Unsupported document extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_DOCUMENT_EXTENSIONS))}."
        )
    if file_obj.size > MAX_DOCUMENT_SIZE_BYTES:
        raise ValidationError("Document file size must not exceed 10 MB.")
