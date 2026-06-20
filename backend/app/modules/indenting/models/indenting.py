"""
Indenting / Commission Agent Module Models
Handles: Principals, Indent Orders, Commission tracking, Buyer-Seller billing
"""
import uuid
from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import String, Text, Numeric, Date, DateTime, ForeignKey, Integer, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.shared.models import TenantModel, SoftDeleteMixin
from sqlalchemy import Enum as SAEnum
import enum


class IndentStatus(str, enum.Enum):
    DRAFT = "draft"
    CONFIRMED = "confirmed"
    IN_PROGRESS = "in_progress"
    SHIPPED = "shipped"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class CommissionStatus(str, enum.Enum):
    PENDING = "pending"
    INVOICED = "invoiced"
    RECEIVED = "received"


class Principal(TenantModel, SoftDeleteMixin):
    """Foreign principal / supplier that the agent represents."""
    __tablename__ = "indent_principals"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    country: Mapped[str | None] = mapped_column(String(100))
    contact_person: Mapped[str | None] = mapped_column(String(150))
    email: Mapped[str | None] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(String(50))
    commission_rate: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("5.00"))
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    payment_terms: Mapped[str | None] = mapped_column(String(200))
    notes: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    indent_orders: Mapped[list["IndentOrder"]] = relationship(back_populates="principal")


class IndentOrder(TenantModel, SoftDeleteMixin):
    """An indent placed by a local buyer for goods from a principal."""
    __tablename__ = "indent_orders"

    indent_number: Mapped[str] = mapped_column(String(50), nullable=False)
    principal_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("indent_principals.id"))
    buyer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    buyer_contact: Mapped[str | None] = mapped_column(String(150))
    buyer_email: Mapped[str | None] = mapped_column(String(200))
    buyer_phone: Mapped[str | None] = mapped_column(String(50))

    order_date: Mapped[date] = mapped_column(Date, default=date.today)
    expected_shipment: Mapped[date | None] = mapped_column(Date)
    actual_shipment: Mapped[date | None] = mapped_column(Date)

    status: Mapped[IndentStatus] = mapped_column(
        SAEnum(IndentStatus, native_enum=False), default=IndentStatus.DRAFT
    )

    currency: Mapped[str] = mapped_column(String(10), default="USD")
    exchange_rate: Mapped[Decimal] = mapped_column(Numeric(10, 4), default=Decimal("1.0000"))

    # Commission
    commission_rate: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("5.00"))
    commission_status: Mapped[CommissionStatus] = mapped_column(
        SAEnum(CommissionStatus, native_enum=False), default=CommissionStatus.PENDING
    )
    commission_received_date: Mapped[date | None] = mapped_column(Date)

    notes: Mapped[str | None] = mapped_column(Text)
    shipping_terms: Mapped[str | None] = mapped_column(String(50))  # FOB, CIF, CFR
    port_of_loading: Mapped[str | None] = mapped_column(String(100))
    port_of_discharge: Mapped[str | None] = mapped_column(String(100))

    principal: Mapped["Principal"] = relationship(back_populates="indent_orders")
    items: Mapped[list["IndentItem"]] = relationship(back_populates="order", cascade="all, delete-orphan")


class IndentItem(Base):
    """Line item in an indent order."""
    __tablename__ = "indent_items"

    id: Mapped[uuid.UUID] = mapped_column(default=uuid.uuid4, primary_key=True)
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("indent_orders.id"))
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    specification: Mapped[str | None] = mapped_column(Text)
    quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3), default=Decimal("0"))
    unit: Mapped[str | None] = mapped_column(String(30))
    unit_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), default=Decimal("0"))
    total_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    order: Mapped["IndentOrder"] = relationship(back_populates="items")
