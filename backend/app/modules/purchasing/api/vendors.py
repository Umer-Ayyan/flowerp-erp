from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.purchasing.services.vendor_service import VendorService
from app.modules.purchasing.schemas.vendor import VendorCreate, VendorUpdate, VendorResponse, VendorListResponse
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("")
async def list_vendors(
    params: PaginationParams = Depends(),
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    result = await service.list(params)
    return {
        "items": [VendorListResponse.model_validate(v).model_dump() for v in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=VendorResponse, status_code=201)
async def create_vendor(
    data: VendorCreate,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    vendor = await service.create(data)
    return VendorResponse.model_validate(vendor)


@router.get("/{vendor_id}", response_model=VendorResponse)
async def get_vendor(
    vendor_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    vendor = await service.get(vendor_id)
    return VendorResponse.model_validate(vendor)


@router.patch("/{vendor_id}", response_model=VendorResponse)
async def update_vendor(
    vendor_id: uuid.UUID,
    data: VendorUpdate,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    vendor = await service.update(vendor_id, data)
    return VendorResponse.model_validate(vendor)


@router.delete("/{vendor_id}", status_code=204)
async def delete_vendor(
    vendor_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.APPROVE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    await service.delete(vendor_id)
