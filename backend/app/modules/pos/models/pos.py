from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Integer, Boolean, Float, Date, ForeignKey, DateTime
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
    customer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("pos_customers.id"), nullable=True
    )
    customer_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    table_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_tables.id"), nullable=True)
    subtotal: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    discount_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    tax_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    total: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    paid_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    change_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(20), default=PaymentMethod.CASH, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=SaleStatus.COMPLETED, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    loyalty_points_earned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    loyalty_points_redeemed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    receipt_printed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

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


class POSTable(TenantModel):
    """Restaurant/cafe table management for POS"""

    __tablename__ = "pos_tables"

    table_number: Mapped[str] = mapped_column(String(20), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, default=4)
    status: Mapped[str] = mapped_column(String(20), default="available")
    current_sale_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("pos_sales.id"), nullable=True
    )
    section: Mapped[str | None] = mapped_column(String(50), nullable=True)


class POSHold(TenantModel):
    """Held/parked sales"""

    __tablename__ = "pos_holds"

    hold_number: Mapped[str] = mapped_column(String(20), nullable=False)
    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_sessions.id"), nullable=False)
    customer_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    table_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_tables.id"), nullable=True)
    items: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    total: Mapped[float] = mapped_column(Float, default=0)


class POSCustomer(TenantModel):
    """POS loyalty customers"""

    __tablename__ = "pos_customers"

    customer_number: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    email: Mapped[str | None] = mapped_column(String(200), nullable=True)
    points: Mapped[int] = mapped_column(Integer, default=0)
    total_spent: Mapped[float] = mapped_column(Float, default=0)
    visits: Mapped[int] = mapped_column(Integer, default=0)
    tier: Mapped[str] = mapped_column(String(20), default="standard")


class POSCategory(TenantModel):
    """Product categories for POS grid"""

    __tablename__ = "pos_categories"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    icon: Mapped[str | None] = mapped_column(String(10), nullable=True)
    color: Mapped[str] = mapped_column(String(20), default="#7c3aed")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class POSDiscount(TenantModel):
    """Saved discount promotions"""

    __tablename__ = "pos_discounts"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    min_amount: Mapped[float] = mapped_column(Float, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    valid_from: Mapped[str | None] = mapped_column(Date, nullable=True)
    valid_until: Mapped[str | None] = mapped_column(Date, nullable=True)


class POSExpense(TenantModel):
    """Cash out / petty cash expenses from POS"""

    __tablename__ = "pos_expenses"

    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_sessions.id"), nullable=False)
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)


class POSSplitPayment(TenantModel):
    """Split payment records for a sale"""

    __tablename__ = "pos_split_payments"

    sale_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("pos_sales.id"), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(20), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    reference: Mapped[str | None] = mapped_column(String(100), nullable=True)
