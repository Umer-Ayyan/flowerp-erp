from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.sales.services.customer_service import CustomerService
from app.modules.sales.schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse, CustomerListResponse
from app.modules.sales.models.customer import CustomerType
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("")
async def list_customers(
    params: PaginationParams = Depends(),
    type: Optional[CustomerType] = None,
    current_user: User = Depends(require_permissions(Permission.MANAGE_CUSTOMERS)),
    db: AsyncSession = Depends(get_db),
):
    service = CustomerService(db, current_user.organization_id)
    result = await service.list(params, type)
    return {
        "items": [CustomerListResponse.model_validate(c).model_dump() for c in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=CustomerResponse, status_code=201)
async def create_customer(
    data: CustomerCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_CUSTOMERS)),
    db: AsyncSession = Depends(get_db),
):
    service = CustomerService(db, current_user.organization_id)
    customer = await service.create(data)
    return CustomerResponse.model_validate(customer)


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_CUSTOMERS)),
    db: AsyncSession = Depends(get_db),
):
    service = CustomerService(db, current_user.organization_id)
    customer = await service.get(customer_id)
    return CustomerResponse.model_validate(customer)


@router.patch("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: uuid.UUID,
    data: CustomerUpdate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_CUSTOMERS)),
    db: AsyncSession = Depends(get_db),
):
    service = CustomerService(db, current_user.organization_id)
    customer = await service.update(customer_id, data)
    return CustomerResponse.model_validate(customer)


@router.delete("/{customer_id}", status_code=204)
async def delete_customer(
    customer_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_CUSTOMERS)),
    db: AsyncSession = Depends(get_db),
):
    service = CustomerService(db, current_user.organization_id)
    await service.delete(customer_id)


@router.get("/{customer_id}/addresses")
async def get_customer_addresses(
    customer_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_CUSTOMERS)),
    db: AsyncSession = Depends(get_db),
):
    service = CustomerService(db, current_user.organization_id)
    return await service.get_addresses(customer_id)
