"""
Fleet Management — Vehicles & Drivers
"""
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class VehicleType(str, enum.Enum):
    TRUCK       = "truck"
    TRAILER     = "trailer"
    CONTAINER   = "container"
    VAN         = "van"
    PICKUP      = "pickup"
    FLATBED     = "flatbed"


class VehicleStatus(str, enum.Enum):
    AVAILABLE   = "available"
    ON_TRIP     = "on_trip"
    MAINTENANCE = "maintenance"
    INACTIVE    = "inactive"


class Vehicle(BaseModel):
    __tablename__ = "fleet_vehicles"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True)

    registration_no: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    vehicle_type: Mapped[VehicleType] = mapped_column(SAEnum(VehicleType, native_enum=False), nullable=False)
    make: Mapped[str | None] = mapped_column(String(100))
    model: Mapped[str | None] = mapped_column(String(100))
    year: Mapped[int | None] = mapped_column(Integer)
    capacity_tons: Mapped[float | None] = mapped_column(Numeric(8, 2))
    status: Mapped[VehicleStatus] = mapped_column(SAEnum(VehicleStatus, native_enum=False), default=VehicleStatus.AVAILABLE)
    insurance_expiry: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    fitness_expiry: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)


class DriverStatus(str, enum.Enum):
    ACTIVE      = "active"
    ON_TRIP     = "on_trip"
    OFF_DUTY    = "off_duty"
    INACTIVE    = "inactive"


class Driver(BaseModel):
    __tablename__ = "fleet_drivers"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True)

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20))
    license_no: Mapped[str | None] = mapped_column(String(50))
    license_expiry: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[DriverStatus] = mapped_column(SAEnum(DriverStatus, native_enum=False), default=DriverStatus.ACTIVE)
    notes: Mapped[str | None] = mapped_column(Text)
