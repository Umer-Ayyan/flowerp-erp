from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class PriceType(str, enum.Enum):
    FIXED = "fixed"          # Fixed price
    DISCOUNT = "discount"    # % off list price
    FORMULA = "formula"      # cost + margin%


class PriceList(TenantModel):
    __tablename__ = "price_lists"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    currency: Mapped[str] = mapped_column(String(10), default="PKR")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    valid_from: Mapped[date | None] = mapped_column(Date)
    valid_to: Mapped[date | None] = mapped_column(Date)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)

    items: Mapped[list["PriceListItem"]] = relationship("PriceListItem", back_populates="pricelist")


class PriceListItem(TenantModel):
    __tablename__ = "price_list_items"

    pricelist_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("price_lists.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    variant_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("product_variants.id"))
    price_type: Mapped[PriceType] = mapped_column(SAEnum(PriceType, native_enum=False), default=PriceType.FIXED)
    price: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    min_quantity: Mapped[float] = mapped_column(Numeric(14, 4), default=1)
    max_quantity: Mapped[float | None] = mapped_column(Numeric(14, 4))

    pricelist: Mapped["PriceList"] = relationship("PriceList", back_populates="items")
    product: Mapped["Product"] = relationship("Product")
