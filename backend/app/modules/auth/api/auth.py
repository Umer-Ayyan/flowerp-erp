from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import Optional

from app.core.database import get_db
from app.modules.auth.schemas.auth import LoginRequest, TokenResponse, RefreshTokenRequest
from app.modules.auth.schemas.user import UserResponse
from app.modules.auth.services.auth_service import AuthService
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User, UserStatus
from app.core.security.auth import verify_password, get_password_hash

router = APIRouter()


@router.post("/admin-login", status_code=200)
async def admin_login(request: Request, db: AsyncSession = Depends(get_db)):
    """Dedicated platform admin login — email must match PLATFORM_ADMIN_EMAIL env var."""
    from sqlalchemy import text
    from app.core.config import settings
    from app.core.security import create_access_token, create_refresh_token

    body = await request.json()
    email = body.get("email", "").strip().lower()
    password = body.get("password", "")

    # Check platform admin email
    platform_email = (settings.PLATFORM_ADMIN_EMAIL or "").strip().lower()
    if not platform_email or email != platform_email:
        raise HTTPException(403, "Access denied")

    # Find user by email via raw SQL (no ORM column issues)
    result = await db.execute(
        text("SELECT id, email, hashed_password, first_name, last_name, status FROM users WHERE email = :e AND is_deleted = false LIMIT 1"),
        {"e": email}
    )
    row = result.fetchone()
    if not row:
        raise HTTPException(401, "Invalid credentials")

    if not verify_password(password, row.hashed_password):
        raise HTTPException(401, "Invalid credentials")

    if str(row.status).upper() == "LOCKED":
        raise HTTPException(403, "Account is locked")

    # Update last login
    await db.execute(text("UPDATE users SET last_login_at = NOW() WHERE id = :uid"), {"uid": str(row.id)})
    await db.commit()

    access_token = create_access_token(str(row.id), {
        "org_id": "platform",
        "org_slug": "platform",
        "is_platform_admin": True,
    })
    refresh_token = create_refresh_token(str(row.id))

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(row.id),
            "email": row.email,
            "first_name": row.first_name,
            "last_name": row.last_name,
            "full_name": f"{row.first_name} {row.last_name}",
            "is_superuser": True,
            "is_platform_admin": True,
            "enabled_modules": ["admin"],
            "industry": "general",
            "permissions": [],
            "avatar_url": None,
        }
    }


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class OrgSettingsUpdate(BaseModel):
    company_name: Optional[str] = None
    company_address: Optional[str] = None
    company_phone: Optional[str] = None
    company_email: Optional[str] = None
    tax_number: Optional[str] = None
    currency: Optional[str] = None
    fiscal_year_start: Optional[str] = None
    timezone: Optional[str] = None


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    return await service.login(data, request)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    return await service.refresh(data.refresh_token)


@router.post("/logout")
async def logout(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    await service.logout(data.refresh_token)
    return {"message": "Logged out successfully"}


@router.get("/me")
async def get_me(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select, text
    from app.modules.auth.models.organization import Organization
    from app.core.modules.registry import get_modules_for_industry
    from app.core.security.auth import verify_token
    from fastapi.security import HTTPBearer
    from app.core.config import settings

    # Extract token manually
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(401, "Not authenticated")
    token = auth_header[7:]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(401, "Invalid or expired token")

    # Platform admin token
    if payload.get("is_platform_admin") or payload.get("org_id") == "platform":
        user_id = payload.get("sub")
        row = await db.execute(
            text("SELECT id, email, first_name, last_name FROM users WHERE id = :uid LIMIT 1"),
            {"uid": user_id}
        )
        u = row.fetchone()
        if not u:
            raise HTTPException(401, "User not found")
        return {
            "id": str(u.id),
            "email": u.email,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "full_name": f"{u.first_name} {u.last_name}",
            "is_superuser": True,
            "is_platform_admin": True,
            "enabled_modules": ["admin"],
            "industry": "general",
            "permissions": [],
            "avatar_url": None,
            "organization_id": None,
        }

    # Normal org user
    from fastapi.security import HTTPAuthorizationCredentials
    from app.modules.auth.services.auth_service import AuthService
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
    svc = AuthService(db)
    current_user = await svc.get_current_user(token)
    org_result = await db.execute(
        select(Organization).where(Organization.id == current_user.organization_id)
    )
    org = org_result.scalar_one_or_none()

    enabled_modules = []
    industry = "general"
    if org:
        industry = org.industry or "general"
        enabled_modules = org.enabled_modules or get_modules_for_industry(industry)

    user_data = UserResponse.model_validate(current_user).model_dump()
    user_data["industry"] = industry
    user_data["enabled_modules"] = enabled_modules
    user_data["enabled_features"] = org.enabled_features if org else []
    user_data["is_platform_admin"] = False
    return user_data


@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(data.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    current_user.password_hash = get_password_hash(data.new_password)
    await db.commit()
    return {"message": "Password changed successfully"}


@router.get("/organization/settings")
async def get_org_settings(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.modules.auth.models.organization import Organization
    result = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return {
        "company_name": org.name,
        "company_address": org.address or "",
        "company_phone": org.phone or "",
        "company_email": org.email or "",
        "tax_number": org.tax_number or "",
        "currency": org.currency or "PKR",
        "fiscal_year_start": str(org.fiscal_year_start) if org.fiscal_year_start else "1",
        "timezone": org.timezone or "Asia/Karachi",
    }


@router.put("/organization/settings")
async def update_org_settings(
    data: OrgSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.modules.auth.models.organization import Organization
    result = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    update_data = data.model_dump(exclude_none=True)
    if "company_name" in update_data:
        org.name = update_data.pop("company_name")
    if "company_address" in update_data:
        org.address = update_data.pop("company_address")
    if "company_phone" in update_data:
        org.phone = update_data.pop("company_phone")
    if "company_email" in update_data:
        org.email = update_data.pop("company_email")
    if "tax_number" in update_data:
        org.tax_number = update_data.pop("tax_number")
    if "currency" in update_data:
        org.currency = update_data.pop("currency")
    if "timezone" in update_data:
        org.timezone = update_data.pop("timezone")
    await db.commit()
    return {"message": "Settings updated successfully"}


@router.post("/demo")
async def start_demo(db: AsyncSession = Depends(get_db)):
    """Create a sandboxed demo session with pre-seeded FMCG data."""
    from app.modules.auth.services.demo_service import create_demo_session
    return await create_demo_session(db)


@router.post("/register", status_code=201)
async def register(db: AsyncSession = Depends(get_db), request: Request = None):
    """Self-service org registration with 14-day free trial."""
    from app.modules.auth.services.registration_service import RegisterRequest, register_organization
    from fastapi import HTTPException
    body = await request.json()
    try:
        data = RegisterRequest(**body)
        return await register_organization(db, data)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        from app.shared.exceptions import BusinessRuleError
        if isinstance(e, BusinessRuleError):
            raise HTTPException(status_code=400, detail=str(e.detail))
        import traceback, logging
        logging.error("REGISTER ERROR: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"DEBUG: {type(e).__name__}: {str(e)}")


@router.post("/verify-email", status_code=200)
async def verify_email(db: AsyncSession = Depends(get_db), request: Request = None):
    """Verify email OTP after registration."""
    from app.modules.auth.services.registration_service import verify_email_otp
    from fastapi import HTTPException
    body = await request.json()
    email = body.get("email", "").strip().lower()
    otp = body.get("otp", "").strip()
    if not email or not otp:
        raise HTTPException(422, "email and otp are required")
    try:
        return await verify_email_otp(db, email, otp)
    except Exception as e:
        from app.shared.exceptions import BusinessRuleError
        if isinstance(e, BusinessRuleError):
            raise HTTPException(400, detail=str(e.detail))
        raise


@router.post("/resend-otp", status_code=200)
async def resend_otp_endpoint(request: Request = None):
    """Resend email OTP (max 3 times per session)."""
    from app.modules.auth.services.registration_service import resend_otp
    from fastapi import HTTPException
    body = await request.json()
    email = body.get("email", "").strip().lower()
    first_name = body.get("first_name", "there")
    if not email:
        raise HTTPException(422, "email is required")
    try:
        return await resend_otp(email, first_name)
    except Exception as e:
        from app.shared.exceptions import BusinessRuleError
        if isinstance(e, BusinessRuleError):
            raise HTTPException(400, detail=str(e.detail))
        raise


@router.post("/forgot-password", status_code=200)
async def forgot_password(request: Request = None, db: AsyncSession = Depends(get_db)):
    """Send password reset OTP to email."""
    from sqlalchemy import select as sa_select
    body = await request.json()
    email = body.get("email", "").strip().lower()
    if not email:
        raise HTTPException(422, "email is required")
    # Check user exists — don't reveal if not found (security)
    result = await db.execute(sa_select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if user:
        from app.core.cache.redis_client import cache
        from app.core.email import send_email, reset_password_email_html
        import secrets
        otp = str(secrets.randbelow(900000) + 100000)
        await cache.set(f"pwd_reset:{email}", otp, ttl=600)
        await send_email(email, "FlowERP — Password Reset Code", reset_password_email_html(otp, user.first_name))
    return {"message": "If this email is registered, you will receive a reset code shortly."}


@router.post("/reset-password", status_code=200)
async def reset_password(request: Request = None, db: AsyncSession = Depends(get_db)):
    """Verify OTP and set new password."""
    from sqlalchemy import select as sa_select
    from app.core.cache.redis_client import cache
    body = await request.json()
    email = body.get("email", "").strip().lower()
    otp = body.get("otp", "").strip()
    new_password = body.get("new_password", "")
    if not all([email, otp, new_password]):
        raise HTTPException(422, "email, otp and new_password are required")
    if len(new_password) < 8:
        raise HTTPException(400, detail="Password must be at least 8 characters")
    stored = await cache.get(f"pwd_reset:{email}")
    if not stored or str(stored).strip() != str(otp).strip():
        raise HTTPException(400, detail="Invalid or expired reset code")
    result = await db.execute(sa_select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(400, detail="User not found")
    user.hashed_password = get_password_hash(new_password)
    user.failed_login_attempts = 0
    if user.status == UserStatus.LOCKED:
        user.status = UserStatus.ACTIVE
    await db.commit()
    await cache.delete(f"pwd_reset:{email}")
    return {"message": "Password reset successfully. You can now login."}


@router.get("/trial-status")
async def trial_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return trial info for the current org."""
    from sqlalchemy import select as sa_select
    from app.modules.auth.models.organization import Organization
    result = await db.execute(sa_select(Organization).where(Organization.id == current_user.organization_id))
    org = result.scalar_one_or_none()
    if not org:
        return {"plan": "unknown"}
    return {
        "plan": org.plan,
        "status": org.status,
        "trial_ends_at": org.trial_ends_at.isoformat() if org.trial_ends_at else None,
        "trial_days_left": org.trial_days_left,
        "is_trial_expired": org.is_trial_expired,
        "is_demo": org.is_demo,
    }


@router.get("/industries")
async def list_industries():
    """Return all supported industries with their module presets."""
    from app.core.modules.registry import list_industries as _list
    return _list()
