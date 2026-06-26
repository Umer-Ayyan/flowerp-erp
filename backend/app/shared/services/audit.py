"""Audit logging helper — call from any service/endpoint."""
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Request
from typing import Optional
import logging
import uuid
import hmac
import hashlib
from datetime import datetime, timezone

log = logging.getLogger(__name__)

from app.modules.auth.models.audit_log import AuditLog, AuditAction


def _sign_entry(action: str, user_id: str, org_id: str, detail: str, ts: str) -> str:
    """HMAC-SHA256 signature — makes audit log entries tamper-evident."""
    from app.core.config import settings
    secret = (settings.PLATFORM_ADMIN_SECRET or settings.SECRET_KEY).encode()
    message = f"{action}|{user_id}|{org_id}|{detail}|{ts}".encode()
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def verify_audit_entry(log_entry: "AuditLog") -> bool:
    """Returns True if the audit entry has not been tampered with."""
    if not hasattr(log_entry, "signature") or not log_entry.signature:
        return False
    ts = log_entry.created_at.isoformat() if log_entry.created_at else ""
    expected = _sign_entry(
        str(log_entry.action),
        str(log_entry.user_id or ""),
        str(log_entry.org_id or ""),
        str(log_entry.detail or ""),
        ts,
    )
    return hmac.compare_digest(expected, log_entry.signature)


async def audit(
    db: AsyncSession,
    action: AuditAction,
    *,
    user_id: Optional[uuid.UUID] = None,
    user_email: Optional[str] = None,
    org_id: Optional[uuid.UUID] = None,
    org_slug: Optional[str] = None,
    resource: Optional[str] = None,
    resource_id: Optional[str] = None,
    detail: Optional[str] = None,
    request: Optional[Request] = None,
    success: bool = True,
) -> None:
    """Fire-and-forget audit log entry. Never raises — errors are swallowed."""
    try:
        ip = None
        ua = None
        if request:
            forwarded = request.headers.get("X-Forwarded-For")
            ip = forwarded.split(",")[0].strip() if forwarded else (
                request.client.host if request.client else None
            )
            ua = request.headers.get("User-Agent", "")[:500]

        ts = datetime.now(timezone.utc).isoformat()
        signature = _sign_entry(
            str(action),
            str(user_id or ""),
            str(org_id or ""),
            str(detail or ""),
            ts,
        )

        entry = AuditLog(
            user_id=user_id,
            user_email=user_email,
            org_id=org_id,
            org_slug=org_slug,
            action=action,
            resource=resource,
            resource_id=str(resource_id) if resource_id else None,
            detail=detail,
            ip_address=ip,
            user_agent=ua,
            success=success,
        )
        # Store signature if column exists (column may not exist in older schemas)
        try:
            entry.signature = signature
        except Exception:
            pass  # intentional: signature column is optional
        db.add(entry)
        await db.commit()
    except Exception as e:
        log.warning("Audit log write failed (non-fatal): %s", e)
        try:
            await db.rollback()
        except Exception:
            pass  # intentional: rollback failure after audit failure is non-fatal
