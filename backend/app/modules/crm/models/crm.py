from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Numeric, Integer, Boolean, ForeignKey, Enum as SAEnum, Date, DateTime, JSON
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date
import uuid
import enum

from app.core.database import TenantModel


class LeadSource(str, enum.Enum):
    WEBSITE = "website"
    REFERRAL = "referral"
    SOCIAL_MEDIA = "social_media"
    COLD_CALL = "cold_call"
    EXHIBITION = "exhibition"
    EMAIL_CAMPAIGN = "email_campaign"
    WALK_IN = "walk_in"
    PARTNER = "partner"
    OTHER = "other"


class LeadStatus(str, enum.Enum):
    NEW = "new"
    CONTACTED = "contacted"
    QUALIFIED = "qualified"
    PROPOSAL = "proposal"
    NEGOTIATION = "negotiation"
    WON = "won"
    LOST = "lost"


class ActivityType(str, enum.Enum):
    CALL = "call"
    MEETING = "meeting"
    EMAIL = "email"
    TASK = "task"
    NOTE = "note"
    DEMO = "demo"
    FOLLOW_UP = "follow_up"


class ActivityStatus(str, enum.Enum):
    PENDING = "pending"
    DONE = "done"
    CANCELLED = "cancelled"


class ContactType(str, enum.Enum):
    PROSPECT = "prospect"
    CUSTOMER = "customer"
    PARTNER = "partner"
    VENDOR = "vendor"
    OTHER = "other"


# ── CRM Company (Account) ───────────────────────────────────────────────────────
class CRMCompany(TenantModel):
    __tablename__ = "crm_companies"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    industry: Mapped[str | None] = mapped_column(String(100))
    website: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(255))
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    country: Mapped[str] = mapped_column(String(100), default="Pakistan")
    annual_revenue: Mapped[float | None] = mapped_column(Float)
    employee_count: Mapped[int | None] = mapped_column(Integer)
    notes: Mapped[str | None] = mapped_column(Text)
    tags: Mapped[list] = mapped_column(JSON, default=list)

    contacts: Mapped[list["CRMContact"]] = relationship("CRMContact", back_populates="company")
    leads: Mapped[list["Lead"]] = relationship("Lead", back_populates="company")


# ── CRM Contact ─────────────────────────────────────────────────────────────────
class CRMContact(TenantModel):
    __tablename__ = "crm_contacts"

    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str | None] = mapped_column(String(100))
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(30))
    mobile: Mapped[str | None] = mapped_column(String(30))
    position: Mapped[str | None] = mapped_column(String(100))
    department: Mapped[str | None] = mapped_column(String(100))
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("crm_companies.id"), nullable=True
    )
    contact_type: Mapped[ContactType] = mapped_column(
        SAEnum(ContactType, native_enum=False), default=ContactType.PROSPECT
    )
    linkedin: Mapped[str | None] = mapped_column(String(255))
    notes: Mapped[str | None] = mapped_column(Text)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    tags: Mapped[list] = mapped_column(JSON, default=list)

    company: Mapped["CRMCompany | None"] = relationship("CRMCompany", back_populates="contacts")
    leads: Mapped[list["Lead"]] = relationship("Lead", back_populates="contact")
    activities: Mapped[list["CRMActivity"]] = relationship(
        "CRMActivity", back_populates="contact", foreign_keys="[CRMActivity.contact_id]"
    )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name or ''}".strip()


# ── Lead / Opportunity ──────────────────────────────────────────────────────────
class Lead(TenantModel):
    __tablename__ = "leads"

    lead_no: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)

    # Quick fields (when no company/contact exists yet)
    company_name: Mapped[str | None] = mapped_column(String(200))
    contact_name: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(30))

    # Linked records
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("crm_companies.id"), nullable=True
    )
    contact_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("crm_contacts.id"), nullable=True
    )
    assigned_to_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    # Pipeline
    source: Mapped[LeadSource] = mapped_column(SAEnum(LeadSource, native_enum=False), default=LeadSource.OTHER)
    status: Mapped[LeadStatus] = mapped_column(SAEnum(LeadStatus, native_enum=False), default=LeadStatus.NEW)
    pipeline_stage: Mapped[int] = mapped_column(Integer, default=0)  # stage index

    # Deal value
    value: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    currency: Mapped[str] = mapped_column(String(10), default="PKR")
    probability: Mapped[int] = mapped_column(Integer, default=20)  # 0-100 %
    expected_close_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    actual_close_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # Details
    description: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    lost_reason: Mapped[str | None] = mapped_column(String(255))
    tags: Mapped[list] = mapped_column(JSON, default=list)

    company: Mapped["CRMCompany | None"] = relationship("CRMCompany", back_populates="leads")
    contact: Mapped["CRMContact | None"] = relationship("CRMContact", back_populates="leads")
    activities: Mapped[list["CRMActivity"]] = relationship(
        "CRMActivity", back_populates="lead", foreign_keys="[CRMActivity.lead_id]"
    )


# ── Activity / Task ──────────────────────────────────────────────────────────────
class CRMActivity(TenantModel):
    __tablename__ = "crm_activities"

    lead_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("leads.id"), nullable=True)
    contact_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("crm_contacts.id"), nullable=True
    )
    assigned_to_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    activity_type: Mapped[ActivityType] = mapped_column(
        SAEnum(ActivityType, native_enum=False), default=ActivityType.TASK
    )
    status: Mapped[ActivityStatus] = mapped_column(
        SAEnum(ActivityStatus, native_enum=False), default=ActivityStatus.PENDING
    )

    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    outcome: Mapped[str | None] = mapped_column(Text)

    due_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_minutes: Mapped[int | None] = mapped_column(Integer)

    lead: Mapped["Lead | None"] = relationship("Lead", back_populates="activities", foreign_keys=[lead_id])
    contact: Mapped["CRMContact | None"] = relationship(
        "CRMContact", back_populates="activities", foreign_keys=[contact_id]
    )
