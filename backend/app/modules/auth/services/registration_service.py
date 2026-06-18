"""
Self-service registration — creates org + admin user with 14-day trial.
"""
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr, field_validator
import re

from app.core.security import create_access_token, create_refresh_token, get_password_hash
from app.modules.auth.models.organization import Organization, OrganizationSettings, SubscriptionPlan, OrganizationStatus
from app.modules.auth.models.user import User, UserStatus
from app.shared.exceptions import BusinessRuleError
from app.core.modules.registry import get_modules_for_industry, INDUSTRY_LABELS, Industry

# Disposable/temp email domains — blocked from registering
BLOCKED_EMAIL_DOMAINS = {
    "mailinator.com", "tempmail.com", "guerrillamail.com", "throwam.com",
    "yopmail.com", "trashmail.com", "fakeinbox.com", "sharklasers.com",
    "guerrillamailblock.com", "grr.la", "guerrillamail.info", "spam4.me",
    "dispostable.com", "mailnull.com", "spamgourmet.com", "trashmail.me",
    "discard.email", "spamfree24.org", "maildrop.cc", "tempinbox.com",
    "getnada.com", "temp-mail.org", "throwaway.email", "mailnesia.com",
    "spamherelots.com", "trbvm.com", "mt2015.com", "binkmail.com",
    "bob.email", "clrmail.com", "coieo.com", "dontreg.com",
    "filzmail.com", "h8s.org", "ieatspam.eu", "inboxproxy.com",
    "jetable.org", "kasmail.com", "klassmaster.com", "klzlk.com",
    "letthemeatspam.com", "lol.ovpn.to", "lovemeleaveme.com",
    "maxmail.in", "meltmail.com", "mierdamail.com", "mintemail.com",
    "moncourrier.fr.nf", "monemail.fr.nf", "monmail.fr.nf",
    "nowmymail.com", "objectmail.com", "obobbo.com", "odnorazovoe.ru",
    "oneoffmail.com", "pookmail.com", "proxymail.eu", "rcpt.at",
    "rklips.com", "rmqkr.net", "s0ny.net", "safe-mail.net",
    "selfdestructingmail.com", "sendspamhere.com", "sharedmailbox.org",
    "skeefmail.com", "slopsbox.com", "smellfear.com", "snkmail.com",
    "sofimail.com", "sogetthis.com", "soodonims.com", "spam.la",
    "spamavert.com", "spambob.com", "spambog.com", "spambox.us",
    "spamcannon.com", "spamcero.com", "spamcon.org", "spamcorptastic.com",
    "spamcowboy.com", "spamday.com", "spamex.com", "spamfighter.cf",
    "tempsky.com", "tempr.email", "tmail.com", "tmailinator.com",
    "turual.com", "uggsrock.com", "uroid.com", "venompen.com",
    "veryrealemail.com", "vidchart.com", "wetrainbayarea.com",
    "wimsg.com", "xagloo.com", "xemaps.com", "xents.com",
    "xmaily.com", "xoxy.net", "xtram.com", "xwaretech.com",
    "yapped.net", "yopmail.fr", "yourdomain.com", "yppm.net",
    "yuurok.com", "z1p.biz", "za.com", "zehnminuten.de",
    "zippymail.info", "zoemail.net", "zomg.info",
}


class RegisterRequest(BaseModel):
    # Company info
    company_name: str
    slug: str           # unique url-safe identifier
    industry: str = "General"
    country: str = "United States"
    currency: str = "USD"
    # Admin user
    first_name: str
    last_name: str
    email: EmailStr
    password: str
    phone: str | None = None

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
        if not re.match(r'^[a-z0-9][a-z0-9\-]{1,48}[a-z0-9]$', v):
            raise ValueError("Slug must be 3-50 chars, lowercase letters, numbers and hyphens only")
        return v

    @field_validator("email")
    @classmethod
    def validate_email_domain(cls, v: str) -> str:
        domain = v.split("@")[-1].lower()
        if domain in BLOCKED_EMAIL_DOMAINS:
            raise ValueError("Please use a real business or personal email address. Temporary email services are not allowed.")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


async def register_organization(db: AsyncSession, data: RegisterRequest) -> dict:
    # Check slug uniqueness
    existing = await db.execute(
        select(Organization).where(Organization.slug == data.slug)
    )
    if existing.scalar_one_or_none():
        raise BusinessRuleError(f"Organization slug '{data.slug}' is already taken. Please choose another.")

    # Check email uniqueness (across platform)
    existing_email = await db.execute(
        select(User).where(User.email == data.email)
    )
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

    db.add(OrganizationSettings(
        organization_id=org.id,
        tax_rate=10.0,
    ))

    user = User(
        organization_id=org.id,
        email=data.email,
        hashed_password=get_password_hash(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        is_superuser=True,   # Owner of org gets full access
        status=UserStatus.ACTIVE,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    access_token = create_access_token(str(user.id), {
        "org_id": str(org.id),
        "org_slug": org.slug,
    })
    refresh_token = create_refresh_token(str(user.id))

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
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
