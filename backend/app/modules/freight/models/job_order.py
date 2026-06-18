"""Job Order — central dossier linking all FF activities."""
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, JSON, Integer
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class JobStatus(str, enum.Enum):
    DRAFT       = "draft"
    CONFIRMED   = "confirmed"
    IN_PROGRESS = "in_progress"
    AT_CUSTOMS  = "at_customs"
    COMPLETED   = "completed"
    CANCELLED   = "cancelled"


class JobType(str, enum.Enum):
    IMPORT  = "import"
    EXPORT  = "export"
    TRANSIT = "transit"
    LOCAL   = "local"


class JobOrder(BaseModel):
    __tablename__ = "job_orders"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True)

    # Identity
    job_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    job_type: Mapped[JobType] = mapped_column(SAEnum(JobType, native_enum=False), nullable=False)
    status: Mapped[JobStatus] = mapped_column(SAEnum(JobStatus, native_enum=False), default=JobStatus.DRAFT)

    # Links to other modules (stored as refs, not FK to keep it flexible)
    shipment_ref: Mapped[str | None] = mapped_column(String(50))
    declaration_no: Mapped[str | None] = mapped_column(String(50))
    quotation_ref: Mapped[str | None] = mapped_column(String(50))

    # Parties
    customer_name: Mapped[str | None] = mapped_column(String(200))
    customer_ref: Mapped[str | None] = mapped_column(String(100))
    shipper_name: Mapped[str | None] = mapped_column(String(200))
    consignee_name: Mapped[str | None] = mapped_column(String(200))
    agent_name: Mapped[str | None] = mapped_column(String(200))   # overseas agent

    # Freight details
    mode: Mapped[str | None] = mapped_column(String(20))          # air/sea/land
    carrier: Mapped[str | None] = mapped_column(String(100))
    vessel_flight: Mapped[str | None] = mapped_column(String(100))
    origin_port: Mapped[str | None] = mapped_column(String(100))
    destination_port: Mapped[str | None] = mapped_column(String(100))
    origin_country: Mapped[str | None] = mapped_column(String(100))
    destination_country: Mapped[str | None] = mapped_column(String(100))

    # Cargo
    description: Mapped[str | None] = mapped_column(Text)
    packages: Mapped[int | None] = mapped_column(Integer)
    gross_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))
    volume_cbm: Mapped[float | None] = mapped_column(Numeric(10, 3))
    chargeable_weight: Mapped[float | None] = mapped_column(Numeric(10, 3))

    # Dates
    etd: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    eta: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Financials — summary (detail in FreightInvoice)
    selling_total: Mapped[float | None] = mapped_column(Numeric(14, 2))   # billed to customer
    buying_total: Mapped[float | None] = mapped_column(Numeric(14, 2))    # cost (carrier + agent)
    profit: Mapped[float | None] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")

    # Charges breakdown (JSON list of {description, sell, buy, currency})
    charges: Mapped[list | None] = mapped_column(JSON, default=list)

    # Assigned to
    assigned_to: Mapped[str | None] = mapped_column(String(200))
    internal_notes: Mapped[str | None] = mapped_column(Text)
