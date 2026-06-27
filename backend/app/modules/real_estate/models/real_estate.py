from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Integer, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid

from app.core.database import TenantModel


class Property(TenantModel):
    __tablename__ = "re_properties"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    property_type: Mapped[str] = mapped_column(
        String(50), default="residential"
    )  # residential/commercial/plot/apartment
    location: Mapped[str | None] = mapped_column(String(500))
    city: Mapped[str | None] = mapped_column(String(100))
    total_units: Mapped[int] = mapped_column(Integer, default=0)
    description: Mapped[str | None] = mapped_column(Text)
    amenities: Mapped[str | None] = mapped_column(Text)

    units: Mapped[list["Unit"]] = relationship("Unit", back_populates="property")


class Unit(TenantModel):
    __tablename__ = "re_units"

    property_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("re_properties.id"), nullable=False)
    unit_number: Mapped[str] = mapped_column(String(50), nullable=False)
    unit_type: Mapped[str] = mapped_column(String(50), default="apartment")  # apartment/plot/shop/office
    size_sqft: Mapped[float | None] = mapped_column(Float)
    size_marla: Mapped[float | None] = mapped_column(Float)
    floor: Mapped[int | None] = mapped_column(Integer)
    total_price: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="available")  # available/booked/sold/rented

    property: Mapped["Property"] = relationship("Property", back_populates="units")
    bookings: Mapped[list["Booking"]] = relationship("Booking", back_populates="unit")


class Booking(TenantModel):
    __tablename__ = "re_bookings"

    unit_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("re_units.id"), nullable=False)
    property_name: Mapped[str | None] = mapped_column(String(255))
    unit_number: Mapped[str | None] = mapped_column(String(50))
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    customer_cnic: Mapped[str | None] = mapped_column(String(30))
    booking_date: Mapped[date | None] = mapped_column(Date)
    total_price: Mapped[float] = mapped_column(Float, default=0.0)
    down_payment: Mapped[float] = mapped_column(Float, default=0.0)
    down_payment_date: Mapped[date | None] = mapped_column(Date)
    installment_plan: Mapped[int] = mapped_column(Integer, default=0)  # months
    monthly_installment: Mapped[float] = mapped_column(Float, default=0.0)
    paid_amount: Mapped[float] = mapped_column(Float, default=0.0)
    remaining_amount: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="booked")  # booked/active/completed/cancelled
    notes: Mapped[str | None] = mapped_column(Text)

    unit: Mapped["Unit"] = relationship("Unit", back_populates="bookings")
    installments: Mapped[list["Installment"]] = relationship(
        "Installment", back_populates="booking", cascade="all, delete-orphan"
    )


class Installment(TenantModel):
    __tablename__ = "re_installments"

    booking_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("re_bookings.id"), nullable=False)
    installment_number: Mapped[int] = mapped_column(Integer, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    amount: Mapped[float] = mapped_column(Float, default=0.0)
    paid_date: Mapped[date | None] = mapped_column(Date)
    paid_amount: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending/paid/overdue
    notes: Mapped[str | None] = mapped_column(Text)

    booking: Mapped["Booking"] = relationship("Booking", back_populates="installments")
