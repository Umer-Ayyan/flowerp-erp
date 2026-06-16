from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.purchasing.services.grn_service import GRNService
from app.modules.purchasing.schemas.grn import GRNCreate, GRNResponse
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("", response_model=list)
async def list_grns(
    params: PaginationParams = Depends(),
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = GRNService(db, current_user.organization_id)
    return await service.list(params)


@router.post("", response_model=GRNResponse, status_code=201)
async def create_grn(
    data: GRNCreate,
    current_user: User = Depends(require_permissions(Permission.RECEIVE_GRN)),
    db: AsyncSession = Depends(get_db),
):
    service = GRNService(db, current_user.organization_id)
    grn = await service.create(data, current_user.id)
    return GRNResponse.model_validate(grn)


@router.get("/{grn_id}", response_model=GRNResponse)
async def get_grn(
    grn_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = GRNService(db, current_user.organization_id)
    grn = await service.get(grn_id)
    return GRNResponse.model_validate(grn)


@router.post("/{grn_id}/confirm")
async def confirm_grn(
    grn_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.RECEIVE_GRN)),
    db: AsyncSession = Depends(get_db),
):
    service = GRNService(db, current_user.organization_id)
    grn = await service.confirm(grn_id, current_user.id)
    return {"status": grn.status, "number": grn.number, "message": "Stock updated successfully"}
