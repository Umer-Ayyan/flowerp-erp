from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Numeric, ForeignKey, Enum as SAEnum, JSON, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import TenantModel


class BOMStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    OBSOLETE = "obsolete"


class WorkOrderStatus(str, enum.Enum):
    DRAFT = "draft"
    CONFIRMED = "confirmed"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class QCStatus(str, enum.Enum):
    PENDING = "pending"
    PASSED = "passed"
    FAILED = "failed"
    PARTIAL = "partial"


class MachineStatus(str, enum.Enum):
    ACTIVE = "active"
    IDLE = "idle"
    MAINTENANCE = "maintenance"
    RETIRED = "retired"


# ── Machine / Workstation ─────────────────────────────────────────────────────
class Machine(TenantModel):
    __tablename__ = "machines"

    machine_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    machine_type: Mapped[str | None] = mapped_column(String(100))  # e.g. CNC, Press, Mixer
    location: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[MachineStatus] = mapped_column(
        SAEnum(MachineStatus, native_enum=False), default=MachineStatus.ACTIVE
    )
    capacity_per_hour: Mapped[float | None] = mapped_column(Float)
    capacity_unit: Mapped[str | None] = mapped_column(String(50))
    last_maintenance: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    next_maintenance: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    hourly_cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    notes: Mapped[str | None] = mapped_column(Text)

    work_orders: Mapped[list["WorkOrder"]] = relationship("WorkOrder", back_populates="machine")


# ── Bill of Materials ─────────────────────────────────────────────────────────
class BillOfMaterials(TenantModel):
    __tablename__ = "bill_of_materials"

    bom_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[float] = mapped_column(Numeric(14, 4), default=1.0)  # Output qty
    unit: Mapped[str] = mapped_column(String(50), default="pcs")
    status: Mapped[BOMStatus] = mapped_column(SAEnum(BOMStatus, native_enum=False), default=BOMStatus.DRAFT)
    version: Mapped[str] = mapped_column(String(20), default="1.0")
    notes: Mapped[str | None] = mapped_column(Text)

    items: Mapped[list["BOMItem"]] = relationship("BOMItem", back_populates="bom", cascade="all, delete-orphan")
    work_orders: Mapped[list["WorkOrder"]] = relationship("WorkOrder", back_populates="bom")

    def __repr__(self):
        return f"<BOM {self.bom_no}>"


class BOMItem(TenantModel):
    __tablename__ = "bom_items"

    bom_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("bill_of_materials.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="pcs")
    unit_cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    notes: Mapped[str | None] = mapped_column(Text)

    bom: Mapped["BillOfMaterials"] = relationship("BillOfMaterials", back_populates="items")


# ── Work Orders ───────────────────────────────────────────────────────────────
class WorkOrder(TenantModel):
    __tablename__ = "work_orders"

    wo_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    bom_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bill_of_materials.id"), nullable=True
    )
    machine_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("machines.id"), nullable=True)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    planned_qty: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    produced_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    rejected_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    unit: Mapped[str] = mapped_column(String(50), default="pcs")
    status: Mapped[WorkOrderStatus] = mapped_column(
        SAEnum(WorkOrderStatus, native_enum=False), default=WorkOrderStatus.DRAFT
    )
    planned_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    planned_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text)
    sales_order_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    total_material_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    machine_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    labour_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    overhead_cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)

    bom: Mapped["BillOfMaterials | None"] = relationship("BillOfMaterials", back_populates="work_orders")
    machine: Mapped["Machine | None"] = relationship("Machine", back_populates="work_orders")
    material_lines: Mapped[list["WorkOrderMaterial"]] = relationship(
        "WorkOrderMaterial", back_populates="work_order", cascade="all, delete-orphan"
    )
    qc_checks: Mapped[list["ManufacturingQualityCheck"]] = relationship(
        "ManufacturingQualityCheck", back_populates="work_order", cascade="all, delete-orphan"
    )

    def __repr__(self):
        return f"<WorkOrder {self.wo_no}>"


class WorkOrderMaterial(TenantModel):
    __tablename__ = "work_order_materials"

    work_order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("work_orders.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    required_qty: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    consumed_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    unit: Mapped[str] = mapped_column(String(50), default="pcs")
    unit_cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)

    work_order: Mapped["WorkOrder"] = relationship("WorkOrder", back_populates="material_lines")


# ── Quality Control ───────────────────────────────────────────────────────────
class ManufacturingQualityCheck(TenantModel):
    __tablename__ = "quality_checks"

    qc_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    work_order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("work_orders.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    checked_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    passed_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    failed_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    status: Mapped[QCStatus] = mapped_column(SAEnum(QCStatus, native_enum=False), default=QCStatus.PENDING)
    checked_by: Mapped[str | None] = mapped_column(String(255))
    notes: Mapped[str | None] = mapped_column(Text)
    parameters: Mapped[dict] = mapped_column(JSON, default=dict)  # Custom QC parameters

    work_order: Mapped["WorkOrder"] = relationship("WorkOrder", back_populates="qc_checks")
