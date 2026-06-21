"""Billing & subscription payment API — manual payment verification flow (Easypaisa / Bank Transfer)."""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel as PydanticModel
from typing import Optional
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization, OrganizationStatus, SubscriptionPlan
from app.modules.auth.models.payment_request import PaymentRequest, PaymentRequestStatus

router = APIRouter()

# ── Plan config ───────────────────────────────────────────────────────────────

PLAN_CONFIG = {
    "starter": {
        "plan": SubscriptionPlan.STARTER,
        "max_users": 10,
        "max_warehouses": 5,
        "amount": 4999,
    },
    "business": {
        "plan": SubscriptionPlan.GROWTH,  # maps to GROWTH enum
        "max_users": 25,
        "max_warehouses": 999,
        "amount": 12999,
    },
    "enterprise": {
        "plan": SubscriptionPlan.ENTERPRISE,
        "max_users": 9999,
        "max_warehouses": 9999,
        "amount": 24999,
    },
}


# ── User-facing billing endpoints ─────────────────────────────────────────────

class PaymentRequestBody(PydanticModel):
    plan: str
    amount: float
    payment_method: str  # easypaisa / bank_transfer
    transaction_id: str
    notes: Optional[str] = None


@router.post("/billing/payment-request")
async def submit_payment_request(
    body: PaymentRequestBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Submit manual payment proof for plan upgrade."""
    if body.plan not in PLAN_CONFIG:
        raise HTTPException(status_code=400, detail=f"Invalid plan: {body.plan}. Must be starter, business, or enterprise.")

    if body.payment_method not in ("easypaisa", "bank_transfer"):
        raise HTTPException(status_code=400, detail="payment_method must be 'easypaisa' or 'bank_transfer'")

    if not body.transaction_id or len(body.transaction_id.strip()) < 4:
        raise HTTPException(status_code=400, detail="transaction_id is required")

    # Check for duplicate pending request for same org + transaction_id
    existing = (await db.execute(
        select(PaymentRequest).where(
            PaymentRequest.organization_id == current_user.organization_id,
            PaymentRequest.transaction_id == body.transaction_id.strip(),
            PaymentRequest.status == PaymentRequestStatus.PENDING,
        )
    )).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="A pending request with this transaction ID already exists.")

    pr = PaymentRequest(
        organization_id=current_user.organization_id,
        plan=body.plan,
        amount=body.amount,
        payment_method=body.payment_method,
        transaction_id=body.transaction_id.strip(),
        notes=body.notes,
        status=PaymentRequestStatus.PENDING,
    )
    db.add(pr)
    await db.commit()
    await db.refresh(pr)

    return {
        "success": True,
        "id": str(pr.id),
        "message": "Payment submitted! We'll activate your plan within 15 minutes via WhatsApp.",
    }


@router.get("/billing/status")
async def get_billing_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current plan, trial info and payment history for the current org."""
    org_result = await db.execute(
        select(Organization).where(Organization.id == current_user.organization_id)
    )
    org = org_result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    # Payment history
    prs_result = await db.execute(
        select(PaymentRequest)
        .where(PaymentRequest.organization_id == current_user.organization_id)
        .order_by(desc(PaymentRequest.created_at))
        .limit(20)
    )
    payment_requests = prs_result.scalars().all()

    now = datetime.now(timezone.utc)
    sub_days_left: Optional[int] = None
    if org.subscription_ends_at:
        delta = org.subscription_ends_at.replace(tzinfo=timezone.utc) - now
        sub_days_left = max(0, delta.days)

    return {
        "plan": org.plan,
        "status": org.status,
        "max_users": org.max_users,
        "max_warehouses": org.max_warehouses,
        "trial_ends_at": org.trial_ends_at.isoformat() if org.trial_ends_at else None,
        "trial_days_left": org.trial_days_left,
        "is_trial_expired": org.is_trial_expired,
        "subscription_ends_at": org.subscription_ends_at.isoformat() if org.subscription_ends_at else None,
        "subscription_days_left": sub_days_left,
        "payment_requests": [
            {
                "id": str(pr.id),
                "plan": pr.plan,
                "amount": pr.amount,
                "payment_method": pr.payment_method,
                "transaction_id": pr.transaction_id,
                "notes": pr.notes,
                "status": pr.status,
                "rejection_reason": pr.rejection_reason,
                "reviewed_at": pr.reviewed_at.isoformat() if pr.reviewed_at else None,
                "created_at": pr.created_at.isoformat() if pr.created_at else None,
            }
            for pr in payment_requests
        ],
    }


# ── Superadmin payment-request management ─────────────────────────────────────

def require_superadmin(
    request: Request,
    current_user: User = Depends(get_current_user),
) -> User:
    from app.core.config import settings
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Forbidden")
    if settings.PLATFORM_ADMIN_EMAIL and \
       current_user.email.lower() != settings.PLATFORM_ADMIN_EMAIL.lower():
        raise HTTPException(status_code=403, detail="Forbidden")
    if settings.PLATFORM_ADMIN_SECRET:
        provided = request.headers.get("X-Admin-Secret", "")
        if provided != settings.PLATFORM_ADMIN_SECRET:
            raise HTTPException(status_code=403, detail="Forbidden")
    return current_user


@router.get("/admin/payment-requests")
async def list_payment_requests(
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
    status: Optional[str] = None,
):
    """List all payment requests with org info. Superadmin only."""
    query = select(PaymentRequest).where(PaymentRequest.is_deleted == False)
    if status and status in [s.value for s in PaymentRequestStatus]:
        query = query.where(PaymentRequest.status == PaymentRequestStatus(status))
    query = query.order_by(desc(PaymentRequest.created_at))

    result = await db.execute(query)
    prs = result.scalars().all()

    items = []
    for pr in prs:
        org_result = await db.execute(
            select(Organization).where(Organization.id == pr.organization_id)
        )
        org = org_result.scalar_one_or_none()
        items.append({
            "id": str(pr.id),
            "organization_id": str(pr.organization_id),
            "org_name": org.name if org else "—",
            "org_email": org.email if org else "—",
            "plan": pr.plan,
            "amount": pr.amount,
            "payment_method": pr.payment_method,
            "transaction_id": pr.transaction_id,
            "notes": pr.notes,
            "screenshot_url": pr.screenshot_url,
            "status": pr.status,
            "reviewed_by": pr.reviewed_by,
            "reviewed_at": pr.reviewed_at.isoformat() if pr.reviewed_at else None,
            "rejection_reason": pr.rejection_reason,
            "created_at": pr.created_at.isoformat() if pr.created_at else None,
        })

    pending_count = sum(1 for i in items if i["status"] == PaymentRequestStatus.PENDING)
    return {"items": items, "total": len(items), "pending_count": pending_count}


@router.post("/admin/payment-requests/{request_id}/approve")
async def approve_payment_request(
    request_id: uuid.UUID,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    """Approve a payment request — upgrades org plan immediately."""
    pr_result = await db.execute(
        select(PaymentRequest).where(PaymentRequest.id == request_id)
    )
    pr = pr_result.scalar_one_or_none()
    if not pr:
        raise HTTPException(status_code=404, detail="Payment request not found")
    if pr.status != PaymentRequestStatus.PENDING:
        raise HTTPException(status_code=400, detail=f"Request is already {pr.status}")

    org_result = await db.execute(
        select(Organization).where(Organization.id == pr.organization_id)
    )
    org = org_result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    plan_cfg = PLAN_CONFIG.get(pr.plan)
    if not plan_cfg:
        raise HTTPException(status_code=400, detail=f"Unknown plan: {pr.plan}")

    now = datetime.now(timezone.utc)

    # Update org
    org.plan = plan_cfg["plan"]
    org.status = OrganizationStatus.ACTIVE
    org.max_users = plan_cfg["max_users"]
    org.max_warehouses = plan_cfg["max_warehouses"]
    org.subscription_ends_at = now + timedelta(days=30)

    # Mark request approved
    pr.status = PaymentRequestStatus.APPROVED
    pr.reviewed_by = current_user.email
    pr.reviewed_at = now

    await db.commit()

    return {
        "success": True,
        "message": f"Plan upgraded to {pr.plan}. Subscription active until {org.subscription_ends_at.isoformat()}",
    }


class RejectBody(PydanticModel):
    reason: str


@router.post("/admin/payment-requests/{request_id}/reject")
async def reject_payment_request(
    request_id: uuid.UUID,
    body: RejectBody,
    current_user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
):
    """Reject a payment request with a reason."""
    pr_result = await db.execute(
        select(PaymentRequest).where(PaymentRequest.id == request_id)
    )
    pr = pr_result.scalar_one_or_none()
    if not pr:
        raise HTTPException(status_code=404, detail="Payment request not found")
    if pr.status != PaymentRequestStatus.PENDING:
        raise HTTPException(status_code=400, detail=f"Request is already {pr.status}")

    now = datetime.now(timezone.utc)
    pr.status = PaymentRequestStatus.REJECTED
    pr.rejection_reason = body.reason
    pr.reviewed_by = current_user.email
    pr.reviewed_at = now

    await db.commit()
    return {"success": True, "message": "Payment request rejected."}
