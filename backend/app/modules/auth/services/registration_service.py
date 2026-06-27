"""
Self-service registration — creates org + admin user with 14-day trial.
"""

from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr, field_validator
import re
import hashlib
import secrets
import logging

from app.core.security import create_access_token, create_refresh_token, get_password_hash
from app.modules.auth.models.organization import (
    Organization,
    OrganizationSettings,
    SubscriptionPlan,
    OrganizationStatus,
)
from app.modules.auth.models.user import User, UserStatus
from app.shared.exceptions import BusinessRuleError
from app.core.modules.registry import get_modules_for_industry, Industry

logger = logging.getLogger(__name__)


def _hash_nic(nic: str) -> str:
    """Hash NIC with SHA-256 for privacy — we never store raw NIC."""
    normalized = re.sub(r"[-\s]", "", nic)
    return hashlib.sha256(f"flowerp_nic_{normalized}".encode()).hexdigest()


def _normalize_nic(nic: str) -> str:
    """Strip dashes/spaces, return 13 digits."""
    return re.sub(r"[-\s]", "", nic)


# Disposable/temp email domains — blocked from registering
BLOCKED_EMAIL_DOMAINS = {
    "mailinator.com",
    "tempmail.com",
    "guerrillamail.com",
    "throwam.com",
    "yopmail.com",
    "trashmail.com",
    "fakeinbox.com",
    "sharklasers.com",
    "guerrillamailblock.com",
    "grr.la",
    "guerrillamail.info",
    "spam4.me",
    "dispostable.com",
    "mailnull.com",
    "spamgourmet.com",
    "trashmail.me",
    "discard.email",
    "spamfree24.org",
    "maildrop.cc",
    "tempinbox.com",
    "getnada.com",
    "temp-mail.org",
    "throwaway.email",
    "mailnesia.com",
    "spamherelots.com",
    "trbvm.com",
    "mt2015.com",
    "binkmail.com",
    "bob.email",
    "clrmail.com",
    "coieo.com",
    "dontreg.com",
    "filzmail.com",
    "h8s.org",
    "ieatspam.eu",
    "inboxproxy.com",
    "jetable.org",
    "kasmail.com",
    "klassmaster.com",
    "klzlk.com",
    "letthemeatspam.com",
    "lol.ovpn.to",
    "lovemeleaveme.com",
    "maxmail.in",
    "meltmail.com",
    "mierdamail.com",
    "mintemail.com",
    "moncourrier.fr.nf",
    "monemail.fr.nf",
    "monmail.fr.nf",
    "nowmymail.com",
    "objectmail.com",
    "obobbo.com",
    "odnorazovoe.ru",
    "oneoffmail.com",
    "pookmail.com",
    "proxymail.eu",
    "rcpt.at",
    "rklips.com",
    "rmqkr.net",
    "s0ny.net",
    "safe-mail.net",
    "selfdestructingmail.com",
    "sendspamhere.com",
    "sharedmailbox.org",
    "skeefmail.com",
    "slopsbox.com",
    "smellfear.com",
    "snkmail.com",
    "sofimail.com",
    "sogetthis.com",
    "soodonims.com",
    "spam.la",
    "spamavert.com",
    "spambob.com",
    "spambog.com",
    "spambox.us",
    "spamcannon.com",
    "spamcero.com",
    "spamcon.org",
    "spamcorptastic.com",
    "spamcowboy.com",
    "spamday.com",
    "spamex.com",
    "spamfighter.cf",
    "tempsky.com",
    "tempr.email",
    "tmail.com",
    "tmailinator.com",
    "turual.com",
    "uggsrock.com",
    "uroid.com",
    "venompen.com",
    "veryrealemail.com",
    "vidchart.com",
    "wetrainbayarea.com",
    "wimsg.com",
    "xagloo.com",
    "xemaps.com",
    "xents.com",
    "xmaily.com",
    "xoxy.net",
    "xtram.com",
    "xwaretech.com",
    "yapped.net",
    "yopmail.fr",
    "yourdomain.com",
    "yppm.net",
    "yuurok.com",
    "z1p.biz",
    "za.com",
    "zehnminuten.de",
    "zippymail.info",
    "zoemail.net",
    "zomg.info",
}


class RegisterRequest(BaseModel):
    # Company info
    company_name: str
    slug: str  # unique url-safe identifier
    industry: str = "General"
    country: str = "United States"
    currency: str = "USD"
    # Admin user
    first_name: str
    last_name: str
    email: EmailStr
    password: str
    phone: str | None = None
    nic: str | None = None  # Pakistan CNIC: 13 digits (XXXXX-XXXXXXX-X)

    @field_validator("industry")
    @classmethod
    def validate_industry(cls, v: str) -> str:
        valid = [i.value for i in Industry]
        if v not in valid:
            return "general"
        return v

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str) -> str:
        v = v.lower().strip()
        if not re.match(r"^[a-z0-9][a-z0-9\-]{1,48}[a-z0-9]$", v):
            raise ValueError("Slug must be 3-50 chars, lowercase letters, numbers and hyphens only")
        return v

    @field_validator("email")
    @classmethod
    def validate_email_domain(cls, v: str) -> str:
        domain = v.split("@")[-1].lower()
        if domain in BLOCKED_EMAIL_DOMAINS:
            raise ValueError(
                "Please use a real business or personal email address. Temporary email services are not allowed."
            )
        return v

    @field_validator("nic")
    @classmethod
    def validate_nic(cls, v: str | None) -> str | None:
        if not v:
            return None
        normalized = re.sub(r"[-\s]", "", v)
        if not re.match(r"^\d{13}$", normalized):
            raise ValueError("NIC must be 13 digits. Format: XXXXX-XXXXXXX-X")
        return normalized

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


async def register_organization(db: AsyncSession, data: RegisterRequest) -> dict:
    # ── NIC uniqueness check ──────────────────────────────────────────────────
    if data.nic:
        nic_hash = _hash_nic(data.nic)
        try:
            existing_nic = await db.execute(select(User).where(User.nic_hash == nic_hash))
            if existing_nic.scalar_one_or_none():
                raise BusinessRuleError(
                    "A free trial has already been used with this NIC. Contact us on WhatsApp 0302-1234790 to upgrade."
                )
        except BusinessRuleError:
            raise
        except Exception:
            # Column may not exist yet — rollback aborted tx and skip NIC check
            await db.rollback()
            logger.warning("nic_hash column not ready yet, skipping NIC uniqueness check")

    # Check slug uniqueness (exclude soft-deleted orgs)
    existing = await db.execute(
        select(Organization).where(Organization.slug == data.slug, Organization.is_deleted == False)
    )
    if existing.scalar_one_or_none():
        raise BusinessRuleError(f"Organization slug '{data.slug}' is already taken. Please choose another.")

    # Check email uniqueness (exclude soft-deleted users)
    existing_email = await db.execute(select(User).where(User.email == data.email, User.is_deleted == False))
    if existing_email.scalar_one_or_none():
        raise BusinessRuleError("An account with this email already exists.")

    trial_ends = datetime.now(timezone.utc) + timedelta(days=14)
    industry = data.industry or "general"
    enabled_modules = get_modules_for_industry(industry)

    org = Organization(
        name=data.company_name,
        slug=data.slug,
        email=data.email,
        phone=data.phone,
        country=data.country,
        currency=data.currency,
        plan=SubscriptionPlan.TRIAL,
        status=OrganizationStatus.TRIAL,
        max_users=5,
        max_warehouses=2,
        is_demo=False,
        trial_ends_at=trial_ends,
        industry=industry,
        enabled_modules=enabled_modules,
    )
    db.add(org)
    await db.flush()

    db.add(
        OrganizationSettings(
            organization_id=org.id,
            tax_rate=10.0,
        )
    )

    user = User(
        organization_id=org.id,
        email=data.email,
        hashed_password=get_password_hash(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        is_superuser=True,  # Owner of org gets full access
        status=UserStatus.ACTIVE,
        nic_hash=_hash_nic(data.nic) if data.nic else None,
        email_verified=False,
    )
    db.add(user)

    # Seed a standard Chart of Accounts so Finance module is usable immediately
    from app.modules.finance.services.chart_of_accounts import seed_chart_of_accounts

    await seed_chart_of_accounts(db, org.id)

    await db.commit()
    await db.refresh(user)

    # ── Send OTP email ────────────────────────────────────────────────────────
    otp_sent = await _send_otp(data.email, data.first_name)

    access_token = create_access_token(
        str(user.id),
        {
            "org_id": str(org.id),
            "org_slug": org.slug,
        },
    )
    refresh_token = create_refresh_token(str(user.id))

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "requires_email_verification": True,
        "email_otp_sent": otp_sent,
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": f"{user.first_name} {user.last_name}",
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_superuser": False,
            "organization_id": str(org.id),
            "permissions": [],
            "avatar_url": None,
        },
        "org_slug": org.slug,
        "trial_ends_at": trial_ends.isoformat(),
        "trial_days": 14,
        "industry": industry,
        "enabled_modules": enabled_modules,
    }


# ── OTP helpers ───────────────────────────────────────────────────────────────

OTP_TTL = 600  # 10 minutes


async def _send_otp(email: str, name: str) -> bool:
    """Generate OTP, store in Redis, send email."""
    try:
        from app.core.cache.redis_client import cache
        from app.core.email import send_email, otp_email_html

        otp = str(secrets.randbelow(900000) + 100000)  # 6-digit OTP
        await cache.set(f"otp:{email}", otp, ttl=OTP_TTL)
        return await send_email(email, "Your FlowERP verification code", otp_email_html(otp, name))
    except Exception as e:
        logger.error(f"OTP send failed: {e}")
        return False


async def verify_email_otp(db: AsyncSession, email: str, otp: str) -> dict:
    """Verify OTP and mark email as verified. Returns updated user dict."""
    from app.core.cache.redis_client import cache
    from app.core.email import send_email, welcome_email_html

    stored = await cache.get(f"otp:{email}")
    if not stored:
        raise BusinessRuleError("OTP expired or not found. Please request a new one.")
    if stored != otp.strip():
        raise BusinessRuleError("Invalid verification code. Please check and try again.")

    # Mark email verified
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise BusinessRuleError("User not found.")

    user.email_verified = True
    await db.commit()

    # Delete OTP from Redis
    await cache.delete(f"otp:{email}")

    # Send welcome email
    result2 = await db.execute(select(Organization).where(Organization.id == user.organization_id))
    org = result2.scalar_one_or_none()
    if org:
        await send_email(
            email, f"Welcome to FlowERP, {user.first_name}! 🎉", welcome_email_html(user.first_name, org.name)
        )

    return {"success": True, "email": email, "message": "Email verified successfully."}


async def resend_otp(email: str, first_name: str) -> dict:
    """Resend OTP — rate limited: max 3 resends."""
    from app.core.cache.redis_client import cache

    resend_key = f"otp_resend_count:{email}"
    count = await cache.get(resend_key) or "0"
    if int(count) >= 3:
        raise BusinessRuleError("Too many OTP requests. Please wait 10 minutes and try again.")
    await cache.set(resend_key, str(int(count) + 1), ttl=OTP_TTL)
    sent = await _send_otp(email, first_name)
    return {"sent": sent, "message": "Verification code sent to your email."}
