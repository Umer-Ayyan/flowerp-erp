from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum

from app.core.database import TenantModel, Base


class SessionStatus(str, enum.Enum):
    OPEN = "open"
    CLOSED = "closed"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    CARD = "card"
    EASYPAISA = "easypaisa"
    JAZZCASH = "jazzcash"
    BANK = "bank"


class SaleStatus(str, enum.Enum):
    COMPLETED = "completed"
    REFUNDED = "refunded"


class POSSession(TenantModel):
    __tablename__ = "pos_sessions"

    session_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    cashier_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    opened_at: Mapped[str | None] = mapped_column(DateTime(timezone=True), nullable=True)
    closed_at: Mapped[str | None] = mapped_column(DateTime(timezone=True), nullable=True)
    opening_cash: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    closing_cash: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    total_sales: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=SessionStatus.OPEN, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    sales: Mapped[list["POSSale"]] = relationship("POSSale", back_populates="session")


class POSSale(TenantModel):
    __tablename__ = "pos_sales"

    sale_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_sessions.id"), nullable=False)
    customer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    subtotal: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    discount_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    tax_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    total: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    paid_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    change_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(20), default=PaymentMethod.CASH, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=SaleStatus.COMPLETED, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    session: Mapped["POSSession"] = relationship("POSSession", back_populates="sales")
    items: Mapped[list["POSSaleItem"]] = relationship("POSSaleItem", back_populates="sale")


class POSSaleItem(Base):
    __tablename__ = "pos_sale_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sale_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_sales.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    product_name: Mapped[str] = mapped_column(String(300), nullable=False)
    product_sku: Mapped[str | None] = mapped_column(String(100), nullable=True)
    qty: Mapped[float] = mapped_column(Numeric(12, 3), nullable=False)
    unit_price: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    discount_pct: Mapped[float] = mapped_column(Numeric(5, 2), default=0, nullable=False)
    line_total: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    org_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    sale: Mapped["POSSale"] = relationship("POSSale", back_populates="items")
