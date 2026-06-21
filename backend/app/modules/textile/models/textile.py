from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Float, Integer, Boolean, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid

from app.core.database import TenantModel


class YarnLot(TenantModel):
    __tablename__ = "textile_yarn_lots"

    lot_number: Mapped[str] = mapped_column(String(50), nullable=False)
    yarn_type: Mapped[str] = mapped_column(String(50), nullable=False)  # cotton, polyester, blended
    count: Mapped[str] = mapped_column(String(20), nullable=False)  # 20s, 30s, 40s
    supplier_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    quantity_kg: Mapped[float] = mapped_column(Float, default=0)
    remaining_kg: Mapped[float] = mapped_column(Float, default=0)
    rate_per_kg: Mapped[float] = mapped_column(Float, default=0)
    color: Mapped[str | None] = mapped_column(String(100))
    received_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="available")  # available, in_use, consumed


class TextileMachine(TenantModel):
    __tablename__ = "textile_machines"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    machine_type: Mapped[str] = mapped_column(String(50), nullable=False)  # loom, knitting, dyeing, finishing
    capacity: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default="idle")  # running, idle, maintenance
    last_maintenance: Mapped[date | None] = mapped_column(Date)


class FabricOrder(TenantModel):
    __tablename__ = "textile_fabric_orders"

    order_number: Mapped[str] = mapped_column(String(50), nullable=False)
    fabric_type: Mapped[str] = mapped_column(String(50), nullable=False)  # woven, knitted, denim
    design_reference: Mapped[str | None] = mapped_column(String(200))
    width_inches: Mapped[float] = mapped_column(Float, default=0)
    target_meters: Mapped[float] = mapped_column(Float, default=0)
    produced_meters: Mapped[float] = mapped_column(Float, default=0)
    yarn_lot_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    yarn_consumed_kg: Mapped[float] = mapped_column(Float, default=0)
    machine_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="planned")  # planned, in_progress, completed, cancelled
    notes: Mapped[str | None] = mapped_column(Text)


class DyeingRecord(TenantModel):
    __tablename__ = "textile_dyeing_records"

    fabric_order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    batch_number: Mapped[str] = mapped_column(String(50), nullable=False)
    color_name: Mapped[str] = mapped_column(String(100), nullable=False)
    color_code: Mapped[str | None] = mapped_column(String(20))  # hex or pantone
    dye_recipe: Mapped[str | None] = mapped_column(Text)
    fabric_meters: Mapped[float] = mapped_column(Float, default=0)
    machine_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    process_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending, in_process, completed, rejected
    quality_grade: Mapped[str | None] = mapped_column(String(5))  # A, B, C
    rejection_meters: Mapped[float] = mapped_column(Float, default=0)
    notes: Mapped[str | None] = mapped_column(Text)


class FinishingRecord(TenantModel):
    __tablename__ = "textile_finishing_records"

    fabric_order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    process_type: Mapped[str] = mapped_column(String(50), nullable=False)  # bleaching, softening, calendering, sanforizing
    input_meters: Mapped[float] = mapped_column(Float, default=0)
    output_meters: Mapped[float] = mapped_column(Float, default=0)
    shrinkage_percent: Mapped[float] = mapped_column(Float, default=0)
    process_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending, completed
    notes: Mapped[str | None] = mapped_column(Text)


class FabricStock(TenantModel):
    __tablename__ = "textile_fabric_stock"

    fabric_order_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    fabric_type: Mapped[str] = mapped_column(String(50), nullable=False)
    color: Mapped[str | None] = mapped_column(String(100))
    width_inches: Mapped[float] = mapped_column(Float, default=0)
    available_meters: Mapped[float] = mapped_column(Float, default=0)
    reserved_meters: Mapped[float] = mapped_column(Float, default=0)
    rate_per_meter: Mapped[float] = mapped_column(Float, default=0)
    location: Mapped[str | None] = mapped_column(String(200))
