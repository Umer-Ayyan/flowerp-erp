from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Float, Date, ForeignKey, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class DealType(str, enum.Enum):
    IMPORT = "import"
    EXPORT = "export"
    LOCAL = "local"


class DealStatus(str, enum.Enum):
    NEGOTIATING = "negotiating"
    CONFIRMED = "confirmed"
    IN_TRANSIT = "in_transit"
    DELIVERED = "delivered"
    SETTLED = "settled"


class PaymentType(str, enum.Enum):
    ADVANCE = "advance"
    PARTIAL = "partial"
    FINAL = "final"


class TradingDeal(TenantModel):
    __tablename__ = "trading_deals"

    deal_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    deal_type: Mapped[DealType] = mapped_column(SAEnum(DealType, native_enum=False), default=DealType.LOCAL)
    commodity: Mapped[str] = mapped_column(String(200), nullable=False)
    quantity: Mapped[float] = mapped_column(Float, default=0)
    unit: Mapped[str] = mapped_column(String(30), default="MT")
    buying_price: Mapped[float] = mapped_column(Float, default=0)
    selling_price: Mapped[float] = mapped_column(Float, default=0)
    margin: Mapped[float] = mapped_column(Float, default=0)
    supplier_name: Mapped[str | None] = mapped_column(String(200))
    buyer_name: Mapped[str | None] = mapped_column(String(200))
    origin_country: Mapped[str | None] = mapped_column(String(100))
    destination_country: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[DealStatus] = mapped_column(SAEnum(DealStatus, native_enum=False), default=DealStatus.NEGOTIATING)
    deal_date: Mapped[date | None] = mapped_column(Date)
    delivery_date: Mapped[date | None] = mapped_column(Date)
    lc_number: Mapped[str | None] = mapped_column(String(100))
    notes: Mapped[str | None] = mapped_column(Text)


class DealPayment(TenantModel):
    __tablename__ = "trading_deal_payments"

    deal_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("trading_deals.id"), nullable=False)
    payment_date: Mapped[date | None] = mapped_column(Date)
    amount: Mapped[float] = mapped_column(Float, default=0)
    payment_type: Mapped[PaymentType] = mapped_column(
        SAEnum(PaymentType, native_enum=False), default=PaymentType.PARTIAL
    )
    bank_reference: Mapped[str | None] = mapped_column(String(100))
    notes: Mapped[str | None] = mapped_column(Text)


class CommodityPrice(TenantModel):
    __tablename__ = "trading_commodity_prices"

    commodity: Mapped[str] = mapped_column(String(200), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), default="MT")
    buy_price: Mapped[float] = mapped_column(Float, default=0)
    sell_price: Mapped[float] = mapped_column(Float, default=0)
    market: Mapped[str | None] = mapped_column(String(100))
    date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
