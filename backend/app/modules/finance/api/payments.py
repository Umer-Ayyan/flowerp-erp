from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.finance.services.payment_service import PaymentService
from app.modules.finance.schemas.payment import PaymentCreate, PaymentResponse
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("")
async def list_payments(
    params: PaginationParams = Depends(),
    partner_type: Optional[str] = Query(None, pattern="^(customer|vendor)$"),
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = PaymentService(db, current_user.organization_id)
    result = await service.list(params, partner_type)
    return {
        "items": [PaymentResponse.model_validate(p).model_dump() for p in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=PaymentResponse, status_code=201)
async def create_payment(
    data: PaymentCreate,
    current_user: User = Depends(require_permissions(Permission.APPROVE_PAYMENT)),
    db: AsyncSession = Depends(get_db),
):
    service = PaymentService(db, current_user.organization_id)
    payment = await service.create(data, current_user.id)
    return PaymentResponse.model_validate(payment)


@router.get("/{payment_id}", response_model=PaymentResponse)
async def get_payment(
    payment_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = PaymentService(db, current_user.organization_id)
    payment = await service.get(payment_id)
    return PaymentResponse.model_validate(payment)


@router.get("/ledger/customer/{customer_id}")
async def get_customer_ledger(
    customer_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = PaymentService(db, current_user.organization_id)
    return await service.get_customer_ledger(customer_id)
