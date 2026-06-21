from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Float, Date, ForeignKey, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class PaddyStatus(str, enum.Enum):
    RECEIVED = "received"
    MILLING = "milling"
    MILLED = "milled"
    SOLD = "sold"


class RiceGrade(str, enum.Enum):
    PREMIUM = "premium"
    STANDARD = "standard"
    BROKEN = "broken"


class RiceOrderStatus(str, enum.Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    DELIVERED = "delivered"
    PAID = "paid"


class PaddyLot(TenantModel):
    __tablename__ = "rice_paddy_lots"

    lot_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    variety: Mapped[str] = mapped_column(String(100), nullable=False)
    source_farm: Mapped[str | None] = mapped_column(String(200))
    quantity_kg: Mapped[float] = mapped_column(Float, default=0)
    purchase_price_per_kg: Mapped[float] = mapped_column(Float, default=0)
    purchase_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[PaddyStatus] = mapped_column(
        SAEnum(PaddyStatus, native_enum=False), default=PaddyStatus.RECEIVED
    )


class MillingRecord(TenantModel):
    __tablename__ = "rice_milling_records"

    lot_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("rice_paddy_lots.id"), nullable=False)
    mill_date: Mapped[date | None] = mapped_column(Date)
    paddy_qty_kg: Mapped[float] = mapped_column(Float, default=0)
    rice_yield_kg: Mapped[float] = mapped_column(Float, default=0)
    bran_qty_kg: Mapped[float] = mapped_column(Float, default=0)
    husk_qty_kg: Mapped[float] = mapped_column(Float, default=0)
    broken_pct: Mapped[float] = mapped_column(Float, default=0)
    moisture_pct: Mapped[float] = mapped_column(Float, default=0)
    miller_name: Mapped[str | None] = mapped_column(String(200))


class RiceStock(TenantModel):
    __tablename__ = "rice_stock"

    variety: Mapped[str] = mapped_column(String(100), nullable=False)
    grade: Mapped[RiceGrade] = mapped_column(
        SAEnum(RiceGrade, native_enum=False), default=RiceGrade.STANDARD
    )
    quantity_bags: Mapped[float] = mapped_column(Float, default=0)
    bag_weight_kg: Mapped[float] = mapped_column(Float, default=50)
    price_per_bag: Mapped[float] = mapped_column(Float, default=0)
    warehouse_location: Mapped[str | None] = mapped_column(String(200))


class RiceOrder(TenantModel):
    __tablename__ = "rice_orders"

    order_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    buyer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    buyer_phone: Mapped[str | None] = mapped_column(String(30))
    variety: Mapped[str | None] = mapped_column(String(100))
    grade: Mapped[RiceGrade | None] = mapped_column(SAEnum(RiceGrade, native_enum=False))
    bags_ordered: Mapped[float] = mapped_column(Float, default=0)
    bags_delivered: Mapped[float] = mapped_column(Float, default=0)
    price_per_bag: Mapped[float] = mapped_column(Float, default=0)
    total_amount: Mapped[float] = mapped_column(Float, default=0)
    status: Mapped[RiceOrderStatus] = mapped_column(
        SAEnum(RiceOrderStatus, native_enum=False), default=RiceOrderStatus.PENDING
    )
    order_date: Mapped[date | None] = mapped_column(Date)
    delivery_date: Mapped[date | None] = mapped_column(Date)
