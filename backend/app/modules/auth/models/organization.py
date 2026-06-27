from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Boolean, JSON, Text, Enum as SAEnum, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid
import enum

from app.core.database import BaseModel


class SubscriptionPlan(str, enum.Enum):
    TRIAL = "trial"
    STARTER = "starter"
    GROWTH = "growth"
    ENTERPRISE = "enterprise"


class OrganizationStatus(str, enum.Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    TRIAL = "trial"


class Organization(BaseModel):
    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20))
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    country: Mapped[str] = mapped_column(String(100), default="Pakistan")
    currency: Mapped[str] = mapped_column(String(10), default="PKR")
    timezone: Mapped[str] = mapped_column(String(50), default="Asia/Karachi")
    fiscal_year_start: Mapped[int] = mapped_column(default=7)  # July
    logo_url: Mapped[str | None] = mapped_column(String(500))
    tax_number: Mapped[str | None] = mapped_column(String(50))
    plan: Mapped[SubscriptionPlan] = mapped_column(
        SAEnum(SubscriptionPlan, native_enum=False), default=SubscriptionPlan.TRIAL
    )
    status: Mapped[OrganizationStatus] = mapped_column(
        SAEnum(OrganizationStatus, native_enum=False), default=OrganizationStatus.TRIAL
    )
    max_users: Mapped[int] = mapped_column(default=5)
    max_warehouses: Mapped[int] = mapped_column(default=2)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    trial_ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    subscription_ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    website: Mapped[str | None] = mapped_column(String(255), nullable=True)
    industry: Mapped[str] = mapped_column(String(50), default="general")
    enabled_modules: Mapped[list] = mapped_column(JSON, default=list)
    enabled_features: Mapped[list] = mapped_column(JSON, default=list)

    @property
    def trial_days_left(self) -> int:
        if not self.trial_ends_at:
            return 0
        delta = self.trial_ends_at.replace(tzinfo=timezone.utc) - datetime.now(timezone.utc)
        return max(0, delta.days)

    @property
    def is_trial_expired(self) -> bool:
        if self.plan != SubscriptionPlan.TRIAL:
            return False
        if not self.trial_ends_at:
            return True
        return datetime.now(timezone.utc) > self.trial_ends_at.replace(tzinfo=timezone.utc)

    users: Mapped[list["User"]] = relationship(
        "User",
        back_populates="organization",
        foreign_keys="[User.organization_id]",
        primaryjoin="Organization.id == User.organization_id",
    )
    settings: Mapped["OrganizationSettings"] = relationship(
        "OrganizationSettings", back_populates="organization", uselist=False
    )

    def __repr__(self):
        return f"<Organization {self.name}>"


class OrganizationSettings(BaseModel):
    __tablename__ = "organization_settings"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, unique=True
    )
    low_stock_alert_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    low_stock_threshold_percent: Mapped[float] = mapped_column(default=20.0)
    auto_generate_po: Mapped[bool] = mapped_column(Boolean, default=False)
    require_po_approval: Mapped[bool] = mapped_column(Boolean, default=True)
    require_so_approval: Mapped[bool] = mapped_column(Boolean, default=False)
    payment_terms_days: Mapped[int] = mapped_column(default=30)
    invoice_prefix: Mapped[str] = mapped_column(String(10), default="INV")
    tax_rate: Mapped[float] = mapped_column(default=17.0)  # GST Pakistan
    extra_config: Mapped[dict] = mapped_column(JSON, default=dict)

    organization: Mapped["Organization"] = relationship("Organization", back_populates="settings")
