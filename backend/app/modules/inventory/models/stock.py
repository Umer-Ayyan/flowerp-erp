from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum

from app.core.database import TenantModel


class MovementType(str, enum.Enum):
    IN = "in"                          # Stock received
    OUT = "out"                        # Stock issued/sold
    ADJUSTMENT_IN = "adjustment_in"    # Manual increase
    ADJUSTMENT_OUT = "adjustment_out"  # Manual decrease
    TRANSFER_IN = "transfer_in"        # Received from another warehouse
    TRANSFER_OUT = "transfer_out"      # Sent to another warehouse
    RETURN_IN = "return_in"            # Customer return
    RETURN_OUT = "return_out"          # Returned to vendor
    OPENING = "opening"                # Opening balance


class AdjustmentReason(str, enum.Enum):
    DAMAGED = "damaged"
    EXPIRED = "expired"
    THEFT = "theft"
    COUNTING_ERROR = "counting_error"
    PRODUCTION = "production"
    SAMPLE = "sample"
    OTHER = "other"


class TransferStatus(str, enum.Enum):
    DRAFT = "draft"
    CONFIRMED = "confirmed"
    IN_TRANSIT = "in_transit"
    RECEIVED = "received"
    CANCELLED = "cancelled"


class StockLevel(TenantModel):
    """Current stock quantity per product per warehouse."""
    __tablename__ = "stock_levels"
    __table_args__ = (
        CheckConstraint("quantity_on_hand >= 0 OR TRUE", name="check_stock_nonnegative"),
    )

    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False, index=True)
    location_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouse_locations.id"))
    quantity_on_hand: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    quantity_reserved: Mapped[float] = mapped_column(Numeric(14, 4), default=0)  # Allocated to orders
    quantity_incoming: Mapped[float] = mapped_column(Numeric(14, 4), default=0)  # Expected from POs
    average_cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0)  # Weighted average

    product: Mapped["Product"] = relationship("Product", back_populates="stock_levels")
    warehouse: Mapped["Warehouse"] = relationship("Warehouse", back_populates="stock_levels")

    @property
    def quantity_available(self) -> float:
        return float(self.quantity_on_hand) - float(self.quantity_reserved)


class StockMovement(TenantModel):
    """Immutable audit log of every stock change."""
    __tablename__ = "stock_movements"

    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False, index=True)
    location_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouse_locations.id"))
    movement_type: Mapped[MovementType] = mapped_column(SAEnum(MovementType, native_enum=False), nullable=False)
    quantity: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    quantity_before: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    quantity_after: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    unit_cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    reference_type: Mapped[str | None] = mapped_column(String(50))  # purchase_order, sales_order, etc.
    reference_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    reference_number: Mapped[str | None] = mapped_column(String(100))
    notes: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))


class StockAdjustment(TenantModel):
    __tablename__ = "stock_adjustments"

    number: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    reason: Mapped[AdjustmentReason] = mapped_column(SAEnum(AdjustmentReason, native_enum=False), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)
    approved_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    items: Mapped[list["StockAdjustmentItem"]] = relationship("StockAdjustmentItem", back_populates="adjustment")
    warehouse: Mapped["Warehouse"] = relationship("Warehouse")


class StockAdjustmentItem(TenantModel):
    __tablename__ = "stock_adjustment_items"

    adjustment_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("stock_adjustments.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    quantity_system: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    quantity_actual: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    difference: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    unit_cost: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    notes: Mapped[str | None] = mapped_column(Text)

    adjustment: Mapped["StockAdjustment"] = relationship("StockAdjustment", back_populates="items")
    product: Mapped["Product"] = relationship("Product")


class StockTransfer(TenantModel):
    __tablename__ = "stock_transfers"

    number: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    from_warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    to_warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    status: Mapped[TransferStatus] = mapped_column(SAEnum(TransferStatus, native_enum=False), default=TransferStatus.DRAFT)
    notes: Mapped[str | None] = mapped_column(Text)
    expected_date: Mapped[str | None] = mapped_column(String(30))
    dispatched_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    received_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    items: Mapped[list["StockTransferItem"]] = relationship("StockTransferItem", back_populates="transfer")
    from_warehouse: Mapped["Warehouse"] = relationship("Warehouse", foreign_keys=[from_warehouse_id])
    to_warehouse: Mapped["Warehouse"] = relationship("Warehouse", foreign_keys=[to_warehouse_id])


class StockTransferItem(TenantModel):
    __tablename__ = "stock_transfer_items"

    transfer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("stock_transfers.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    quantity_requested: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    quantity_dispatched: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    quantity_received: Mapped[float] = mapped_column(Numeric(14, 4), default=0)

    transfer: Mapped["StockTransfer"] = relationship("StockTransfer", back_populates="items")
    product: Mapped["Product"] = relationship("Product")
