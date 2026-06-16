from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
import uuid
from app.modules.purchasing.models.vendor import VendorStatus


class VendorCreate(BaseModel):
    code: str
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    tax_number: Optional[str] = None
    ntn: Optional[str] = None
    strn: Optional[str] = None
    payment_terms_days: int = 30
    opening_balance: float = 0
    notes: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account: Optional[str] = None
    bank_iban: Optional[str] = None


class VendorUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    status: Optional[VendorStatus] = None
    payment_terms_days: Optional[int] = None
    credit_limit: Optional[float] = None
    notes: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account: Optional[str] = None
    bank_iban: Optional[str] = None


class VendorListResponse(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    phone: Optional[str]
    email: Optional[str]
    status: VendorStatus
    payment_terms_days: int
    created_at: datetime

    class Config:
        from_attributes = True


class VendorResponse(VendorListResponse):
    contact_person: Optional[str]
    tax_number: Optional[str]
    ntn: Optional[str]
    strn: Optional[str]
    credit_limit: float
    opening_balance: float
    notes: Optional[str]
    bank_name: Optional[str]
    bank_account: Optional[str]
    bank_iban: Optional[str]
    updated_at: datetime

    class Config:
        from_attributes = True
