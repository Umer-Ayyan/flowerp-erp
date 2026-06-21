"""Order Picking models"""
import uuid
import enum
from datetime import datetime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, ForeignKey, Enum as SAEnum, DateTime, Numeric, Boolean
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import TenantModel


class PickListStatus(str, enum.Enum):
    PENDING   = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class PickItemStatus(str, enum.Enum):
    PENDING = "pending"
    PICKED  = "picked"
    PARTIAL = "partial"
    SKIPPED = "skipped"


class PickList(TenantModel):
    __tablename__ = "pick_lists"

    pick_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    sales_order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    sales_order_number: Mapped[str] = mapped_column(String(50), nullable=False)
    customer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    warehouse_name: Mapped[str | None] = mapped_column(String(200))
    assigned_to: Mapped[str | None] = mapped_column(String(200))   # picker name
    status: Mapped[PickListStatus] = mapped_column(
        SAEnum(PickListStatus, native_enum=False), default=PickListStatus.PENDING
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)

    items: Mapped[list["PickItem"]] = relationship(
        "PickItem", back_populates="pick_list", cascade="all, delete-orphan"
    )


class PickItem(TenantModel):
    __tablename__ = "pick_items"

    pick_list_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("pick_lists.id"), nullable=False, index=True
    )
    sales_order_item_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    product_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    product_name: Mapped[str] = mapped_column(String(300), nullable=False)
    sku: Mapped[str | None] = mapped_column(String(100))
    location: Mapped[str | None] = mapped_column(String(200))    # shelf/rack/bin
    quantity_ordered: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    quantity_picked: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    unit: Mapped[str] = mapped_column(String(30), default="pcs")
    status: Mapped[PickItemStatus] = mapped_column(
        SAEnum(PickItemStatus, native_enum=False), default=PickItemStatus.PENDING
    )
    picked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(String(500))

    pick_list: Mapped["PickList"] = relationship("PickList", back_populates="items")
