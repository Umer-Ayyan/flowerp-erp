"""Supabase Storage — file upload/delete utility."""

import httpx
import uuid
import mimetypes
from typing import Optional
from app.core.config.settings import settings


async def upload_file(
    file_bytes: bytes,
    filename: str,
    folder: str = "documents",
    content_type: Optional[str] = None,
) -> str:
    """Upload file to Supabase Storage. Returns public URL."""
    if not settings.SUPABASE_SERVICE_KEY:
        raise RuntimeError("SUPABASE_SERVICE_KEY not configured")

    ext = filename.rsplit(".", 1)[-1] if "." in filename else "bin"
    unique_name = f"{folder}/{uuid.uuid4().hex}.{ext}"

    if not content_type:
        content_type, _ = mimetypes.guess_type(filename)
        content_type = content_type or "application/octet-stream"

    url = f"{settings.SUPABASE_URL}/storage/v1/object/{settings.SUPABASE_STORAGE_BUCKET}/{unique_name}"

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            url,
            content=file_bytes,
            headers={
                "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
                "Content-Type": content_type,
                "x-upsert": "false",
            },
            timeout=30,
        )
        resp.raise_for_status()

    public_url = f"{settings.SUPABASE_URL}/storage/v1/object/public/{settings.SUPABASE_STORAGE_BUCKET}/{unique_name}"
    return public_url


async def delete_file(file_url: str) -> bool:
    """Delete file from Supabase Storage by its public URL."""
    if not settings.SUPABASE_SERVICE_KEY:
        return False
    try:
        # Extract path from URL
        marker = f"/object/public/{settings.SUPABASE_STORAGE_BUCKET}/"
        if marker not in file_url:
            return False
        path = file_url.split(marker)[-1]
        url = f"{settings.SUPABASE_URL}/storage/v1/object/{settings.SUPABASE_STORAGE_BUCKET}/{path}"
        async with httpx.AsyncClient() as client:
            resp = await client.delete(
                url,
                headers={"Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}"},
                timeout=10,
            )
            return resp.status_code in (200, 204)
    except Exception as e:
        import logging

        logging.getLogger(__name__).warning("Storage delete failed (non-fatal): %s", e)
        return False
