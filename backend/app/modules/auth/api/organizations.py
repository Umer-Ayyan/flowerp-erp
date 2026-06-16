from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.schemas.organization import OrganizationCreate, OrganizationUpdate, OrganizationResponse
from app.modules.auth.services.organization_service import OrganizationService
from app.modules.auth.api.deps import get_current_user, require_permissions
from app.modules.auth.models.user import User

router = APIRouter()


@router.post("", response_model=OrganizationResponse, status_code=201)
async def create_organization(
    data: OrganizationCreate,
    db: AsyncSession = Depends(get_db),
):
    service = OrganizationService(db)
    org = await service.create_organization(data)
    return OrganizationResponse.model_validate(org)


@router.get("/me", response_model=OrganizationResponse)
async def get_my_organization(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = OrganizationService(db)
    org = await service.get_organization(current_user.organization_id)
    return OrganizationResponse.model_validate(org)


@router.patch("/me", response_model=OrganizationResponse)
async def update_my_organization(
    data: OrganizationUpdate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ORGANIZATION)),
    db: AsyncSession = Depends(get_db),
):
    service = OrganizationService(db)
    org = await service.update_organization(current_user.organization_id, data)
    return OrganizationResponse.model_validate(org)
