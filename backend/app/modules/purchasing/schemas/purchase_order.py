from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
import uuid
from app.modules.purchasing.models.purchase_order import POStatus


class POItemCreate(BaseModel):
    product_id: uuid.UUID
    quantity_ordered: float
    unit_price: float
    discount_percent: float = 0
    tax_percent: float = 0
    notes: Optional[str] = None


class POCreate(BaseModel):
    vendor_id: uuid.UUID
    warehouse_id: uuid.UUID
    order_date: date
    expected_date: Optional[date] = None
    freight_charges: float = 0
    currency: str = "PKR"
    reference: Optional[str] = None
    notes: Optional[str] = None
    terms: Optional[str] = None
    items: List[POItemCreate]


class POUpdate(BaseModel):
    expected_date: Optional[date] = None
    freight_charges: Optional[float] = None
    reference: Optional[str] = None
    notes: Optional[str] = None
    terms: Optional[str] = None


class POItemResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: Optional[str] = None
    product_sku: Optional[str] = None
    quantity_ordered: float
    quantity_received: float
    unit_price: float
    discount_percent: float
    tax_percent: float
    tax_amount: float
    line_total: float
    notes: Optional[str]

    class Config:
        from_attributes = True


class POListResponse(BaseModel):
    id: uuid.UUID
    number: str
    vendor_id: uuid.UUID
    vendor_name: Optional[str] = None
    status: POStatus
    order_date: date
    expected_date: Optional[date]
    total_amount: float
    paid_amount: float
    created_at: datetime

    class Config:
        from_attributes = True


class POResponse(POListResponse):
    warehouse_id: uuid.UUID
    subtotal: float
    discount_amount: float
    tax_amount: float
    freight_charges: float
    currency: str
    reference: Optional[str]
    notes: Optional[str]
    terms: Optional[str]
    items: List[POItemResponse]
    updated_at: datetime

    class Config:
        from_attributes = True
