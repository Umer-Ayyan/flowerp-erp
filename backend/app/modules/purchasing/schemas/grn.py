from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
import uuid
from app.modules.purchasing.models.grn import GRNStatus


class GRNItemCreate(BaseModel):
    product_id: uuid.UUID
    po_item_id: Optional[uuid.UUID] = None
    quantity_ordered: float = 0
    quantity_received: float
    unit_price: float
    expiry_date: Optional[date] = None
    batch_number: Optional[str] = None
    location_id: Optional[uuid.UUID] = None
    notes: Optional[str] = None


class GRNCreate(BaseModel):
    purchase_order_id: Optional[uuid.UUID] = None
    vendor_id: uuid.UUID
    warehouse_id: uuid.UUID
    receipt_date: date
    vendor_invoice_number: Optional[str] = None
    vendor_invoice_date: Optional[date] = None
    notes: Optional[str] = None
    items: List[GRNItemCreate]


class GRNItemResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: Optional[str] = None
    quantity_ordered: float
    quantity_received: float
    quantity_accepted: float
    quantity_rejected: float
    unit_price: float
    expiry_date: Optional[date]
    batch_number: Optional[str]

    class Config:
        from_attributes = True


class GRNResponse(BaseModel):
    id: uuid.UUID
    number: str
    purchase_order_id: Optional[uuid.UUID]
    vendor_id: uuid.UUID
    vendor_name: Optional[str] = None
    warehouse_id: uuid.UUID
    status: GRNStatus
    receipt_date: date
    vendor_invoice_number: Optional[str]
    notes: Optional[str]
    items: List[GRNItemResponse]
    created_at: datetime

    class Config:
        from_attributes = True
