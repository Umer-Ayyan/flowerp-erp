from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Float, Date, Boolean, JSON, ForeignKey, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class ChemicalCategory(str, enum.Enum):
    PAINT = "paint"
    THINNER = "thinner"
    ADDITIVE = "additive"
    RAW_MATERIAL = "raw_material"


class BatchStatus(str, enum.Enum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    REJECTED = "rejected"


class ChemicalOrderStatus(str, enum.Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    DISPATCHED = "dispatched"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class ChemicalProduct(TenantModel):
    __tablename__ = "chemical_products"

    product_code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[ChemicalCategory] = mapped_column(
        SAEnum(ChemicalCategory, native_enum=False), default=ChemicalCategory.PAINT
    )
    unit: Mapped[str] = mapped_column(String(30), default="ltr")
    cost_price: Mapped[float] = mapped_column(Float, default=0)
    sale_price: Mapped[float] = mapped_column(Float, default=0)
    current_stock: Mapped[float] = mapped_column(Float, default=0)
    min_stock: Mapped[float] = mapped_column(Float, default=0)
    hazard_class: Mapped[str | None] = mapped_column(String(50))
    storage_temp: Mapped[str | None] = mapped_column(String(50))


class BatchProduction(TenantModel):
    __tablename__ = "chemical_batch_productions"

    batch_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("chemical_products.id"), nullable=False
    )
    production_date: Mapped[date | None] = mapped_column(Date)
    quantity_produced: Mapped[float] = mapped_column(Float, default=0)
    unit: Mapped[str] = mapped_column(String(30), default="ltr")
    raw_materials_cost: Mapped[float] = mapped_column(Float, default=0)
    labour_cost: Mapped[float] = mapped_column(Float, default=0)
    total_cost: Mapped[float] = mapped_column(Float, default=0)
    status: Mapped[BatchStatus] = mapped_column(SAEnum(BatchStatus, native_enum=False), default=BatchStatus.PLANNED)
    qc_passed: Mapped[bool | None] = mapped_column(Boolean)
    qc_notes: Mapped[str | None] = mapped_column(Text)


class ChemicalOrder(TenantModel):
    __tablename__ = "chemical_orders"

    order_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    customer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    order_date: Mapped[date | None] = mapped_column(Date)
    delivery_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[ChemicalOrderStatus] = mapped_column(
        SAEnum(ChemicalOrderStatus, native_enum=False), default=ChemicalOrderStatus.PENDING
    )
    total_amount: Mapped[float] = mapped_column(Float, default=0)
    items: Mapped[list] = mapped_column(JSON, default=list)


class RawMaterialStock(TenantModel):
    __tablename__ = "chemical_raw_materials"

    material_name: Mapped[str] = mapped_column(String(200), nullable=False)
    supplier: Mapped[str | None] = mapped_column(String(200))
    quantity: Mapped[float] = mapped_column(Float, default=0)
    unit: Mapped[str] = mapped_column(String(30), default="kg")
    cost_per_unit: Mapped[float] = mapped_column(Float, default=0)
    reorder_level: Mapped[float] = mapped_column(Float, default=0)
