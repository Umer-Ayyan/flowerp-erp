"""Customs Management Models."""

from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, JSON, Integer
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class DeclarationType(str, enum.Enum):
    IMPORT = "import"
    EXPORT = "export"
    TRANSIT = "transit"
    TEMPORARY = "temporary"


class DeclarationStatus(str, enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    CLEARED = "cleared"


class CustomsDeclaration(BaseModel):
    __tablename__ = "customs_declarations"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )
    declaration_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    declaration_type: Mapped[DeclarationType] = mapped_column(
        SAEnum(DeclarationType, native_enum=False), nullable=False
    )
    status: Mapped[DeclarationStatus] = mapped_column(
        SAEnum(DeclarationStatus, native_enum=False), default=DeclarationStatus.DRAFT
    )

    # Linked shipment (optional)
    shipment_ref: Mapped[str | None] = mapped_column(String(50))

    # Parties
    importer_name: Mapped[str | None] = mapped_column(String(200))
    exporter_name: Mapped[str | None] = mapped_column(String(200))
    consignee_name: Mapped[str | None] = mapped_column(String(200))

    # Cargo
    country_of_origin: Mapped[str | None] = mapped_column(String(100))
    country_of_destination: Mapped[str | None] = mapped_column(String(100))
    port_of_entry: Mapped[str | None] = mapped_column(String(100))
    hs_codes: Mapped[list | None] = mapped_column(JSON, default=list)  # [{code, description, qty, value}]
    goods_description: Mapped[str | None] = mapped_column(Text)
    packages: Mapped[int | None] = mapped_column(Integer)
    gross_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))

    # Financials
    customs_value: Mapped[float | None] = mapped_column(Numeric(14, 2))
    duty_amount: Mapped[float | None] = mapped_column(Numeric(14, 2))
    tax_amount: Mapped[float | None] = mapped_column(Numeric(14, 2))
    total_charges: Mapped[float | None] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")

    # Dates
    submission_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    clearance_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    notes: Mapped[str | None] = mapped_column(Text)


class HSCode(BaseModel):
    __tablename__ = "hs_codes"

    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    unit: Mapped[str | None] = mapped_column(String(50))
    duty_rate: Mapped[float | None] = mapped_column(Numeric(6, 3))  # percentage
    notes: Mapped[str | None] = mapped_column(Text)
    organization_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)  # NULL = global


class DocumentType(str, enum.Enum):
    BILL_OF_LADING = "bill_of_lading"
    AIR_WAYBILL = "air_waybill"
    COMMERCIAL_INVOICE = "commercial_invoice"
    PACKING_LIST = "packing_list"
    CERTIFICATE_OF_ORIGIN = "certificate_of_origin"
    CUSTOMS_DECLARATION = "customs_declaration"
    INSURANCE_CERT = "insurance_cert"
    PHYTOSANITARY = "phytosanitary"
    OTHER = "other"


class CustomsDocument(BaseModel):
    __tablename__ = "customs_documents"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )
    declaration_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    shipment_ref: Mapped[str | None] = mapped_column(String(50))
    document_type: Mapped[DocumentType] = mapped_column(SAEnum(DocumentType, native_enum=False), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    reference_no: Mapped[str | None] = mapped_column(String(100))
    file_url: Mapped[str | None] = mapped_column(String(1000))
    file_size: Mapped[int | None] = mapped_column(Integer)
    notes: Mapped[str | None] = mapped_column(Text)
