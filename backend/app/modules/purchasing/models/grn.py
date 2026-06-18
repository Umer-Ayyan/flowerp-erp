from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class GRNStatus(str, enum.Enum):
    DRAFT = "draft"
    CONFIRMED = "confirmed"
    QUALITY_CHECK = "quality_check"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class GoodsReceipt(TenantModel):
    __tablename__ = "goods_receipts"

    number: Mapped[str] = mapped_column(String(50), nullable=False, unique=True, index=True)
    purchase_order_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("purchase_orders.id"))
    vendor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("vendors.id"), nullable=False)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouses.id"), nullable=False)
    status: Mapped[GRNStatus] = mapped_column(SAEnum(GRNStatus, native_enum=False), default=GRNStatus.DRAFT)
    receipt_date: Mapped[date] = mapped_column(Date, nullable=False)
    vendor_invoice_number: Mapped[str | None] = mapped_column(String(100))
    vendor_invoice_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    items: Mapped[list["GoodsReceiptItem"]] = relationship("GoodsReceiptItem", back_populates="receipt")
    purchase_order: Mapped["PurchaseOrder"] = relationship("PurchaseOrder", back_populates="receipts")
    vendor: Mapped["Vendor"] = relationship("Vendor")

    def __repr__(self):
        return f"<GoodsReceipt {self.number}>"


class GoodsReceiptItem(TenantModel):
    __tablename__ = "goods_receipt_items"

    receipt_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("goods_receipts.id"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    po_item_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("purchase_order_items.id"))
    quantity_ordered: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    quantity_received: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    quantity_accepted: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    quantity_rejected: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    unit_price: Mapped[float] = mapped_column(Numeric(14, 4), nullable=False)
    expiry_date: Mapped[date | None] = mapped_column(Date)
    batch_number: Mapped[str | None] = mapped_column(String(100))
    location_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("warehouse_locations.id"))
    notes: Mapped[str | None] = mapped_column(Text)

    receipt: Mapped["GoodsReceipt"] = relationship("GoodsReceipt", back_populates="items")
    product: Mapped["Product"] = relationship("Product")
