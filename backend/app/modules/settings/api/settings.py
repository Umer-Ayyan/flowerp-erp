"""Settings API — Currency, Data Import, Audit Log."""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from pydantic import BaseModel
from typing import Optional, List
import uuid, csv, io, json
from datetime import datetime

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization, OrganizationSettings

router = APIRouter()


# ── Currency ──────────────────────────────────────────────────────────────────

class CurrencyRate(BaseModel):
    code: str
    name: str
    rate: float


class CurrencySettingsPayload(BaseModel):
    base_currency: str
    rates: List[CurrencyRate] = []


@router.get("/settings/currency")
async def get_currency_settings(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_res = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = org_res.scalar_one_or_none()
    if not org:
        raise HTTPException(404, "Organization not found")

    settings_res = await db.execute(
        select(OrganizationSettings).where(OrganizationSettings.organization_id == org.id)
    )
    settings = settings_res.scalar_one_or_none()
    currency_rates = []
    if settings and settings.extra_config:
        currency_rates = settings.extra_config.get("currency_rates", [])

    return {
        "base_currency": org.currency,
        "rates": currency_rates,
    }


@router.post("/settings/currency")
async def save_currency_settings(
    data: CurrencySettingsPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_res = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = org_res.scalar_one_or_none()
    if not org:
        raise HTTPException(404, "Organization not found")

    org.currency = data.base_currency

    settings_res = await db.execute(
        select(OrganizationSettings).where(OrganizationSettings.organization_id == org.id)
    )
    settings = settings_res.scalar_one_or_none()
    if settings:
        extra = dict(settings.extra_config or {})
        extra["currency_rates"] = [r.model_dump() for r in data.rates]
        settings.extra_config = extra

    await db.commit()
    return {"success": True, "base_currency": data.base_currency, "rates": [r.model_dump() for r in data.rates]}


# ── Data Import ───────────────────────────────────────────────────────────────

@router.post("/settings/import/{import_type}")
async def import_data(
    import_type: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    allowed = {"products", "customers", "suppliers", "employees", "accounts"}
    if import_type not in allowed:
        raise HTTPException(400, f"Invalid import type. Allowed: {', '.join(allowed)}")

    content = await file.read()
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text))
    rows = list(reader)
    if not rows:
        return {"imported": 0, "skipped": 0, "errors": ["File is empty or invalid CSV"]}

    imported = 0
    skipped = 0
    errors = []

    if import_type == "products":
        from app.modules.inventory.models.product import Product
        for i, row in enumerate(rows, 1):
            try:
                name = row.get("name", "").strip()
                if not name:
                    skipped += 1
                    continue
                sku = row.get("sku", "").strip() or f"IMP-{uuid.uuid4().hex[:6].upper()}"
                existing = await db.execute(
                    select(Product).where(Product.sku == sku, Product.organization_id == org_id)
                )
                if existing.scalar_one_or_none():
                    skipped += 1
                    continue
                p = Product(
                    organization_id=org_id,
                    name=name,
                    sku=sku,
                    category=row.get("category", "").strip() or None,
                    unit=row.get("unit", "pcs").strip(),
                    cost_price=float(row.get("cost_price", 0) or 0),
                    sale_price=float(row.get("sale_price", 0) or 0),
                    is_active=True,
                )
                db.add(p)
                imported += 1
            except Exception as e:
                errors.append(f"Row {i}: {str(e)[:80]}")
        await db.commit()

    elif import_type == "customers":
        from app.modules.sales.models.customer import Customer
        for i, row in enumerate(rows, 1):
            try:
                name = row.get("name", "").strip()
                if not name:
                    skipped += 1
                    continue
                c = Customer(
                    organization_id=org_id,
                    name=name,
                    email=row.get("email", "").strip() or None,
                    phone=row.get("phone", "").strip() or None,
                    opening_balance=float(row.get("opening_balance", 0) or 0),
                )
                db.add(c)
                imported += 1
            except Exception as e:
                errors.append(f"Row {i}: {str(e)[:80]}")
        await db.commit()

    elif import_type == "suppliers":
        from app.modules.purchasing.models.vendor import Vendor
        for i, row in enumerate(rows, 1):
            try:
                name = row.get("name", "").strip()
                if not name:
                    skipped += 1
                    continue
                v = Vendor(
                    organization_id=org_id,
                    name=name,
                    email=row.get("email", "").strip() or None,
                    phone=row.get("phone", "").strip() or None,
                    opening_balance=float(row.get("opening_balance", 0) or 0),
                    payment_terms_days=int(row.get("payment_terms_days", 30) or 30),
                )
                db.add(v)
                imported += 1
            except Exception as e:
                errors.append(f"Row {i}: {str(e)[:80]}")
        await db.commit()

    elif import_type == "employees":
        from app.modules.hr.models.employee import Employee
        for i, row in enumerate(rows, 1):
            try:
                name = (row.get("name") or row.get("full_name") or "").strip()
                if not name:
                    skipped += 1
                    continue
                parts = name.split(" ", 1)
                e = Employee(
                    organization_id=org_id,
                    first_name=parts[0],
                    last_name=parts[1] if len(parts) > 1 else "",
                    email=row.get("email", "").strip() or None,
                    phone=row.get("phone", "").strip() or None,
                    basic_salary=float(row.get("basic_salary", 0) or 0),
                )
                db.add(e)
                imported += 1
            except Exception as e:
                errors.append(f"Row {i}: {str(e)[:80]}")
        await db.commit()

    return {
        "imported": imported,
        "skipped": skipped,
        "errors": errors[:20],
        "total_rows": len(rows),
    }


# ── Audit Log ─────────────────────────────────────────────────────────────────

@router.get("/settings/audit-log")
async def get_audit_log(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    module: Optional[str] = None,
    action: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        from app.modules.auth.models.audit_log import AuditLog
        org_id = current_user.organization_id

        q = select(AuditLog).where(
            AuditLog.org_id == org_id,
            AuditLog.is_deleted == False,
        )
        if module:
            q = q.where(AuditLog.module == module)
        if action:
            q = q.where(AuditLog.action == action)

        total_res = await db.execute(select(func.count()).select_from(q.subquery()))
        total = total_res.scalar() or 0

        q = q.order_by(desc(AuditLog.created_at)).offset((page - 1) * page_size).limit(page_size)
        results = await db.execute(q)
        logs = results.scalars().all()

        return {
            "total": total,
            "items": [
                {
                    "id": str(log.id),
                    "timestamp": log.created_at.isoformat() if log.created_at else None,
                    "user": str(log.user_id) if log.user_id else "System",
                    "action": log.action,
                    "module": getattr(log, "module", "System"),
                    "record_id": str(getattr(log, "record_id", "")) if getattr(log, "record_id", None) else "",
                    "details": getattr(log, "description", "") or "",
                    "old_value": getattr(log, "old_value", None),
                    "new_value": getattr(log, "new_value", None),
                }
                for log in logs
            ],
        }
    except Exception:
        return {"total": 0, "items": []}
