from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Integer, Boolean, ForeignKey, Enum as SAEnum, Date, DateTime, JSON
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date
import uuid
import enum

from app.core.database import TenantModel


class ContractType(str, enum.Enum):
    AMC = "amc"  # Annual Maintenance Contract
    WARRANTY = "warranty"
    RENTAL = "rental"
    SUPPORT = "support"
    ONE_TIME = "one_time"


class ContractStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    SUSPENDED = "suspended"


class JobCardStatus(str, enum.Enum):
    OPEN = "open"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    PENDING_PARTS = "pending_parts"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    BILLED = "billed"


class JobPriority(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class ServiceItemType(str, enum.Enum):
    LABOUR = "labour"
    PART = "part"
    TRAVEL = "travel"
    CONSUMABLE = "consumable"


# ── Service Contract ────────────────────────────────────────────────────────────
class ServiceContract(TenantModel):
    __tablename__ = "service_contracts"

    contract_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    customer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    customer_email: Mapped[str | None] = mapped_column(String(255))
    customer_address: Mapped[str | None] = mapped_column(Text)

    contract_type: Mapped[ContractType] = mapped_column(
        SAEnum(ContractType, native_enum=False), default=ContractType.AMC
    )
    status: Mapped[ContractStatus] = mapped_column(
        SAEnum(ContractStatus, native_enum=False), default=ContractStatus.DRAFT
    )

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    scope_of_work: Mapped[str | None] = mapped_column(Text)

    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    value: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    billing_cycle: Mapped[str] = mapped_column(String(20), default="monthly")  # monthly, quarterly, yearly, one_time
    payment_terms: Mapped[int] = mapped_column(Integer, default=30)

    # Items covered (equipment, locations, etc.)
    covered_items: Mapped[list] = mapped_column(JSON, default=list)  # [{name, serial, model}]
    inclusions: Mapped[str | None] = mapped_column(Text)
    exclusions: Mapped[str | None] = mapped_column(Text)

    # Limits
    visits_per_year: Mapped[int | None] = mapped_column(Integer)
    response_time_hours: Mapped[int | None] = mapped_column(Integer)

    assigned_team: Mapped[str | None] = mapped_column(String(200))
    notes: Mapped[str | None] = mapped_column(Text)
    attachments: Mapped[list] = mapped_column(JSON, default=list)

    job_cards: Mapped[list["JobCard"]] = relationship("JobCard", back_populates="contract")


# ── Job Card / Service Ticket ────────────────────────────────────────────────────
class JobCard(TenantModel):
    __tablename__ = "job_cards"

    job_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    contract_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("service_contracts.id"), nullable=True
    )
    assigned_to_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    status: Mapped[JobCardStatus] = mapped_column(SAEnum(JobCardStatus, native_enum=False), default=JobCardStatus.OPEN)
    priority: Mapped[JobPriority] = mapped_column(SAEnum(JobPriority, native_enum=False), default=JobPriority.MEDIUM)

    # Customer info (can be ad-hoc without contract)
    customer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    customer_email: Mapped[str | None] = mapped_column(String(255))
    customer_address: Mapped[str | None] = mapped_column(Text)

    # Problem
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    problem_description: Mapped[str | None] = mapped_column(Text)
    equipment_name: Mapped[str | None] = mapped_column(String(200))
    equipment_serial: Mapped[str | None] = mapped_column(String(100))
    equipment_model: Mapped[str | None] = mapped_column(String(100))

    # Scheduling
    reported_date: Mapped[date] = mapped_column(Date, nullable=False)
    scheduled_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Resolution
    diagnosis: Mapped[str | None] = mapped_column(Text)
    resolution: Mapped[str | None] = mapped_column(Text)
    technician_notes: Mapped[str | None] = mapped_column(Text)

    # Billing
    is_billable: Mapped[bool] = mapped_column(Boolean, default=True)
    labour_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    parts_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    travel_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    other_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    discount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    tax_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    total_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    invoice_no: Mapped[str | None] = mapped_column(String(50))
    is_invoiced: Mapped[bool] = mapped_column(Boolean, default=False)

    # Customer sign-off
    customer_signature: Mapped[str | None] = mapped_column(Text)  # base64 or url
    customer_rating: Mapped[int | None] = mapped_column(Integer)  # 1-5
    customer_feedback: Mapped[str | None] = mapped_column(Text)

    attachments: Mapped[list] = mapped_column(JSON, default=list)

    contract: Mapped["ServiceContract | None"] = relationship("ServiceContract", back_populates="job_cards")
    items: Mapped[list["JobCardItem"]] = relationship("JobCardItem", back_populates="job_card")


# ── Job Card Item (parts/labour lines) ──────────────────────────────────────────
class JobCardItem(TenantModel):
    __tablename__ = "job_card_items"

    job_card_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("job_cards.id"), nullable=False)
    item_type: Mapped[ServiceItemType] = mapped_column(
        SAEnum(ServiceItemType, native_enum=False), default=ServiceItemType.LABOUR
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    qty: Mapped[float] = mapped_column(Numeric(14, 4), default=1.0)
    unit: Mapped[str] = mapped_column(String(20), default="unit")
    unit_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    discount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    line_total: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    from_inventory: Mapped[bool] = mapped_column(Boolean, default=False)
    product_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    job_card: Mapped["JobCard"] = relationship("JobCard", back_populates="items")
