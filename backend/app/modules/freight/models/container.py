"""Container Management."""
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Enum as SAEnum, Numeric, DateTime, ForeignKey, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class ContainerType(str, enum.Enum):
    DRY_20    = "20GP"
    DRY_40    = "40GP"
    HC_40     = "40HC"
    HC_45     = "45HC"
    REEFER_20 = "20RF"
    REEFER_40 = "40RF"
    OPEN_TOP  = "OT"
    FLAT_RACK = "FR"
    TANK      = "TK"


class ContainerStatus(str, enum.Enum):
    EMPTY      = "empty"
    LOADED     = "loaded"
    IN_TRANSIT = "in_transit"
    AT_PORT    = "at_port"
    AT_CUSTOMS = "at_customs"
    DELIVERED  = "delivered"
    RETURNED   = "returned"


class Container(BaseModel):
    __tablename__ = "containers"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True)

    container_no: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    seal_no: Mapped[str | None] = mapped_column(String(30))
    container_type: Mapped[ContainerType] = mapped_column(SAEnum(ContainerType, native_enum=False), nullable=False)
    status: Mapped[ContainerStatus] = mapped_column(SAEnum(ContainerStatus, native_enum=False), default=ContainerStatus.EMPTY)

    # Linked shipment
    shipment_ref: Mapped[str | None] = mapped_column(String(50))
    job_no: Mapped[str | None] = mapped_column(String(50))
    bl_number: Mapped[str | None] = mapped_column(String(50))

    # Carrier / Line
    shipping_line: Mapped[str | None] = mapped_column(String(100))
    vessel: Mapped[str | None] = mapped_column(String(100))
    voyage: Mapped[str | None] = mapped_column(String(50))

    # Ports
    origin_port: Mapped[str | None] = mapped_column(String(100))
    destination_port: Mapped[str | None] = mapped_column(String(100))

    # Dates
    gate_in: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    loading_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    eta: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    discharge_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    gate_out: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    return_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # empty return

    # Cargo
    cargo_description: Mapped[str | None] = mapped_column(Text)
    gross_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))
    tare_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))
    net_weight_kg: Mapped[float | None] = mapped_column(Numeric(10, 3))
    packages: Mapped[int | None] = mapped_column(Integer)

    # Demurrage tracking
    free_days: Mapped[int | None] = mapped_column(Integer, default=7)
    demurrage_per_day: Mapped[float | None] = mapped_column(Numeric(10, 2))

    notes: Mapped[str | None] = mapped_column(Text)
