from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
import uuid
from app.modules.sales.models.order import SalesOrderStatus


class SOItemCreate(BaseModel):
    product_id: uuid.UUID
    variant_id: Optional[uuid.UUID] = None
    quantity_ordered: float
    unit_price: float
    discount_percent: float = 0
    tax_percent: float = 0
    notes: Optional[str] = None


class SOCreate(BaseModel):
    customer_id: uuid.UUID
    warehouse_id: uuid.UUID
    order_date: date
    expected_delivery_date: Optional[date] = None
    delivery_address_id: Optional[uuid.UUID] = None
    delivery_notes: Optional[str] = None
    discount_percent: float = 0
    freight_charges: float = 0
    salesman_id: Optional[uuid.UUID] = None
    route_id: Optional[uuid.UUID] = None
    pricelist_id: Optional[uuid.UUID] = None
    reference: Optional[str] = None
    notes: Optional[str] = None
    items: List[SOItemCreate]


class SOUpdate(BaseModel):
    expected_delivery_date: Optional[date] = None
    delivery_address_id: Optional[uuid.UUID] = None
    delivery_notes: Optional[str] = None
    freight_charges: Optional[float] = None
    reference: Optional[str] = None
    notes: Optional[str] = None


class SOItemResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: Optional[str] = None
    product_sku: Optional[str] = None
    variant_id: Optional[uuid.UUID]
    quantity_ordered: float
    quantity_delivered: float
    quantity_invoiced: float
    unit_price: float
    discount_percent: float
    discount_amount: float
    tax_percent: float
    tax_amount: float
    line_total: float
    notes: Optional[str]

    class Config:
        from_attributes = True


class SOListResponse(BaseModel):
    id: uuid.UUID
    number: str
    customer_id: uuid.UUID
    customer_name: Optional[str] = None
    status: SalesOrderStatus
    order_date: date
    expected_delivery_date: Optional[date]
    total_amount: float
    created_at: datetime

    class Config:
        from_attributes = True


class SOResponse(SOListResponse):
    warehouse_id: uuid.UUID
    delivery_address_id: Optional[uuid.UUID]
    delivery_notes: Optional[str]
    subtotal: float
    discount_amount: float
    discount_percent: float
    tax_amount: float
    freight_charges: float
    paid_amount: float
    salesman_id: Optional[uuid.UUID]
    route_id: Optional[uuid.UUID]
    reference: Optional[str]
    notes: Optional[str]
    items: List[SOItemResponse]
    updated_at: datetime

    class Config:
        from_attributes = True
