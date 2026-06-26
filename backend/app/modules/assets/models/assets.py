from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Numeric, Integer, Boolean, ForeignKey, Enum as SAEnum, Date, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date
import uuid
import enum

from app.core.database import TenantModel


class DepreciationMethod(str, enum.Enum):
    STRAIGHT_LINE = "straight_line"
    REDUCING_BALANCE = "reducing_balance"
    NONE = "none"


class AssetStatus(str, enum.Enum):
    ACTIVE = "active"
    MAINTENANCE = "maintenance"
    DISPOSED = "disposed"
    IDLE = "idle"
    SOLD = "sold"


class MaintenanceType(str, enum.Enum):
    SCHEDULED = "scheduled"
    BREAKDOWN = "breakdown"
    PREVENTIVE = "preventive"
    INSPECTION = "inspection"


class MaintenanceStatus(str, enum.Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    DONE = "done"
    CANCELLED = "cancelled"


# ── Asset Category ──────────────────────────────────────────────────────────────
class AssetCategory(TenantModel):
    __tablename__ = "asset_categories"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    depreciation_method: Mapped[DepreciationMethod] = mapped_column(
        SAEnum(DepreciationMethod, native_enum=False), default=DepreciationMethod.STRAIGHT_LINE
    )
    useful_life_years: Mapped[int] = mapped_column(Integer, default=5)
    salvage_percent: Mapped[float] = mapped_column(Numeric(5, 2), default=10.0)   # % of purchase price
    depreciation_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=20.0) # annual % for reducing balance

    assets: Mapped[list["Asset"]] = relationship("Asset", back_populates="category")


# ── Fixed Asset ─────────────────────────────────────────────────────────────────
class Asset(TenantModel):
    __tablename__ = "assets"

    asset_code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    category_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("asset_categories.id"), nullable=True)
    status: Mapped[AssetStatus] = mapped_column(SAEnum(AssetStatus, native_enum=False), default=AssetStatus.ACTIVE)

    # Purchase info
    purchase_date: Mapped[date] = mapped_column(Date, nullable=False)
    purchase_price: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    supplier: Mapped[str | None] = mapped_column(String(200))
    invoice_no: Mapped[str | None] = mapped_column(String(100))

    # Current state
    current_value: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    accumulated_depreciation: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    last_depreciation_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # Location / assignment
    location: Mapped[str | None] = mapped_column(String(200))
    department: Mapped[str | None] = mapped_column(String(100))
    assigned_to_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    # Identification
    serial_number: Mapped[str | None] = mapped_column(String(100))
    model_number: Mapped[str | None] = mapped_column(String(100))
    brand: Mapped[str | None] = mapped_column(String(100))

    # Warranty
    warranty_expiry: Mapped[date | None] = mapped_column(Date, nullable=True)

    # Disposal
    disposal_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    disposal_value: Mapped[float | None] = mapped_column(Numeric(14, 2))
    disposal_reason: Mapped[str | None] = mapped_column(Text)

    notes: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(500))

    category: Mapped["AssetCategory | None"] = relationship("AssetCategory", back_populates="assets")
    depreciation_entries: Mapped[list["AssetDepreciation"]] = relationship("AssetDepreciation", back_populates="asset")
    maintenance_records: Mapped[list["AssetMaintenance"]] = relationship("AssetMaintenance", back_populates="asset")


# ── Depreciation Entry ──────────────────────────────────────────────────────────
class AssetDepreciation(TenantModel):
    __tablename__ = "asset_depreciations"

    asset_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("assets.id"), nullable=False)
    period_year: Mapped[int] = mapped_column(Integer, nullable=False)
    period_month: Mapped[int] = mapped_column(Integer, nullable=False)
    depreciation_amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    book_value_before: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    book_value_after: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    depreciation_date: Mapped[date] = mapped_column(Date, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)

    asset: Mapped["Asset"] = relationship("Asset", back_populates="depreciation_entries")


# ── Asset Maintenance ───────────────────────────────────────────────────────────
class AssetMaintenance(TenantModel):
    __tablename__ = "asset_maintenance"

    asset_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("assets.id"), nullable=False)
    maintenance_type: Mapped[MaintenanceType] = mapped_column(SAEnum(MaintenanceType, native_enum=False), default=MaintenanceType.SCHEDULED)
    status: Mapped[MaintenanceStatus] = mapped_column(SAEnum(MaintenanceStatus, native_enum=False), default=MaintenanceStatus.PENDING)

    description: Mapped[str] = mapped_column(Text, nullable=False)
    done_by: Mapped[str | None] = mapped_column(String(200))        # vendor/technician
    cost: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)

    scheduled_date: Mapped[date] = mapped_column(Date, nullable=False)
    completed_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    next_maintenance_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    findings: Mapped[str | None] = mapped_column(Text)
    parts_replaced: Mapped[str | None] = mapped_column(Text)

    asset: Mapped["Asset"] = relationship("Asset", back_populates="maintenance_records")
