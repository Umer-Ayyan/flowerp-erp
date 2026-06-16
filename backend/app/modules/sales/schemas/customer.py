from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
import uuid
from app.modules.sales.models.customer import CustomerType, CustomerStatus


class CustomerAddressCreate(BaseModel):
    label: str = "Default"
    address: str
    city: Optional[str] = None
    area: Optional[str] = None
    postal_code: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_default: bool = False
    contact_name: Optional[str] = None
    contact_phone: Optional[str] = None


class CustomerCreate(BaseModel):
    code: str
    name: str
    type: CustomerType = CustomerType.RETAIL
    group_id: Optional[uuid.UUID] = None
    pricelist_id: Optional[uuid.UUID] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    phone2: Optional[str] = None
    contact_person: Optional[str] = None
    tax_number: Optional[str] = None
    strn: Optional[str] = None
    ntn: Optional[str] = None
    credit_limit: float = 0
    payment_terms_days: int = 30
    opening_balance: float = 0
    area: Optional[str] = None
    territory: Optional[str] = None
    assigned_salesman_id: Optional[uuid.UUID] = None
    notes: Optional[str] = None
    addresses: List[CustomerAddressCreate] = []


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[CustomerStatus] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    credit_limit: Optional[float] = None
    payment_terms_days: Optional[int] = None
    pricelist_id: Optional[uuid.UUID] = None
    assigned_salesman_id: Optional[uuid.UUID] = None
    area: Optional[str] = None
    notes: Optional[str] = None


class CustomerListResponse(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    type: CustomerType
    status: CustomerStatus
    phone: Optional[str]
    email: Optional[str]
    area: Optional[str]
    credit_limit: float
    created_at: datetime

    class Config:
        from_attributes = True


class CustomerResponse(CustomerListResponse):
    group_id: Optional[uuid.UUID]
    pricelist_id: Optional[uuid.UUID]
    phone2: Optional[str]
    contact_person: Optional[str]
    tax_number: Optional[str]
    strn: Optional[str]
    ntn: Optional[str]
    payment_terms_days: int
    opening_balance: float
    territory: Optional[str]
    assigned_salesman_id: Optional[uuid.UUID]
    notes: Optional[str]
    updated_at: datetime

    class Config:
        from_attributes = True
