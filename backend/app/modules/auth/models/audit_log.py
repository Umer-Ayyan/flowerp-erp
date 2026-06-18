"""Audit log — immutable record of every significant action in the system."""
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid
import enum

from app.core.database import BaseModel


class AuditAction(str, enum.Enum):
    # Auth
    LOGIN           = "login"
    LOGOUT          = "logout"
    LOGIN_FAILED    = "login_failed"
    TOKEN_REFRESHED = "token_refreshed"
    PASSWORD_RESET  = "password_reset"
    # Users
    USER_CREATED    = "user_created"
    USER_UPDATED    = "user_updated"
    USER_DELETED    = "user_deleted"
    USER_LOCKED     = "user_locked"
    USER_UNLOCKED   = "user_unlocked"
    # Org
    ORG_UPDATED     = "org_updated"
    ORG_SUSPENDED   = "org_suspended"
    ORG_ACTIVATED   = "org_activated"
    ORG_DELETED     = "org_deleted"
    TRIAL_EXTENDED  = "trial_extended"
    PLAN_CHANGED    = "plan_changed"
    # Data
    RECORD_CREATED  = "record_created"
    RECORD_UPDATED  = "record_updated"
    RECORD_DELETED  = "record_deleted"
    # Admin
    ADMIN_ACCESS    = "admin_access"
    EXPORT          = "export"


class AuditLog(BaseModel):
    __tablename__ = "audit_logs"

    # Who
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    user_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    org_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    org_slug: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # What
    action: Mapped[AuditAction] = mapped_column(SAEnum(AuditAction, native_enum=False), nullable=False, index=True)
    resource: Mapped[str | None] = mapped_column(String(100), nullable=True)   # e.g. "user", "invoice"
    resource_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)            # human-readable summary

    # Where / When
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)  # IPv6 max 45 chars
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Status
    success: Mapped[bool] = mapped_column(default=True)
