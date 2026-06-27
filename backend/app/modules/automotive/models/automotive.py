from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Integer, Boolean, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid

from app.core.database import TenantModel


class AutomotiveVehicle(TenantModel):
    __tablename__ = "automotive_vehicles"

    reg_number: Mapped[str] = mapped_column(String(30), nullable=False)
    make: Mapped[str] = mapped_column(String(100), nullable=False)
    model: Mapped[str] = mapped_column(String(100), nullable=False)
    year: Mapped[int | None] = mapped_column(Integer)
    color: Mapped[str | None] = mapped_column(String(50))
    engine_no: Mapped[str | None] = mapped_column(String(100))
    chassis_no: Mapped[str | None] = mapped_column(String(100))
    customer_name: Mapped[str | None] = mapped_column(String(255))
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    notes: Mapped[str | None] = mapped_column(Text)

    job_cards: Mapped[list["AutomotiveJobCard"]] = relationship("AutomotiveJobCard", back_populates="vehicle")


class AutomotiveJobCard(TenantModel):
    __tablename__ = "automotive_job_cards"

    job_number: Mapped[str] = mapped_column(String(30), nullable=False)
    vehicle_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("automotive_vehicles.id"))
    customer_name: Mapped[str | None] = mapped_column(String(255))
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    date_in: Mapped[date | None] = mapped_column(Date)
    date_out: Mapped[date | None] = mapped_column(Date)
    odometer_in: Mapped[int | None] = mapped_column(Integer)
    odometer_out: Mapped[int | None] = mapped_column(Integer)
    complaint: Mapped[str | None] = mapped_column(Text)
    diagnosis: Mapped[str | None] = mapped_column(Text)
    technician_name: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(30), default="received")
    estimated_cost: Mapped[float] = mapped_column(Float, default=0.0)
    total_parts_cost: Mapped[float] = mapped_column(Float, default=0.0)
    total_labour_cost: Mapped[float] = mapped_column(Float, default=0.0)
    discount: Mapped[float] = mapped_column(Float, default=0.0)
    total_amount: Mapped[float] = mapped_column(Float, default=0.0)
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text)

    vehicle: Mapped["AutomotiveVehicle | None"] = relationship("AutomotiveVehicle", back_populates="job_cards")
    items: Mapped[list["AutomotiveJobCardItem"]] = relationship(
        "AutomotiveJobCardItem", back_populates="job_card", cascade="all, delete-orphan"
    )


class AutomotiveJobCardItem(TenantModel):
    __tablename__ = "automotive_job_card_items"

    job_card_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("automotive_job_cards.id"), nullable=False
    )
    item_type: Mapped[str] = mapped_column(String(20), default="part")  # part / labour
    description: Mapped[str | None] = mapped_column(String(500))
    part_number: Mapped[str | None] = mapped_column(String(100))
    quantity: Mapped[float] = mapped_column(Float, default=1.0)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0)
    total_price: Mapped[float] = mapped_column(Float, default=0.0)

    job_card: Mapped["AutomotiveJobCard"] = relationship("AutomotiveJobCard", back_populates="items")


class SparePart(TenantModel):
    __tablename__ = "automotive_spare_parts"

    part_number: Mapped[str] = mapped_column(String(100), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str | None] = mapped_column(String(100))
    compatible_models: Mapped[str | None] = mapped_column(Text)
    quantity: Mapped[int] = mapped_column(Integer, default=0)
    min_stock: Mapped[int] = mapped_column(Integer, default=2)
    cost_price: Mapped[float] = mapped_column(Float, default=0.0)
    sale_price: Mapped[float] = mapped_column(Float, default=0.0)
    supplier: Mapped[str | None] = mapped_column(String(255))
    location: Mapped[str | None] = mapped_column(String(100))
