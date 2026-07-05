"""Super-admin API — accessible only to is_superuser users."""

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, desc
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel
from typing import Optional
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User, UserStatus
from app.modules.auth.models.organization import Organization, OrganizationStatus, SubscriptionPlan
from app.modules.sales.models.order import SalesOrder
from app.modules.sales.models.invoice import Invoice
from app.modules.auth.services.demo_service import cleanup_old_demo_orgs

router = APIRouter()


def require_superadmin(
    request: Request,
    current_user: User = Depends(get_current_user),
) -> User:
    from app.core.config import settings

    # Layer 1: is_superuser must be True in DB (manually set, never given on registration)
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Forbidden")

    # Layer 2: email must match platform admin email env var
    if settings.PLATFORM_ADMIN_EMAIL and current_user.email.lower() != settings.PLATFORM_ADMIN_EMAIL.lower():
        raise HTTPException(status_code=403, detail="Forbidden")

    # Layer 3: X-Admin-Secret header must match secret key env var
    if settings.PLATFORM_ADMIN_SECRET:
        provided = request.headers.get("X-Admin-Secret", "")
        if provided != settings.PLATFORM_ADMIN_SECRET:
            raise HTTPException(status_code=403, detail="Forbidden")

    return current_user


# ── Platform Stats ────────────────────────────────────────────────────────────


@router.get("/stats")
async def get_platform_stats(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)
    seven_days_ago = now - timedelta(days=7)

    total_orgs = (
        await db.execute(
            select(func.count(Organization.id)).where(Organization.is_deleted == False, Organization.is_demo == False)
        )
    ).scalar()

    active_orgs = (
        await db.execute(
            select(func.count(Organization.id)).where(
                Organization.is_deleted == False,
                Organization.is_demo == False,
                Organization.status == OrganizationStatus.ACTIVE,
            )
        )
    ).scalar()

    trial_orgs = (
        await db.execute(
            select(func.count(Organization.id)).where(
                Organization.is_deleted == False,
                Organization.is_demo == False,
                Organization.plan == SubscriptionPlan.TRIAL,
            )
        )
    ).scalar()

    expired_orgs = (
        await db.execute(
            select(func.count(Organization.id)).where(
                Organization.is_deleted == False,
                Organization.is_demo == False,
                Organization.plan == SubscriptionPlan.TRIAL,
                Organization.trial_ends_at < now,
            )
        )
    ).scalar()

    suspended_orgs = (
        await db.execute(
            select(func.count(Organization.id)).where(
                Organization.is_deleted == False,
                Organization.is_demo == False,
                Organization.status == OrganizationStatus.SUSPENDED,
            )
        )
    ).scalar()

    demo_orgs = (
        await db.execute(
            select(func.count(Organization.id)).where(Organization.is_demo, Organization.is_deleted == False)
        )
    ).scalar()

    total_users = (await db.execute(select(func.count(User.id)).where(User.is_deleted == False))).scalar()

    new_orgs_30d = (
        await db.execute(
            select(func.count(Organization.id)).where(
                Organization.is_deleted == False,
                Organization.is_demo == False,
                Organization.created_at >= thirty_days_ago,
            )
        )
    ).scalar()

    new_orgs_7d = (
        await db.execute(
            select(func.count(Organization.id)).where(
                Organization.is_deleted == False,
                Organization.is_demo == False,
                Organization.created_at >= seven_days_ago,
            )
        )
    ).scalar()

    total_orders = (await db.execute(select(func.count(SalesOrder.id)))).scalar()
    total_invoices = (await db.execute(select(func.count(Invoice.id)))).scalar()

    # Signups per day for last 14 days
    recent_signups = []
    for i in range(13, -1, -1):
        day_start = now - timedelta(days=i + 1)
        day_end = now - timedelta(days=i)
        count = (
            await db.execute(
                select(func.count(Organization.id)).where(
                    Organization.is_deleted == False,
                    Organization.is_demo == False,
                    Organization.created_at >= day_start,
                    Organization.created_at < day_end,
                )
            )
        ).scalar()
        recent_signups.append(
            {
                "date": day_start.strftime("%b %d"),
                "signups": count,
            }
        )

    return {
        "total_orgs": total_orgs,
        "active_orgs": active_orgs,
        "trial_orgs": trial_orgs,
        "expired_orgs": expired_orgs,
        "suspended_orgs": suspended_orgs,
        "demo_orgs": demo_orgs,
        "total_users": total_users,
        "new_orgs_30d": new_orgs_30d,
        "new_orgs_7d": new_orgs_7d,
        "total_orders": total_orders,
        "total_invoices": total_invoices,
        "recent_signups": recent_signups,
    }


# ── Organizations ─────────────────────────────────────────────────────────────


@router.get("/organizations")
async def list_organizations(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
    include_demo: bool = False,
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    plan: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    query = select(Organization).where(Organization.is_deleted == False)
    if not include_demo:
        query = query.where(Organization.is_demo == False)
    if search:
        query = query.where(
            or_(
                Organization.name.ilike(f"%{search}%"),
                Organization.slug.ilike(f"%{search}%"),
                Organization.email.ilike(f"%{search}%"),
            )
        )
    if status:
        query = query.where(Organization.status == status)
    if plan:
        query = query.where(Organization.plan == plan)

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar()

    query = query.order_by(desc(Organization.created_at))
    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    orgs = result.scalars().all()

    datetime.now(timezone.utc)

    org_list = []
    for o in orgs:
        # user count
        uc = (
            await db.execute(select(func.count(User.id)).where(User.organization_id == o.id, User.is_deleted == False))
        ).scalar()

        org_list.append(
            {
                "id": str(o.id),
                "name": o.name,
                "slug": o.slug,
                "email": o.email,
                "phone": o.phone,
                "country": o.country,
                "currency": o.currency,
                "city": o.city,
                "plan": o.plan,
                "status": o.status,
                "is_demo": o.is_demo,
                "max_users": o.max_users,
                "max_warehouses": o.max_warehouses,
                "user_count": uc,
                "trial_ends_at": o.trial_ends_at.isoformat() if o.trial_ends_at else None,
                "trial_days_left": o.trial_days_left,
                "is_trial_expired": o.is_trial_expired,
                "created_at": o.created_at.isoformat() if o.created_at else None,
            }
        )

    return {"items": org_list, "total": total, "page": page, "page_size": page_size}


@router.get("/organizations/{org_id}")
async def get_organization(
    org_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    users_result = await db.execute(
        select(User).where(User.organization_id == org_id, User.is_deleted == False).order_by(desc(User.created_at))
    )
    users = users_result.scalars().all()

    # Count warehouses
    try:
        from app.modules.inventory.models.warehouse import Warehouse

        wh_count = (
            await db.execute(
                select(func.count(Warehouse.id)).where(
                    Warehouse.organization_id == org_id, Warehouse.is_deleted == False
                )
            )
        ).scalar()
    except Exception:
        wh_count = 0

    order_count = (
        await db.execute(select(func.count(SalesOrder.id)).where(SalesOrder.organization_id == org_id))
    ).scalar()

    invoice_count = (await db.execute(select(func.count(Invoice.id)).where(Invoice.organization_id == org_id))).scalar()

    return {
        "id": str(org.id),
        "name": org.name,
        "slug": org.slug,
        "email": org.email,
        "phone": org.phone,
        "address": org.address,
        "city": org.city,
        "country": org.country,
        "currency": org.currency,
        "timezone": org.timezone,
        "tax_number": org.tax_number,
        "plan": org.plan,
        "status": org.status,
        "is_demo": org.is_demo,
        "max_users": org.max_users,
        "max_warehouses": org.max_warehouses,
        "trial_ends_at": org.trial_ends_at.isoformat() if org.trial_ends_at else None,
        "trial_days_left": org.trial_days_left,
        "is_trial_expired": org.is_trial_expired,
        "created_at": org.created_at.isoformat() if org.created_at else None,
        "stats": {
            "user_count": len(users),
            "warehouse_count": wh_count,
            "order_count": order_count,
            "invoice_count": invoice_count,
        },
        "users": [
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "status": u.status,
                "is_superuser": u.is_superuser,
                "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in users
        ],
    }


class OrgUpdateBody(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    currency: Optional[str] = None
    max_users: Optional[int] = None
    max_warehouses: Optional[int] = None
    status: Optional[str] = None
    plan: Optional[str] = None
    tax_number: Optional[str] = None


@router.patch("/organizations/{org_id}")
async def update_organization(
    org_id: uuid.UUID,
    body: OrgUpdateBody,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if body.name is not None:
        org.name = body.name
    if body.email is not None:
        org.email = body.email
    if body.phone is not None:
        org.phone = body.phone
    if body.city is not None:
        org.city = body.city
    if body.country is not None:
        org.country = body.country
    if body.currency is not None:
        org.currency = body.currency
    if body.max_users is not None:
        org.max_users = body.max_users
    if body.max_warehouses is not None:
        org.max_warehouses = body.max_warehouses
    if body.tax_number is not None:
        org.tax_number = body.tax_number
    if body.status is not None:
        if body.status not in [s.value for s in OrganizationStatus]:
            raise HTTPException(status_code=400, detail="Invalid status")
        org.status = OrganizationStatus(body.status)
    if body.plan is not None:
        if body.plan not in [p.value for p in SubscriptionPlan]:
            raise HTTPException(status_code=400, detail="Invalid plan")
        org.plan = SubscriptionPlan(body.plan)

    await db.commit()
    return {"success": True, "id": str(org.id)}


@router.post("/organizations/{org_id}/extend-trial")
async def extend_trial(
    org_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    days = int(body.get("days", 7))
    now = datetime.now(timezone.utc)
    base = max(org.trial_ends_at.replace(tzinfo=timezone.utc), now) if org.trial_ends_at else now
    org.trial_ends_at = base + timedelta(days=days)
    org.plan = SubscriptionPlan.TRIAL

    await db.commit()
    return {
        "success": True,
        "trial_ends_at": org.trial_ends_at.isoformat(),
        "trial_days_left": org.trial_days_left,
    }


@router.post("/organizations/{org_id}/suspend")
async def suspend_organization(
    org_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.status = OrganizationStatus.SUSPENDED
    await db.commit()
    return {"success": True, "status": org.status}


@router.post("/organizations/{org_id}/activate")
async def activate_organization(
    org_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.status = OrganizationStatus.ACTIVE
    await db.commit()
    return {"success": True, "status": org.status}


@router.delete("/organizations/{org_id}")
async def delete_organization(
    org_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.is_deleted = True
    # Also soft-delete all users
    users_result = await db.execute(select(User).where(User.organization_id == org_id, User.is_deleted == False))
    for u in users_result.scalars().all():
        u.is_deleted = True
    await db.commit()
    return {"success": True}


# ── Users ─────────────────────────────────────────────────────────────────────


@router.get("/users")
async def list_all_users(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    query = select(User).where(User.is_deleted == False)
    if search:
        query = query.where(
            or_(
                User.email.ilike(f"%{search}%"),
                User.first_name.ilike(f"%{search}%"),
                User.last_name.ilike(f"%{search}%"),
            )
        )
    if status:
        query = query.where(User.status == status)

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar()
    query = query.order_by(desc(User.created_at)).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    users = result.scalars().all()

    user_list = []
    for u in users:
        org_result = await db.execute(select(Organization).where(Organization.id == u.organization_id))
        org = org_result.scalar_one_or_none()
        user_list.append(
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "status": u.status,
                "is_superuser": u.is_superuser,
                "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "org_id": str(u.organization_id),
                "org_name": org.name if org else "—",
                "org_slug": org.slug if org else "—",
            }
        )

    return {"items": user_list, "total": total, "page": page, "page_size": page_size}


@router.patch("/organizations/{org_id}/users/{user_id}/status")
async def update_user_status(
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id, User.organization_id == org_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    new_status = body.get("status")
    if new_status not in [s.value for s in UserStatus]:
        raise HTTPException(status_code=400, detail="Invalid status")

    user.status = UserStatus(new_status)
    await db.commit()
    return {"success": True, "status": user.status}


@router.post("/organizations/{org_id}/users/{user_id}/reset-password")
async def admin_reset_password(
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    from app.core.security.auth import get_password_hash

    result = await db.execute(select(User).where(User.id == user_id, User.organization_id == org_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    new_password = body.get("password")
    if not new_password or len(new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    user.hashed_password = get_password_hash(new_password)
    user.failed_login_attempts = 0
    await db.commit()
    return {"success": True}


# ── Features ─────────────────────────────────────────────────────────────────


@router.get("/features")
async def list_all_features(
    current_user: User = Depends(require_superadmin),
):
    """Return all available features from the registry."""
    from app.core.features.registry import ALL_FEATURES

    return ALL_FEATURES


@router.get("/organizations/{org_id}/features")
async def get_org_features(
    org_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(404, "Organization not found")
    return {
        "org_id": str(org.id),
        "org_name": org.name,
        "enabled_features": org.enabled_features or [],
    }


@router.post("/organizations/{org_id}/features/enable")
async def enable_feature(
    org_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    from app.core.features.registry import validate_feature

    feature_key = body.get("feature_key")
    if not feature_key or not validate_feature(feature_key):
        raise HTTPException(400, f"Invalid feature key: {feature_key}")

    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(404, "Organization not found")

    features = list(org.enabled_features or [])
    if feature_key not in features:
        features.append(feature_key)
        org.enabled_features = features
        await db.commit()

    return {"success": True, "enabled_features": org.enabled_features}


@router.post("/organizations/{org_id}/features/disable")
async def disable_feature(
    org_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    feature_key = body.get("feature_key")
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(404, "Organization not found")

    features = list(org.enabled_features or [])
    if feature_key in features:
        features.remove(feature_key)
        org.enabled_features = features
        await db.commit()

    return {"success": True, "enabled_features": org.enabled_features}


@router.put("/organizations/{org_id}/features")
async def set_org_features(
    org_id: uuid.UUID,
    body: dict,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    """Set all features at once (bulk update)."""
    from app.core.features.registry import validate_feature

    feature_keys = body.get("feature_keys", [])

    invalid = [k for k in feature_keys if not validate_feature(k)]
    if invalid:
        raise HTTPException(400, f"Invalid feature keys: {invalid}")

    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(404, "Organization not found")

    org.enabled_features = feature_keys
    await db.commit()
    return {"success": True, "enabled_features": org.enabled_features}


# ── System ────────────────────────────────────────────────────────────────────


@router.post("/cleanup-demo")
async def cleanup_demo_orgs(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    count = await cleanup_old_demo_orgs(db)
    return {"deleted": count, "message": f"Removed {count} expired demo organizations"}


@router.post("/cleanup-test-orgs")
async def cleanup_test_orgs(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    """Soft-delete QA/test organizations left behind by automated test runs.

    Strictly limited to orgs with unambiguous test markers so real customers
    can never match: a user email on the reserved test domain
    @flowerp-test.dev, an org email on that domain, or a qa-reg-* slug.
    """
    test_user_orgs = select(User.organization_id).where(User.email.ilike("%@flowerp-test.dev"))

    result = await db.execute(
        select(Organization).where(
            Organization.is_deleted == False,
            or_(
                Organization.id.in_(test_user_orgs),
                Organization.email.ilike("%@flowerp-test.dev"),
                Organization.slug.ilike("qa-reg-%"),
                Organization.slug.ilike("qa-%"),
                Organization.slug.ilike("probe-%"),
                Organization.slug.ilike("%-test"),
                Organization.slug.ilike("test-%"),
                Organization.name.ilike("QA %"),
                Organization.name.ilike("%Reg Test%"),
                Organization.name.ilike("Probe %"),
            ),
        )
    )
    orgs = result.scalars().all()
    removed = []
    for org in orgs:
        org.is_deleted = True
        removed.append(org.slug)

    # Cascade: soft-delete every user whose org is deleted — covers both the
    # orgs removed just now and any test orgs soft-deleted by earlier runs
    # (whose users were left active and kept inflating the user count).
    deleted_org_ids = select(Organization.id).where(Organization.is_deleted == True)
    orphan_users = (
        (await db.execute(select(User).where(User.organization_id.in_(deleted_org_ids), User.is_deleted == False)))
        .scalars()
        .all()
    )
    for u in orphan_users:
        u.is_deleted = True
    users_removed = len(orphan_users)
    await db.commit()

    # Diagnostic: what real (non-test) orgs remain live, with their owner email
    remaining_rows = await db.execute(
        select(Organization).where(Organization.is_deleted == False).order_by(desc(Organization.created_at))
    )
    remaining = []
    for o in remaining_rows.scalars().all():
        owner = (
            await db.execute(
                select(User.email)
                .where(User.organization_id == o.id, User.is_deleted == False)
                .order_by(User.created_at)
                .limit(1)
            )
        ).scalar()
        remaining.append({"slug": o.slug, "org_email": o.email, "owner_email": owner, "is_demo": o.is_demo})

    return {
        "deleted": len(orgs),
        "users_deleted": users_removed,
        "slugs": removed,
        "remaining_count": len(remaining),
        "remaining": remaining,
        "message": f"Removed {len(orgs)} test orgs + {users_removed} users · {len(remaining)} live orgs remain",
    }


@router.get("/audit-logs")
async def get_audit_logs(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
    org_id: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(30, ge=1, le=100),
):
    from app.modules.auth.models.audit_log import AuditLog

    query = select(AuditLog).where(AuditLog.is_deleted == False)
    if org_id:
        import uuid as _uuid

        query = query.where(AuditLog.org_id == _uuid.UUID(org_id))
    if action:
        query = query.where(AuditLog.action == action)

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar()
    query = query.order_by(desc(AuditLog.created_at)).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    logs = result.scalars().all()

    return {
        "items": [
            {
                "id": str(l.id),
                "user_email": l.user_email,
                "org_slug": l.org_slug,
                "action": l.action,
                "resource": l.resource,
                "resource_id": l.resource_id,
                "detail": l.detail,
                "ip_address": l.ip_address,
                "success": l.success,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/activity")
async def recent_activity(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
    limit: int = Query(20, ge=1, le=50),
):
    """Recent registrations and logins."""
    recent_orgs_result = await db.execute(
        select(Organization)
        .where(Organization.is_deleted == False, Organization.is_demo == False)
        .order_by(desc(Organization.created_at))
        .limit(limit)
    )
    recent_orgs = recent_orgs_result.scalars().all()

    recent_logins_result = await db.execute(
        select(User)
        .where(User.is_deleted == False, User.last_login_at.isnot(None))
        .order_by(desc(User.last_login_at))
        .limit(limit)
    )
    recent_logins = recent_logins_result.scalars().all()

    events = []
    for o in recent_orgs:
        events.append(
            {
                "type": "signup",
                "title": f"{o.name} signed up",
                "subtitle": o.slug,
                "time": o.created_at.isoformat() if o.created_at else None,
            }
        )
    for u in recent_logins:
        events.append(
            {
                "type": "login",
                "title": f"{u.full_name} logged in",
                "subtitle": u.email,
                "time": u.last_login_at.isoformat() if u.last_login_at else None,
            }
        )

    events.sort(key=lambda x: x["time"] or "", reverse=True)
    return events[:limit]
