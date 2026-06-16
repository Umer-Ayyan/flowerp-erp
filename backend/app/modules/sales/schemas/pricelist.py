from pydantic import BaseModel
from typing import Optional, List
from datetime import date
import uuid
from app.modules.sales.models.pricelist import PriceType


class PriceListItemCreate(BaseModel):
    product_id: uuid.UUID
    variant_id: Optional[uuid.UUID] = None
    price_type: PriceType = PriceType.FIXED
    price: float
    min_quantity: float = 1
    max_quantity: Optional[float] = None


class PriceListCreate(BaseModel):
    name: str
    description: Optional[str] = None
    currency: str = "PKR"
    valid_from: Optional[date] = None
    valid_to: Optional[date] = None
    is_default: bool = False
    items: List[PriceListItemCreate] = []


class PriceListResponse(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str]
    currency: str
    is_active: bool
    is_default: bool
    valid_from: Optional[date]
    valid_to: Optional[date]

    class Config:
        from_attributes = True
