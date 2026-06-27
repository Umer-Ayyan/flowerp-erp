from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.schemas.user import UserCreate, UserUpdate, UserResponse
from app.modules.auth.services.user_service import UserService
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.shared.utils import PaginationParams, PaginatedResponse
import uuid

router = APIRouter()


@router.get("", response_model=PaginatedResponse)
async def list_users(
    params: PaginationParams = Depends(),
    current_user: User = Depends(require_permissions(Permission.MANAGE_USERS)),
    db: AsyncSession = Depends(get_db),
):
    service = UserService(db, current_user.organization_id)
    return await service.list_users(params)


@router.post("", response_model=UserResponse, status_code=201)
async def create_user(
    data: UserCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_USERS)),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select, func
    from app.modules.auth.models.organization import Organization
    from fastapi import HTTPException

    # Enforce plan user limit
    org_result = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = org_result.scalar_one_or_none()
    if org:
        user_count = (
            await db.execute(
                select(func.count(User.id)).where(
                    User.organization_id == current_user.organization_id,
                    User.is_deleted == False,
                )
            )
        ).scalar()
        if user_count >= org.max_users:
            raise HTTPException(
                status_code=403,
                detail=f"User limit reached ({org.max_users} users allowed on your {org.plan} plan). Upgrade to add more team members.",
            )

    service = UserService(db, current_user.organization_id)
    user = await service.create_user(data)
    return UserResponse.model_validate(user)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_USERS)),
    db: AsyncSession = Depends(get_db),
):
    service = UserService(db, current_user.organization_id)
    user = await service.get_user(user_id)
    return UserResponse.model_validate(user)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: uuid.UUID,
    data: UserUpdate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_USERS)),
    db: AsyncSession = Depends(get_db),
):
    service = UserService(db, current_user.organization_id)
    user = await service.update_user(user_id, data)
    return UserResponse.model_validate(user)


@router.delete("/{user_id}", status_code=204)
async def delete_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_USERS)),
    db: AsyncSession = Depends(get_db),
):
    service = UserService(db, current_user.organization_id)
    await service.delete_user(user_id)
