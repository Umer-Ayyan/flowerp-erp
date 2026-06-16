from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
import uuid
from app.modules.sales.models.invoice import InvoiceStatus


class InvoiceItemCreate(BaseModel):
    product_id: uuid.UUID
    description: str
    quantity: float
    unit_price: float
    discount_percent: float = 0
    tax_percent: float = 0


class InvoiceCreate(BaseModel):
    order_id: Optional[uuid.UUID] = None
    customer_id: uuid.UUID
    invoice_date: date
    due_date: date
    freight_charges: float = 0
    currency: str = "PKR"
    notes: Optional[str] = None
    terms: Optional[str] = None
    items: List[InvoiceItemCreate]


class InvoiceItemResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    description: str
    quantity: float
    unit_price: float
    discount_percent: float
    discount_amount: float
    tax_percent: float
    tax_amount: float
    line_total: float

    class Config:
        from_attributes = True


class InvoiceListResponse(BaseModel):
    id: uuid.UUID
    number: str
    customer_id: uuid.UUID
    customer_name: Optional[str] = None
    status: InvoiceStatus
    invoice_date: date
    due_date: date
    total_amount: float
    paid_amount: float
    balance_due: float
    created_at: datetime

    class Config:
        from_attributes = True


class InvoiceResponse(InvoiceListResponse):
    order_id: Optional[uuid.UUID]
    subtotal: float
    discount_amount: float
    tax_amount: float
    freight_charges: float
    currency: str
    notes: Optional[str]
    terms: Optional[str]
    items: List[InvoiceItemResponse]
    updated_at: datetime

    class Config:
        from_attributes = True
