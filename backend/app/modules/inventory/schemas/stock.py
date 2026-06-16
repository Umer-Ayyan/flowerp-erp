from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid

from app.modules.inventory.models.stock import MovementType, AdjustmentReason, TransferStatus


class StockLevelResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: Optional[str] = None
    product_sku: Optional[str] = None
    warehouse_id: uuid.UUID
    warehouse_name: Optional[str] = None
    quantity_on_hand: float
    quantity_reserved: float
    quantity_incoming: float
    quantity_available: float
    average_cost: float
    updated_at: datetime

    class Config:
        from_attributes = True


class AdjustmentItemCreate(BaseModel):
    product_id: uuid.UUID
    quantity_actual: float
    unit_cost: Optional[float] = None
    notes: Optional[str] = None


class StockAdjustmentCreate(BaseModel):
    warehouse_id: uuid.UUID
    reason: AdjustmentReason
    notes: Optional[str] = None
    items: List[AdjustmentItemCreate]


class TransferItemCreate(BaseModel):
    product_id: uuid.UUID
    quantity_requested: float


class StockTransferCreate(BaseModel):
    from_warehouse_id: uuid.UUID
    to_warehouse_id: uuid.UUID
    notes: Optional[str] = None
    expected_date: Optional[str] = None
    items: List[TransferItemCreate]


class StockMovementResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: Optional[str] = None
    warehouse_id: uuid.UUID
    movement_type: MovementType
    quantity: float
    quantity_before: float
    quantity_after: float
    unit_cost: float
    reference_type: Optional[str]
    reference_number: Optional[str]
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True
