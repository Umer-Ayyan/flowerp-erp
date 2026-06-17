from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.distribution.models.route import Route, RouteStop, RouteStatus

router = APIRouter()


class RouteCreate(BaseModel):
    name: str
    area: Optional[str] = None
    description: Optional[str] = None
    warehouse_id: uuid.UUID
    default_salesman_id: Optional[uuid.UUID] = None
    vehicle: Optional[str] = None
    frequency: Optional[str] = None


class RouteStopCreate(BaseModel):
    customer_id: uuid.UUID
    sequence: int
    estimated_time: Optional[str] = None
    notes: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


@router.get("", response_model=list)
async def list_routes(
    current_user: User = Depends(require_permissions(Permission.VIEW_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Route).where(
            Route.organization_id == current_user.organization_id,
            Route.is_deleted == False,
        )
    )
    return result.scalars().all()


@router.post("", status_code=201)
async def create_route(
    data: RouteCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    from app.shared.utils.numbering import generate_number
    number = await generate_number(db, "route", current_user.organization_id, "routes")

    route = Route(
        organization_id=current_user.organization_id,
        number=number,
        status=RouteStatus.ACTIVE,
        **data.model_dump(),
    )
    db.add(route)
    await db.commit()
    await db.refresh(route)
    return route


@router.get("/{route_id}")
async def get_route(
    route_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Route).where(Route.id == route_id, Route.organization_id == current_user.organization_id)
    )
    route = result.scalar_one_or_none()
    if not route:
        from app.shared.exceptions import NotFoundError
        raise NotFoundError("Route", str(route_id))
    await db.refresh(route, ["stops"])
    return route


@router.patch("/{route_id}")
async def update_route(
    route_id: uuid.UUID,
    data: RouteCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Route).where(Route.id == route_id, Route.organization_id == current_user.organization_id)
    )
    route = result.scalar_one_or_none()
    if not route:
        from app.shared.exceptions import NotFoundError
        raise NotFoundError("Route", str(route_id))
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(route, k, v)
    await db.commit()
    await db.refresh(route)
    return route


@router.post("/{route_id}/stops", status_code=201)
async def add_route_stop(
    route_id: uuid.UUID,
    data: RouteStopCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    stop = RouteStop(
        organization_id=current_user.organization_id,
        route_id=route_id,
        **data.model_dump(),
    )
    db.add(stop)
    await db.commit()
    await db.refresh(stop)
    return stop
