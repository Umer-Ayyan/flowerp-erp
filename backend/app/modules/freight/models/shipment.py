"""
Shipment model — core of Freight Forwarding module.
Covers air, sea, and land freight bookings.
"""
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid
import enum

from app.core.database import BaseModel


class ShipmentMode(str, enum.Enum):
    AIR   = "air"
    SEA   = "sea"
    LAND  = "land"
    RAIL  = "rail"


class ShipmentStatus(str, enum.Enum):
    DRAFT       = "draft"
    BOOKED      = "booked"
    IN_TRANSIT  = "in_transit"
    AT_CUSTOMS  = "at_customs"
    DELIVERED   = "delivered"
    CANCELLED   = "cancelled"


class FreightType(str, enum.Enum):
    FCL   = "fcl"    # Full Container Load
    LCL   = "lcl"    # Less than Container Load
    BULK  = "bulk"
    BREAK = "break_bulk"
    AIR_CARGO = "air_cargo"


class Shipment(BaseModel):
    __tablename__ = "shipments"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True)

    # Reference numbers
    reference_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    bl_number: Mapped[str | None] = mapped_column(String(50))        # Bill of Lading
    awb_number: Mapped[str | None] = mapped_column(String(50))       # Air Waybill
    booking_ref: Mapped[str | None] = mapped_column(String(50))

    # Mode & Type
    mode: Mapped[ShipmentMode] = mapped_column(SAEnum(ShipmentMode, native_enum=False), nullable=False)
    freight_type: Mapped[FreightType | None] = mapped_column(SAEnum(FreightType, native_enum=False))
    status: Mapped[ShipmentStatus] = mapped_column(SAEnum(ShipmentStatus, native_enum=False), default=ShipmentStatus.DRAFT)

    # Parties
    shipper_name: Mapped[str | None] = mapped_column(String(200))
    shipper_address: Mapped[str | None] = mapped_column(Text)
    consignee_name: Mapped[str | None] = mapped_column(String(200))
    consignee_address: Mapped[str | None] = mapped_column(Text)
    notify_party: Mapped[str | None] = mapped_column(String(200))

    # Origin & Destination
    origin_port: Mapped[str | None] = mapped_column(String(100))
    origin_country: Mapped[str | None] = mapped_column(String(100))
    destination_port: Mapped[str | None] = mapped_column(String(100))
    destination_country: Mapped[str | None] = mapped_column(String(100))
    carrier: Mapped[str | None] = mapped_column(String(100))
    vessel_flight: Mapped[str | None] = mapped_column(String(100))  # vessel name or flight number

    # Dates
    etd: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # Estimated Time of Departure
    eta: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # Estimated Time of Arrival
    atd: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # Actual Time of Departure
    ata: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # Actual Time of Arrival

    # Cargo
    description: Mapped[str | None] = mapped_column(Text)
    packages: Mapped[int | None] = mapped_column(Integer)
    gross_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))
    volume_cbm: Mapped[float | None] = mapped_column(Numeric(10, 3))
    chargeable_weight: Mapped[float | None] = mapped_column(Numeric(10, 3))

    # Financials
    freight_charges: Mapped[float | None] = mapped_column(Numeric(14, 2))
    local_charges: Mapped[float | None] = mapped_column(Numeric(14, 2))
    customs_duty: Mapped[float | None] = mapped_column(Numeric(14, 2))
    total_charges: Mapped[float | None] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")

    # Notes
    internal_notes: Mapped[str | None] = mapped_column(Text)

    def __repr__(self):
        return f"<Shipment {self.reference_no}>"
