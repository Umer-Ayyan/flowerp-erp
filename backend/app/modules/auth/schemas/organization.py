from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
import uuid

from app.modules.auth.models.organization import SubscriptionPlan, OrganizationStatus


class OrganizationCreate(BaseModel):
    name: str
    slug: str
    email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: str = "Pakistan"
    currency: str = "PKR"
    timezone: str = "Asia/Karachi"
    tax_number: Optional[str] = None
    admin_email: EmailStr
    admin_first_name: str
    admin_last_name: str
    admin_password: str


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    tax_number: Optional[str] = None
    fiscal_year_start: Optional[int] = None
    website: Optional[str] = None


class OrganizationResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    email: str
    phone: Optional[str]
    city: Optional[str]
    country: str
    currency: str
    timezone: str
    logo_url: Optional[str]
    plan: SubscriptionPlan
    status: OrganizationStatus
    created_at: datetime

    class Config:
        from_attributes = True
