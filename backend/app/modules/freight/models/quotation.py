"""Quotations & Rate Cards."""

from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, JSON, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class QuoteStatus(str, enum.Enum):
    DRAFT = "draft"
    SENT = "sent"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    EXPIRED = "expired"


class Quotation(BaseModel):
    __tablename__ = "quotations"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )

    quote_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    status: Mapped[QuoteStatus] = mapped_column(SAEnum(QuoteStatus, native_enum=False), default=QuoteStatus.DRAFT)

    # Customer
    customer_name: Mapped[str | None] = mapped_column(String(200))
    customer_email: Mapped[str | None] = mapped_column(String(255))
    customer_ref: Mapped[str | None] = mapped_column(String(100))

    # Route
    mode: Mapped[str | None] = mapped_column(String(20))
    origin_port: Mapped[str | None] = mapped_column(String(100))
    destination_port: Mapped[str | None] = mapped_column(String(100))
    origin_country: Mapped[str | None] = mapped_column(String(100))
    destination_country: Mapped[str | None] = mapped_column(String(100))
    carrier: Mapped[str | None] = mapped_column(String(100))
    freight_type: Mapped[str | None] = mapped_column(String(20))  # FCL/LCL/air_cargo

    # Cargo
    description: Mapped[str | None] = mapped_column(Text)
    packages: Mapped[int | None] = mapped_column(Integer)
    gross_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))
    volume_cbm: Mapped[float | None] = mapped_column(Numeric(10, 3))

    # Rate lines (JSON: [{description, unit, rate, qty, amount, currency}])
    rate_lines: Mapped[list | None] = mapped_column(JSON, default=list)
    total_amount: Mapped[float | None] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")

    # Validity
    valid_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    transit_days: Mapped[int | None] = mapped_column(Integer)

    notes: Mapped[str | None] = mapped_column(Text)
    terms: Mapped[str | None] = mapped_column(Text)


class RateCard(BaseModel):
    """Saved rate template for a specific lane/carrier combination."""

    __tablename__ = "rate_cards"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    mode: Mapped[str | None] = mapped_column(String(20))
    carrier: Mapped[str | None] = mapped_column(String(100))
    origin_port: Mapped[str | None] = mapped_column(String(100))
    destination_port: Mapped[str | None] = mapped_column(String(100))
    freight_type: Mapped[str | None] = mapped_column(String(20))

    # Rate lines JSON
    rate_lines: Mapped[list | None] = mapped_column(JSON, default=list)
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    transit_days: Mapped[int | None] = mapped_column(Integer)

    effective_from: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    effective_to: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(Text)
