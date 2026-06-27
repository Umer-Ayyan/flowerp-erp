"""Fleet Trips & Maintenance Models."""

from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class TripStatus(str, enum.Enum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class FleetTrip(BaseModel):
    __tablename__ = "fleet_trips"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )
    trip_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    vehicle_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fleet_vehicles.id"), nullable=True
    )
    driver_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fleet_drivers.id"), nullable=True
    )

    status: Mapped[TripStatus] = mapped_column(SAEnum(TripStatus, native_enum=False), default=TripStatus.PLANNED)

    origin: Mapped[str | None] = mapped_column(String(200))
    destination: Mapped[str | None] = mapped_column(String(200))
    departure_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    arrival_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    distance_km: Mapped[float | None] = mapped_column(Numeric(10, 2))
    fuel_used_liters: Mapped[float | None] = mapped_column(Numeric(10, 2))
    fuel_cost: Mapped[float | None] = mapped_column(Numeric(12, 2))

    cargo_description: Mapped[str | None] = mapped_column(Text)
    shipment_ref: Mapped[str | None] = mapped_column(String(50))
    notes: Mapped[str | None] = mapped_column(Text)


class MaintenanceStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class MaintenanceType(str, enum.Enum):
    ROUTINE = "routine"
    OIL_CHANGE = "oil_change"
    TIRE = "tire"
    BRAKE = "brake"
    ENGINE = "engine"
    ELECTRICAL = "electrical"
    BODY = "body"
    OTHER = "other"


class FleetMaintenance(BaseModel):
    __tablename__ = "fleet_maintenance"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )
    vehicle_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fleet_vehicles.id"), nullable=False, index=True
    )

    maintenance_type: Mapped[MaintenanceType] = mapped_column(
        SAEnum(MaintenanceType, native_enum=False), nullable=False
    )
    status: Mapped[MaintenanceStatus] = mapped_column(
        SAEnum(MaintenanceStatus, native_enum=False), default=MaintenanceStatus.SCHEDULED
    )

    description: Mapped[str | None] = mapped_column(Text)
    vendor: Mapped[str | None] = mapped_column(String(200))
    scheduled_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cost: Mapped[float | None] = mapped_column(Numeric(12, 2))
    odometer_km: Mapped[int | None] = mapped_column(Integer)
    notes: Mapped[str | None] = mapped_column(Text)
