from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Float, Integer, Boolean, Date, JSON
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid

from app.core.database import TenantModel


class SteelProduct(TenantModel):
    __tablename__ = "steel_products"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str | None] = mapped_column(String(50))  # bar/sheet/pipe/angle/channel/beam
    grade: Mapped[str | None] = mapped_column(String(50))     # SS-40/MS/GI
    size: Mapped[str | None] = mapped_column(String(100))
    unit: Mapped[str] = mapped_column(String(20), default="kg")  # kg/ton/piece/foot/meter
    weight_per_unit: Mapped[float | None] = mapped_column(Float)
    quantity: Mapped[float] = mapped_column(Float, default=0.0)
    min_stock: Mapped[float] = mapped_column(Float, default=0.0)
    cost_price: Mapped[float] = mapped_column(Float, default=0.0)
    sale_price: Mapped[float] = mapped_column(Float, default=0.0)
    supplier: Mapped[str | None] = mapped_column(String(255))
    location: Mapped[str | None] = mapped_column(String(100))


class SteelOrder(TenantModel):
    __tablename__ = "steel_orders"

    order_number: Mapped[str] = mapped_column(String(30), nullable=False)
    order_type: Mapped[str] = mapped_column(String(20), default="sale")  # purchase/sale
    party_name: Mapped[str] = mapped_column(String(255), nullable=False)
    party_phone: Mapped[str | None] = mapped_column(String(30))
    order_date: Mapped[date | None] = mapped_column(Date)
    delivery_date: Mapped[date | None] = mapped_column(Date)
    items: Mapped[list | None] = mapped_column(JSON, default=list)
    subtotal: Mapped[float] = mapped_column(Float, default=0.0)
    discount: Mapped[float] = mapped_column(Float, default=0.0)
    total_weight_kg: Mapped[float] = mapped_column(Float, default=0.0)
    total_amount: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending/confirmed/delivered/cancelled
    payment_status: Mapped[str] = mapped_column(String(20), default="unpaid")  # unpaid/partial/paid
    notes: Mapped[str | None] = mapped_column(Text)
