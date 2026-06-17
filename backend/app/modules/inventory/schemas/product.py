from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid

from app.modules.inventory.models.product import ProductStatus, ProductType


class CategoryCreate(BaseModel):
    name: str
    parent_id: Optional[uuid.UUID] = None
    description: Optional[str] = None


class CategoryResponse(BaseModel):
    id: uuid.UUID
    name: str
    parent_id: Optional[uuid.UUID]
    description: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class ProductCreate(BaseModel):
    sku: str
    name: str
    name_ar: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[uuid.UUID] = None
    uom_id: Optional[uuid.UUID] = None
    type: ProductType = ProductType.STORABLE
    cost_price: float = 0
    sale_price: float = 0
    min_sale_price: float = 0
    tax_rate: float = 0
    is_taxable: bool = True
    track_stock: bool = True
    reorder_point: float = 0
    reorder_qty: float = 0
    barcode: Optional[str] = None
    brand: Optional[str] = None
    weight: Optional[float] = None
    tags: List[str] = []


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[uuid.UUID] = None
    status: Optional[ProductStatus] = None
    cost_price: Optional[float] = None
    sale_price: Optional[float] = None
    min_sale_price: Optional[float] = None
    tax_rate: Optional[float] = None
    reorder_point: Optional[float] = None
    reorder_qty: Optional[float] = None
    barcode: Optional[str] = None
    brand: Optional[str] = None
    tags: Optional[List[str]] = None


class ProductListResponse(BaseModel):
    id: uuid.UUID
    sku: str
    name: str
    status: ProductStatus
    type: ProductType
    sale_price: float
    cost_price: float
    barcode: Optional[str]
    brand: Optional[str]
    category_name: Optional[str] = None
    uom_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ProductResponse(ProductListResponse):
    name_ar: Optional[str]
    description: Optional[str]
    category_id: Optional[uuid.UUID]
    uom_id: uuid.UUID
    min_sale_price: float
    tax_rate: float
    is_taxable: bool
    track_stock: bool
    reorder_point: float
    reorder_qty: float
    weight: Optional[float]
    tags: List[str]
    image_url: Optional[str]
    updated_at: datetime

    class Config:
        from_attributes = True
