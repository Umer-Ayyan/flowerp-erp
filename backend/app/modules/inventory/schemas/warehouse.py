from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid

from app.modules.inventory.models.warehouse import WarehouseType


class WarehouseCreate(BaseModel):
    name: str
    code: str
    type: WarehouseType = WarehouseType.MAIN
    address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    allows_negative_stock: bool = False
    is_default: bool = False


class WarehouseUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
    allows_negative_stock: Optional[bool] = None


class WarehouseResponse(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    type: WarehouseType
    address: Optional[str]
    city: Optional[str]
    is_active: bool
    is_default: bool
    allows_negative_stock: bool
    created_at: datetime

    class Config:
        from_attributes = True
