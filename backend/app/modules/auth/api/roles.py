from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.models.user import Role
from app.modules.auth.schemas.role import RoleCreate, RoleUpdate, RoleResponse
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User

router = APIRouter()


@router.get("", response_model=list[RoleResponse])
async def list_roles(
    current_user: User = Depends(require_permissions(Permission.MANAGE_ROLES)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Role).where(
            Role.organization_id == current_user.organization_id,
            Role.is_deleted == False,
        )
    )
    roles = result.scalars().all()
    for role in roles:
        await db.refresh(role, ["permissions"])
    return [RoleResponse.model_validate(r) for r in roles]


@router.post("", response_model=RoleResponse, status_code=201)
async def create_role(
    data: RoleCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ROLES)),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.auth.models.user import RolePermission
    import re
    slug = re.sub(r"[^a-z0-9-]", "-", data.name.lower()).strip("-")
    role = Role(
        organization_id=current_user.organization_id,
        name=data.name,
        slug=slug,
        description=data.description,
    )
    db.add(role)
    await db.flush()

    for perm in data.permissions:
        rp = RolePermission(
            organization_id=current_user.organization_id,
            role_id=role.id,
            permission=perm,
        )
        db.add(rp)

    await db.commit()
    await db.refresh(role, ["permissions"])
    return RoleResponse.model_validate(role)
