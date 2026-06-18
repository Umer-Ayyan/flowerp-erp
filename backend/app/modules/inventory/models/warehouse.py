from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Boolean, Text, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum

from app.core.database import TenantModel


class WarehouseType(str, enum.Enum):
    MAIN = "main"
    BRANCH = "branch"
    TRANSIT = "transit"
    VIRTUAL = "virtual"


class Warehouse(TenantModel):
    __tablename__ = "warehouses"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    type: Mapped[WarehouseType] = mapped_column(SAEnum(WarehouseType, native_enum=False), default=WarehouseType.MAIN)
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    manager_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    allows_negative_stock: Mapped[bool] = mapped_column(Boolean, default=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    phone: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(255))

    zones: Mapped[list["WarehouseZone"]] = relationship("WarehouseZone", back_populates="warehouse")
    stock_levels: Mapped[list["StockLevel"]] = relationship("StockLevel", back_populates="warehouse")

    def __repr__(self):
        return f"<Warehouse {self.code}: {self.name}>"


class WarehouseZone(TenantModel):
    __tablename__ = "warehouse_zones"

    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    warehouse: Mapped["Warehouse"] = relationship("Warehouse", back_populates="zones")
    locations: Mapped[list["WarehouseLocation"]] = relationship("WarehouseLocation", back_populates="zone")


class WarehouseLocation(TenantModel):
    __tablename__ = "warehouse_locations"

    zone_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouse_zones.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g., A-01-02 (Row-Rack-Shelf)
    barcode: Mapped[str | None] = mapped_column(String(100), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    max_weight: Mapped[float | None] = mapped_column(nullable=True)

    zone: Mapped["WarehouseZone"] = relationship("WarehouseZone", back_populates="locations")
