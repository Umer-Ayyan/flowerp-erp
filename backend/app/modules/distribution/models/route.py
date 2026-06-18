from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date, Boolean, Integer, JSON
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class RouteStatus(str, enum.Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"


class DeliveryStatus(str, enum.Enum):
    PLANNED = "planned"
    LOADING = "loading"
    LOADED = "loaded"
    IN_TRANSIT = "in_transit"
    DELIVERED = "delivered"
    PARTIALLY_DELIVERED = "partially_delivered"
    RETURNED = "returned"
    FAILED = "failed"


class Route(TenantModel):
    __tablename__ = "routes"

    number: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[RouteStatus] = mapped_column(SAEnum(RouteStatus, native_enum=False), default=RouteStatus.ACTIVE)
    area: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    default_salesman_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    default_driver_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    vehicle: Mapped[str | None] = mapped_column(String(100))
    frequency: Mapped[str | None] = mapped_column(String(50))  # daily, weekly, custom

    stops: Mapped[list["RouteStop"]] = relationship("RouteStop", back_populates="route", order_by="RouteStop.sequence")
    deliveries: Mapped[list["DeliveryOrder"]] = relationship("DeliveryOrder", back_populates="route")

    def __repr__(self):
        return f"<Route {self.number}: {self.name}>"


class RouteStop(TenantModel):
    __tablename__ = "route_stops"

    route_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("routes.id"), nullable=False)
    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False)
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_time: Mapped[str | None] = mapped_column(String(10))  # "09:00"
    notes: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[float | None] = mapped_column()
    longitude: Mapped[float | None] = mapped_column()

    route: Mapped["Route"] = relationship("Route", back_populates="stops")
    customer: Mapped["Customer"] = relationship("Customer")


class DeliveryOrder(TenantModel):
    __tablename__ = "delivery_orders"

    number: Mapped[str] = mapped_column(String(50), nullable=False, unique=True, index=True)
    route_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("routes.id"))
    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    status: Mapped[DeliveryStatus] = mapped_column(SAEnum(DeliveryStatus, native_enum=False), default=DeliveryStatus.PLANNED)
    delivery_date: Mapped[date] = mapped_column(Date, nullable=False)
    driver_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    vehicle: Mapped[str | None] = mapped_column(String(100))
    notes: Mapped[str | None] = mapped_column(Text)
    gps_track: Mapped[list] = mapped_column(JSON, default=list)  # [{lat, lng, time}]
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    items: Mapped[list["DeliveryOrderItem"]] = relationship("DeliveryOrderItem", back_populates="delivery")
    route: Mapped["Route"] = relationship("Route", back_populates="deliveries")


class DeliveryOrderItem(TenantModel):
    __tablename__ = "delivery_order_items"

    delivery_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("delivery_orders.id"), nullable=False)
    sales_order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("sales_orders.id"), nullable=False)
    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False)
    status: Mapped[DeliveryStatus] = mapped_column(SAEnum(DeliveryStatus, native_enum=False), default=DeliveryStatus.PLANNED)
    delivery_notes: Mapped[str | None] = mapped_column(Text)
    signature_url: Mapped[str | None] = mapped_column(String(500))
    proof_photo_url: Mapped[str | None] = mapped_column(String(500))
    latitude: Mapped[float | None] = mapped_column()
    longitude: Mapped[float | None] = mapped_column()
    delivered_at: Mapped[str | None] = mapped_column(String(50))
    sequence: Mapped[int] = mapped_column(Integer, default=0)

    delivery: Mapped["DeliveryOrder"] = relationship("DeliveryOrder", back_populates="items")
    customer: Mapped["Customer"] = relationship("Customer")


from app.modules.sales.models.customer import Customer
from app.modules.sales.models.order import SalesOrder
