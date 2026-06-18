"""Freight Invoice / Debit Note."""
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class InvoiceStatus(str, enum.Enum):
    DRAFT    = "draft"
    ISSUED   = "issued"
    SENT     = "sent"
    PARTIAL  = "partial"
    PAID     = "paid"
    OVERDUE  = "overdue"
    VOID     = "void"


class InvoiceType(str, enum.Enum):
    FREIGHT_INVOICE = "freight_invoice"
    DEBIT_NOTE      = "debit_note"
    CREDIT_NOTE     = "credit_note"
    PROFORMA        = "proforma"


class FreightInvoice(BaseModel):
    __tablename__ = "freight_invoices"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True)

    invoice_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    invoice_type: Mapped[InvoiceType] = mapped_column(SAEnum(InvoiceType, native_enum=False), default=InvoiceType.FREIGHT_INVOICE)
    status: Mapped[InvoiceStatus] = mapped_column(SAEnum(InvoiceStatus, native_enum=False), default=InvoiceStatus.DRAFT)

    # Links
    job_no: Mapped[str | None] = mapped_column(String(50))
    shipment_ref: Mapped[str | None] = mapped_column(String(50))
    quotation_ref: Mapped[str | None] = mapped_column(String(50))

    # Bill to
    billed_to_name: Mapped[str | None] = mapped_column(String(200))
    billed_to_address: Mapped[str | None] = mapped_column(Text)
    billed_to_email: Mapped[str | None] = mapped_column(String(255))

    # Route summary (for display on invoice)
    origin: Mapped[str | None] = mapped_column(String(200))
    destination: Mapped[str | None] = mapped_column(String(200))
    bl_awb: Mapped[str | None] = mapped_column(String(100))
    carrier: Mapped[str | None] = mapped_column(String(100))

    # Line items JSON: [{description, qty, unit, unit_price, amount, currency}]
    line_items: Mapped[list | None] = mapped_column(JSON, default=list)

    # Totals
    subtotal: Mapped[float | None] = mapped_column(Numeric(14, 2))
    tax_rate: Mapped[float | None] = mapped_column(Numeric(6, 3))
    tax_amount: Mapped[float | None] = mapped_column(Numeric(14, 2))
    total_amount: Mapped[float | None] = mapped_column(Numeric(14, 2))
    paid_amount: Mapped[float | None] = mapped_column(Numeric(14, 2), default=0)
    balance_due: Mapped[float | None] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")

    # Dates
    issue_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    due_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    paid_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    notes: Mapped[str | None] = mapped_column(Text)
    payment_terms: Mapped[str | None] = mapped_column(String(100))
