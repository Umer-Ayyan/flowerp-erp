from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date
import uuid
from app.modules.finance.models.payment import PaymentType, PaymentMethod, PaymentStatus


class PaymentCreate(BaseModel):
    payment_type: PaymentType
    payment_method: PaymentMethod
    payment_date: date
    amount: float
    currency: str = "PKR"
    partner_id: uuid.UUID
    partner_type: str  # "customer" or "vendor"
    invoice_id: Optional[uuid.UUID] = None
    account_id: uuid.UUID
    cheque_number: Optional[str] = None
    bank_name: Optional[str] = None
    cheque_date: Optional[date] = None
    reference: Optional[str] = None
    notes: Optional[str] = None


class PaymentResponse(BaseModel):
    id: uuid.UUID
    number: str
    payment_type: PaymentType
    payment_method: PaymentMethod
    status: PaymentStatus
    payment_date: date
    amount: float
    currency: str
    partner_id: uuid.UUID
    partner_type: str
    invoice_id: Optional[uuid.UUID]
    account_id: uuid.UUID
    cheque_number: Optional[str]
    bank_name: Optional[str]
    reference: Optional[str]
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True
