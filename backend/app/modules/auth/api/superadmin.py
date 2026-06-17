"""Super-admin API — accessible only to is_superuser users of the platform owner org."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization, OrganizationStatus
from app.modules.sales.models.order import SalesOrder
from app.modules.sales.models.invoice import Invoice
from app.modules.auth.services.demo_service import cleanup_old_demo_orgs

router = APIRouter()


def require_superadmin(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Super admin access required")
    return current_user


@router.get("/stats")
async def get_platform_stats(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    total_orgs = (await db.execute(
        select(func.count(Organization.id)).where(Organization.is_deleted == False, Organization.is_demo == False)
    )).scalar()

    active_orgs = (await db.execute(
        select(func.count(Organization.id)).where(
            Organization.is_deleted == False,
            Organization.is_demo == False,
            Organization.status == OrganizationStatus.ACTIVE,
        )
    )).scalar()

    demo_orgs = (await db.execute(
        select(func.count(Organization.id)).where(Organization.is_demo == True, Organization.is_deleted == False)
    )).scalar()

    total_users = (await db.execute(
        select(func.count(User.id)).where(User.is_deleted == False)
    )).scalar()

    total_orders = (await db.execute(select(func.count(SalesOrder.id)))).scalar()
    total_invoices = (await db.execute(select(func.count(Invoice.id)))).scalar()

    return {
        "total_orgs": total_orgs,
        "active_orgs": active_orgs,
        "demo_orgs": demo_orgs,
        "total_users": total_users,
        "total_orders": total_orders,
        "total_invoices": total_invoices,
    }


@router.get("/organizations")
async def list_organizations(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
    include_demo: bool = False,
):
    query = select(Organization).where(Organization.is_deleted == False)
    if not include_demo:
        query = query.where(Organization.is_demo == False)
    query = query.order_by(Organization.created_at.desc())

    result = await db.execute(query)
    orgs = result.scalars().all()

    return [
        {
            "id": o.id,
            "name": o.name,
            "slug": o.slug,
            "email": o.email,
            "phone": o.phone,
            "city": o.city,
            "plan": o.plan,
            "status": o.status,
            "is_demo": o.is_demo,
            "max_users": o.max_users,
            "created_at": o.created_at,
        }
        for o in orgs
    ]


@router.patch("/organizations/{org_id}/status")
async def update_org_status(
    org_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    new_status = body.get("status")
    if new_status not in [s.value for s in OrganizationStatus]:
        raise HTTPException(status_code=400, detail="Invalid status")

    org.status = OrganizationStatus(new_status)
    await db.commit()
    return {"id": org.id, "status": org.status}


@router.patch("/organizations/{org_id}/plan")
async def update_org_plan(
    org_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.auth.models.organization import SubscriptionPlan
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    new_plan = body.get("plan")
    if new_plan not in [p.value for p in SubscriptionPlan]:
        raise HTTPException(status_code=400, detail="Invalid plan")

    org.plan = SubscriptionPlan(new_plan)
    await db.commit()
    return {"id": org.id, "plan": org.plan}


@router.get("/organizations/{org_id}/users")
async def get_org_users(
    org_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(User.organization_id == org_id, User.is_deleted == False)
    )
    users = result.scalars().all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "status": u.status,
            "is_superuser": u.is_superuser,
            "last_login_at": u.last_login_at,
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.post("/cleanup-demo")
async def cleanup_demo_orgs(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    count = await cleanup_old_demo_orgs(db)
    return {"deleted": count, "message": f"Removed {count} expired demo organizations"}
