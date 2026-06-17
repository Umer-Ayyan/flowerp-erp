"""Audit logging helper — call from any service/endpoint."""
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Request
from typing import Optional
import uuid

from app.modules.auth.models.audit_log import AuditLog, AuditAction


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
        db.add(entry)
        await db.commit()
    except Exception:
        pass  # Never let audit logging break the app
