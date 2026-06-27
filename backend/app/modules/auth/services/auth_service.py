from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import Request
import hashlib
import logging
import uuid

log = logging.getLogger(__name__)

from app.core.security import create_access_token, create_refresh_token, verify_token, verify_password
from app.core.config import settings
from app.modules.auth.models.user import User, UserSession, UserStatus
from app.modules.auth.models.organization import Organization
from app.modules.auth.schemas.auth import LoginRequest, TokenResponse
from app.shared.exceptions import UnauthorizedError, ForbiddenError
from app.shared.services.audit import audit
from app.modules.auth.models.audit_log import AuditAction


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def login(self, data: LoginRequest, request: Request = None) -> TokenResponse:
        # If slug provided, find org by slug; otherwise find user by email directly
        if data.organization_slug:
            org = await self.db.execute(
                select(Organization).where(
                    Organization.slug == data.organization_slug,
                    Organization.is_deleted == False,
                )
            )
            organization = org.scalar_one_or_none()
            if not organization:
                raise UnauthorizedError("Invalid credentials")
            result = await self.db.execute(
                select(User).where(
                    User.email == data.email,
                    User.organization_id == organization.id,
                    User.is_deleted == False,
                )
            )
            user = result.scalar_one_or_none()
        else:
            # No slug — find user by email using raw SQL to avoid column issues
            from sqlalchemy import text as sa_text

            try:
                raw = await self.db.execute(
                    sa_text("""
                        SELECT u.id, u.email, u.hashed_password, u.status,
                               u.is_superuser, u.failed_login_attempts,
                               u.first_name, u.last_name, u.organization_id,
                               u.is_deleted
                        FROM users u
                        WHERE u.email = :email AND u.is_deleted = false
                        LIMIT 1
                    """),
                    {"email": data.email.lower().strip()},
                )
                row = raw.fetchone()
            except Exception:
                await self.db.rollback()
                raise UnauthorizedError("Invalid email or password")

            if not row:
                raise UnauthorizedError("Invalid email or password")

            from app.core.security import verify_password as vp

            if not vp(data.password, row.hashed_password):
                raise UnauthorizedError("Invalid email or password")

            import uuid as _uuid

            status_val = row.status if isinstance(row.status, str) else str(row.status)
            if status_val.upper() == "LOCKED":
                raise ForbiddenError(
                    "Account is locked due to too many failed attempts. Use 'Forgot Password' to reset."
                )
            if status_val.upper() == "INACTIVE":
                raise ForbiddenError("Account is inactive. Contact your administrator.")

            # Org may not exist (platform admin with no org)
            organization = None
            org_id_str = str(row.organization_id) if row.organization_id else str(_uuid.uuid4())
            if row.organization_id:
                try:
                    org_result = await self.db.execute(
                        select(Organization).where(Organization.id == _uuid.UUID(org_id_str))
                    )
                    organization = org_result.scalar_one_or_none()
                except Exception:
                    await self.db.rollback()

            # Update last_login via raw SQL
            await self.db.execute(
                sa_text("UPDATE users SET last_login_at = NOW(), failed_login_attempts = 0 WHERE id = :uid"),
                {"uid": str(row.id)},
            )
            await self.db.commit()

            extra_claims = {
                "org_id": str(organization.id) if organization else org_id_str,
                "org_slug": organization.slug if organization else "",
            }
            access_token = create_access_token(str(row.id), extra_claims)
            refresh_token = create_refresh_token(str(row.id))

            refresh_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
            fake_org_id = _uuid.UUID(org_id_str) if not organization else organization.id
            session = UserSession(
                user_id=_uuid.UUID(str(row.id)),
                organization_id=fake_org_id,
                refresh_token_hash=refresh_hash,
                ip_address=request.client.host if request else None,
                user_agent=request.headers.get("user-agent") if request else None,
                expires_at=datetime.now(timezone.utc) + timedelta(days=30),
            )
            self.db.add(session)
            await self.db.commit()

            return TokenResponse(
                access_token=access_token,
                refresh_token=refresh_token,
                token_type="bearer",
                expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                user={
                    "id": str(row.id),
                    "email": row.email,
                    "first_name": row.first_name,
                    "last_name": row.last_name,
                    "full_name": f"{row.first_name} {row.last_name}",
                    "is_superuser": row.is_superuser,
                    "organization_id": str(row.organization_id),
                    "org_slug": organization.slug if organization else "",
                    "permissions": [],
                    "avatar_url": None,
                },
            )

        if not user or not verify_password(data.password, user.hashed_password):
            if user:
                user.failed_login_attempts += 1
                if user.failed_login_attempts >= 5:
                    user.status = UserStatus.LOCKED
                await self.db.commit()
                try:
                    await audit(
                        self.db,
                        AuditAction.LOGIN_FAILED,
                        user_id=user.id,
                        user_email=user.email,
                        org_id=organization.id if organization else None,
                        org_slug=organization.slug if organization else None,
                        detail=f"Failed attempt #{user.failed_login_attempts}",
                        request=request,
                        success=False,
                    )
                except Exception as e:
                    log.warning("Audit log failed on LOGIN_FAILED: %s", e)
            raise UnauthorizedError("Invalid email or password")

        if user.status == UserStatus.LOCKED:
            raise ForbiddenError("Account is locked due to too many failed attempts. Use 'Forgot Password' to reset.")
        if user.status == UserStatus.INACTIVE:
            raise ForbiddenError("Account is inactive. Contact your administrator.")

        user.failed_login_attempts = 0
        user.last_login_at = datetime.now(timezone.utc)
        if user.status == UserStatus.LOCKED:
            user.status = UserStatus.ACTIVE  # auto-unlock on correct password
        await self.db.commit()

        # Capture scalar values before audit() — a failed audit triggers rollback
        # which expires ORM objects; accessing user.id after expiry raises MissingGreenlet.
        _user_id = user.id
        _user_email = user.email
        _org_id = organization.id
        _org_slug = organization.slug

        try:
            await audit(
                self.db,
                AuditAction.LOGIN,
                user_id=_user_id,
                user_email=_user_email,
                org_id=_org_id,
                org_slug=_org_slug,
                detail="Successful login",
                request=request,
            )
        except Exception as e:
            log.warning("Audit log failed on LOGIN: %s", e)

        extra_claims = {
            "org_id": str(_org_id),
            "org_slug": _org_slug,
        }

        access_token = create_access_token(str(_user_id), extra_claims)
        refresh_token = create_refresh_token(str(_user_id))

        refresh_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        session = UserSession(
            user_id=_user_id,
            organization_id=_org_id,
            refresh_token_hash=refresh_hash,
            ip_address=request.client.host if request else None,
            user_agent=request.headers.get("user-agent") if request else None,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self.db.add(session)
        await self.db.commit()

        await self.db.refresh(user, ["user_roles"])
        for ur in user.user_roles:
            await self.db.refresh(ur, ["role"])
            if ur.role:
                await self.db.refresh(ur.role, ["permissions"])

        from app.modules.auth.schemas.user import UserResponse

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserResponse.model_validate(user),
        )

    async def refresh(self, refresh_token: str) -> TokenResponse:
        payload = verify_token(refresh_token, token_type="refresh")
        if not payload:
            raise UnauthorizedError("Invalid or expired refresh token")

        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        result = await self.db.execute(
            select(UserSession).where(
                UserSession.refresh_token_hash == token_hash,
                not UserSession.is_revoked,
                UserSession.expires_at > datetime.now(timezone.utc),
            )
        )
        session = result.scalar_one_or_none()
        if not session:
            raise UnauthorizedError("Session expired or revoked")

        user_result = await self.db.execute(select(User).where(User.id == session.user_id, User.is_deleted == False))
        user = user_result.scalar_one_or_none()
        if not user or user.status not in [UserStatus.ACTIVE]:
            raise UnauthorizedError("User not found or inactive")

        org_result = await self.db.execute(select(Organization).where(Organization.id == session.organization_id))
        organization = org_result.scalar_one_or_none()

        extra_claims = {
            "org_id": str(organization.id),
            "org_slug": organization.slug,
        }

        new_access_token = create_access_token(str(user.id), extra_claims)
        new_refresh_token = create_refresh_token(str(user.id))

        session.is_revoked = True
        new_hash = hashlib.sha256(new_refresh_token.encode()).hexdigest()
        new_session = UserSession(
            user_id=user.id,
            organization_id=organization.id,
            refresh_token_hash=new_hash,
            ip_address=session.ip_address,
            user_agent=session.user_agent,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self.db.add(new_session)
        await self.db.commit()

        await self.db.refresh(user, ["user_roles"])
        from app.modules.auth.schemas.user import UserResponse

        return TokenResponse(
            access_token=new_access_token,
            refresh_token=new_refresh_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserResponse.model_validate(user),
        )

    async def logout(self, refresh_token: str) -> None:
        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        result = await self.db.execute(select(UserSession).where(UserSession.refresh_token_hash == token_hash))
        session = result.scalar_one_or_none()
        if session:
            session.is_revoked = True
            await self.db.commit()
            await audit(
                self.db,
                AuditAction.LOGOUT,
                user_id=session.user_id,
                org_id=session.organization_id,
                detail="User logged out",
            )

    async def get_current_user(self, token: str) -> User:
        payload = verify_token(token)
        if not payload:
            raise UnauthorizedError("Invalid or expired token")

        user_id = payload.get("sub")
        payload.get("org_id")

        try:
            # Find user by id only (org may not exist for platform admin)
            result = await self.db.execute(
                select(User).where(
                    User.id == uuid.UUID(user_id),
                    User.is_deleted == False,
                )
            )
            user = result.scalar_one_or_none()
        except Exception:
            await self.db.rollback()
            from sqlalchemy import text as sa_text

            raw = await self.db.execute(
                sa_text("SELECT id FROM users WHERE id = :uid AND is_deleted = false LIMIT 1"), {"uid": user_id}
            )
            row = raw.fetchone()
            if not row:
                raise UnauthorizedError("User not found")
            result2 = await self.db.execute(select(User).where(User.id == uuid.UUID(user_id)))
            user = result2.scalar_one_or_none()

        if not user:
            raise UnauthorizedError("User not found")

        await self.db.refresh(user, ["user_roles"])
        for ur in user.user_roles:
            await self.db.refresh(ur, ["role"])
            if ur.role:
                await self.db.refresh(ur.role, ["permissions"])

        return user
