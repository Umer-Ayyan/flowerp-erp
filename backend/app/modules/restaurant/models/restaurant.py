from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Integer, Boolean, ForeignKey, Enum as SAEnum, JSON, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import TenantModel


class TableStatus(str, enum.Enum):
    AVAILABLE = "available"
    OCCUPIED = "occupied"
    RESERVED = "reserved"
    CLEANING = "cleaning"


class OrderType(str, enum.Enum):
    DINE_IN = "dine_in"
    TAKEAWAY = "takeaway"
    DELIVERY = "delivery"


class OrderStatus(str, enum.Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    PREPARING = "preparing"
    READY = "ready"
    SERVED = "served"
    CANCELLED = "cancelled"
    PAID = "paid"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    CARD = "card"
    ONLINE = "online"
    SPLIT = "split"


class ItemStatus(str, enum.Enum):
    PENDING = "pending"
    PREPARING = "preparing"
    READY = "ready"
    SERVED = "served"
    CANCELLED = "cancelled"


# ── Menu ──────────────────────────────────────────────────────────────────────
class MenuCategory(TenantModel):
    __tablename__ = "menu_categories"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    color: Mapped[str | None] = mapped_column(String(20))  # hex color for UI

    items: Mapped[list["MenuItem"]] = relationship("MenuItem", back_populates="category", cascade="all, delete-orphan")


class MenuItem(TenantModel):
    __tablename__ = "menu_items"

    category_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("menu_categories.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    price: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0.0)
    tax_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=0.0)  # percentage
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    is_vegetarian: Mapped[bool] = mapped_column(Boolean, default=False)
    preparation_time: Mapped[int | None] = mapped_column(Integer)  # minutes
    image_url: Mapped[str | None] = mapped_column(String(500))
    variants: Mapped[dict] = mapped_column(JSON, default=list)  # [{name, price_delta}]
    allergens: Mapped[str | None] = mapped_column(String(255))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    category: Mapped["MenuCategory"] = relationship("MenuCategory", back_populates="items")


# ── Tables ────────────────────────────────────────────────────────────────────
class RestaurantTable(TenantModel):
    __tablename__ = "restaurant_tables"

    table_no: Mapped[str] = mapped_column(String(100), nullable=False)
    floor: Mapped[str | None] = mapped_column(String(50))  # Ground Floor, 1st Floor, Outdoor
    zone: Mapped[str | None] = mapped_column(String(50))  # Indoor, Outdoor, VIP
    capacity: Mapped[int] = mapped_column(Integer, default=4)
    status: Mapped[TableStatus] = mapped_column(SAEnum(TableStatus, native_enum=False), default=TableStatus.AVAILABLE)
    current_order_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text)

    orders: Mapped[list["RestaurantOrder"]] = relationship(
        "RestaurantOrder", back_populates="table", foreign_keys="RestaurantOrder.table_id"
    )


# ── Orders ────────────────────────────────────────────────────────────────────
class RestaurantOrder(TenantModel):
    __tablename__ = "restaurant_orders"

    order_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    table_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("restaurant_tables.id"), nullable=True
    )
    order_type: Mapped[OrderType] = mapped_column(SAEnum(OrderType, native_enum=False), default=OrderType.DINE_IN)
    status: Mapped[OrderStatus] = mapped_column(SAEnum(OrderStatus, native_enum=False), default=OrderStatus.PENDING)
    customer_name: Mapped[str | None] = mapped_column(String(255))
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    delivery_address: Mapped[str | None] = mapped_column(Text)
    waiter: Mapped[str | None] = mapped_column(String(100))
    guests: Mapped[int] = mapped_column(Integer, default=1)
    notes: Mapped[str | None] = mapped_column(Text)

    # Financials
    subtotal: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    discount_pct: Mapped[float] = mapped_column(Numeric(5, 2), default=0.0)
    discount_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    tax_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    total: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    paid_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    payment_method: Mapped[PaymentMethod | None] = mapped_column(
        SAEnum(PaymentMethod, native_enum=False), nullable=True
    )
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    table: Mapped["RestaurantTable | None"] = relationship(
        "RestaurantTable", back_populates="orders", foreign_keys=[table_id]
    )
    items: Mapped[list["OrderItem"]] = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(TenantModel):
    __tablename__ = "order_items"

    order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("restaurant_orders.id"), nullable=False)
    menu_item_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("menu_items.id"), nullable=True
    )
    item_name: Mapped[str] = mapped_column(String(255), nullable=False)
    variant: Mapped[str | None] = mapped_column(String(100))
    qty: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    unit_price: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    discount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    tax_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=0.0)
    line_total: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    notes: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[ItemStatus] = mapped_column(SAEnum(ItemStatus, native_enum=False), default=ItemStatus.PENDING)
    kot_sent: Mapped[bool] = mapped_column(Boolean, default=False)

    order: Mapped["RestaurantOrder"] = relationship("RestaurantOrder", back_populates="items")
