from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from datetime import datetime, timezone, date, timedelta
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.pharma.models.pharma import (
    BatchLot,
    DrugFormula,
    QualityCheck,
    RecallRecord,
    ColdChainLog,
)

router = APIRouter()


# ── Serializers ───────────────────────────────────────────────────────────────


def _batch_dict(b: BatchLot) -> dict:
    today = date.today()
    days_left = (b.expiry_date - today).days if b.expiry_date else None
    return {
        "id": str(b.id),
        "batch_number": b.batch_number,
        "product_id": str(b.product_id) if b.product_id else None,
        "product_name": b.product_name,
        "category": b.category,
        "quantity": b.quantity,
        "remaining_quantity": b.remaining_quantity,
        "unit": b.unit,
        "manufacture_date": b.manufacture_date.isoformat() if b.manufacture_date else None,
        "expiry_date": b.expiry_date.isoformat() if b.expiry_date else None,
        "supplier_id": str(b.supplier_id) if b.supplier_id else None,
        "purchase_price": b.purchase_price,
        "sale_price": b.sale_price,
        "location": b.location,
        "temperature_requirement": b.temperature_requirement,
        "status": b.status,
        "days_left": days_left,
        "created_at": b.created_at.isoformat() if b.created_at else None,
    }


def _formula_dict(f: DrugFormula) -> dict:
    return {
        "id": str(f.id),
        "product_name": f.product_name,
        "generic_name": f.generic_name,
        "drap_registration": f.drap_registration,
        "strength": f.strength,
        "form": f.form,
        "composition": f.composition,
        "storage_conditions": f.storage_conditions,
        "manufacturer": f.manufacturer,
        "is_controlled": f.is_controlled,
        "notes": f.notes,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


def _qc_dict(q: QualityCheck) -> dict:
    return {
        "id": str(q.id),
        "batch_lot_id": str(q.batch_lot_id),
        "batch_number": q.batch_number,
        "product_name": q.product_name,
        "check_date": q.check_date.isoformat() if q.check_date else None,
        "checked_by": q.checked_by,
        "parameters": q.parameters,
        "result": q.result,
        "remarks": q.remarks,
        "action_taken": q.action_taken,
        "created_at": q.created_at.isoformat() if q.created_at else None,
    }


def _recall_dict(r: RecallRecord) -> dict:
    return {
        "id": str(r.id),
        "batch_lot_id": str(r.batch_lot_id),
        "batch_number": r.batch_number,
        "product_name": r.product_name,
        "recall_date": r.recall_date.isoformat() if r.recall_date else None,
        "reason": r.reason,
        "quantity_recalled": r.quantity_recalled,
        "quantity_returned": r.quantity_returned,
        "status": r.status,
        "initiated_by": r.initiated_by,
        "notes": r.notes,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def _cold_dict(c: ColdChainLog) -> dict:
    return {
        "id": str(c.id),
        "batch_lot_id": str(c.batch_lot_id),
        "batch_number": c.batch_number,
        "product_name": c.product_name,
        "recorded_at": c.recorded_at.isoformat() if c.recorded_at else None,
        "temperature_celsius": c.temperature_celsius,
        "humidity_percent": c.humidity_percent,
        "location": c.location,
        "status": c.status,
        "notes": c.notes,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    today = date.today()
    d30 = today + timedelta(days=30)
    today + timedelta(days=60)
    d90 = today + timedelta(days=90)

    total_batches = await db.scalar(
        select(func.count(BatchLot.id)).where(
            BatchLot.organization_id == org_id,
            BatchLot.deleted_at.is_(None),
        )
    )
    expiring_30 = await db.scalar(
        select(func.count(BatchLot.id)).where(
            BatchLot.organization_id == org_id,
            BatchLot.deleted_at.is_(None),
            BatchLot.expiry_date <= d30,
            BatchLot.expiry_date >= today,
            BatchLot.status == "active",
        )
    )
    expiring_90 = await db.scalar(
        select(func.count(BatchLot.id)).where(
            BatchLot.organization_id == org_id,
            BatchLot.deleted_at.is_(None),
            BatchLot.expiry_date <= d90,
            BatchLot.expiry_date >= today,
            BatchLot.status == "active",
        )
    )
    active_recalls = await db.scalar(
        select(func.count(RecallRecord.id)).where(
            RecallRecord.organization_id == org_id,
            RecallRecord.deleted_at.is_(None),
            RecallRecord.status.in_(["initiated", "in_progress"]),
        )
    )
    controlled_count = await db.scalar(
        select(func.count(DrugFormula.id)).where(
            DrugFormula.organization_id == org_id,
            DrugFormula.deleted_at.is_(None),
            DrugFormula.is_controlled.is_(True),
        )
    )

    # Expiry timeline
    expiring_result = await db.execute(
        select(BatchLot)
        .where(
            BatchLot.organization_id == org_id,
            BatchLot.deleted_at.is_(None),
            BatchLot.expiry_date <= d90,
            BatchLot.expiry_date >= today,
            BatchLot.status == "active",
        )
        .order_by(BatchLot.expiry_date)
    )
    expiring_items = [_batch_dict(b) for b in expiring_result.scalars().all()]

    # Recent QC
    qc_result = await db.execute(
        select(QualityCheck)
        .where(
            QualityCheck.organization_id == org_id,
            QualityCheck.deleted_at.is_(None),
        )
        .order_by(QualityCheck.created_at.desc())
        .limit(10)
    )
    recent_qc = [_qc_dict(q) for q in qc_result.scalars().all()]

    return {
        "total_batches": total_batches or 0,
        "expiring_30": expiring_30 or 0,
        "expiring_90": expiring_90 or 0,
        "active_recalls": active_recalls or 0,
        "controlled_substances": controlled_count or 0,
        "expiring_items": expiring_items,
        "recent_qc": recent_qc,
    }


# ── Batch Lots ────────────────────────────────────────────────────────────────


@router.get("/batches")
async def list_batches(
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    q = select(BatchLot).where(
        BatchLot.organization_id == org_id,
        BatchLot.deleted_at.is_(None),
    )
    if status:
        q = q.where(BatchLot.status == status)
    q = q.order_by(BatchLot.expiry_date.asc())
    result = await db.execute(q)
    return [_batch_dict(b) for b in result.scalars().all()]


@router.get("/batches/expiring-soon")
async def expiring_soon(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    today = date.today()
    d90 = today + timedelta(days=90)
    result = await db.execute(
        select(BatchLot)
        .where(
            BatchLot.organization_id == org_id,
            BatchLot.deleted_at.is_(None),
            BatchLot.expiry_date <= d90,
            BatchLot.expiry_date >= today,
            BatchLot.status == "active",
        )
        .order_by(BatchLot.expiry_date.asc())
    )
    batches = [_batch_dict(b) for b in result.scalars().all()]
    return {
        "critical": [b for b in batches if (b["days_left"] or 999) <= 30],
        "warning": [b for b in batches if 30 < (b["days_left"] or 999) <= 60],
        "caution": [b for b in batches if 60 < (b["days_left"] or 999) <= 90],
    }


@router.post("/batches")
async def create_batch(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    b = BatchLot(
        organization_id=org_id,
        batch_number=data["batch_number"],
        product_name=data["product_name"],
        category=data.get("category", "tablet"),
        quantity=float(data.get("quantity", 0)),
        remaining_quantity=float(data.get("remaining_quantity", data.get("quantity", 0))),
        unit=data.get("unit", "units"),
        manufacture_date=date.fromisoformat(data["manufacture_date"]),
        expiry_date=date.fromisoformat(data["expiry_date"]),
        purchase_price=float(data.get("purchase_price", 0)),
        sale_price=float(data.get("sale_price", 0)),
        location=data.get("location"),
        temperature_requirement=data.get("temperature_requirement"),
        status=data.get("status", "active"),
    )
    if data.get("product_id"):
        b.product_id = uuid.UUID(data["product_id"])
    if data.get("supplier_id"):
        b.supplier_id = uuid.UUID(data["supplier_id"])
    db.add(b)
    await db.commit()
    await db.refresh(b)
    return _batch_dict(b)


@router.get("/batches/{batch_id}")
async def get_batch(
    batch_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(BatchLot).where(
            BatchLot.id == batch_id, BatchLot.organization_id == org_id, BatchLot.deleted_at.is_(None)
        )
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail="Batch not found")
    return _batch_dict(b)


@router.put("/batches/{batch_id}")
async def update_batch(
    batch_id: uuid.UUID,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(BatchLot).where(
            BatchLot.id == batch_id, BatchLot.organization_id == org_id, BatchLot.deleted_at.is_(None)
        )
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail="Batch not found")
    for field in ["batch_number", "product_name", "category", "unit", "location", "temperature_requirement", "status"]:
        if field in data:
            setattr(b, field, data[field])
    for field in ["quantity", "remaining_quantity", "purchase_price", "sale_price"]:
        if field in data:
            setattr(b, field, float(data[field]))
    if "manufacture_date" in data:
        b.manufacture_date = date.fromisoformat(data["manufacture_date"])
    if "expiry_date" in data:
        b.expiry_date = date.fromisoformat(data["expiry_date"])
    await db.commit()
    await db.refresh(b)
    return _batch_dict(b)


@router.post("/batches/{batch_id}/recall")
async def initiate_recall(
    batch_id: uuid.UUID,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(BatchLot).where(
            BatchLot.id == batch_id, BatchLot.organization_id == org_id, BatchLot.deleted_at.is_(None)
        )
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail="Batch not found")
    b.status = "recalled"
    recall = RecallRecord(
        organization_id=org_id,
        batch_lot_id=batch_id,
        batch_number=b.batch_number,
        product_name=b.product_name,
        recall_date=date.today(),
        reason=data.get("reason", ""),
        quantity_recalled=float(data.get("quantity_recalled", b.remaining_quantity)),
        quantity_returned=0.0,
        status="initiated",
        initiated_by=data.get("initiated_by", current_user.email or ""),
        notes=data.get("notes"),
    )
    db.add(recall)
    await db.commit()
    await db.refresh(recall)
    return _recall_dict(recall)


# ── Drug Formulas ─────────────────────────────────────────────────────────────


@router.get("/formulas")
async def list_formulas(
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    q = select(DrugFormula).where(
        DrugFormula.organization_id == org_id,
        DrugFormula.deleted_at.is_(None),
    )
    if search:
        q = q.where(
            or_(
                DrugFormula.generic_name.ilike(f"%{search}%"),
                DrugFormula.drap_registration.ilike(f"%{search}%"),
                DrugFormula.product_name.ilike(f"%{search}%"),
            )
        )
    q = q.order_by(DrugFormula.product_name)
    result = await db.execute(q)
    return [_formula_dict(f) for f in result.scalars().all()]


@router.post("/formulas")
async def create_formula(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    f = DrugFormula(
        organization_id=org_id,
        product_name=data["product_name"],
        generic_name=data["generic_name"],
        drap_registration=data.get("drap_registration"),
        strength=data["strength"],
        form=data["form"],
        composition=data.get("composition", ""),
        storage_conditions=data.get("storage_conditions"),
        manufacturer=data.get("manufacturer"),
        is_controlled=bool(data.get("is_controlled", False)),
        notes=data.get("notes"),
    )
    db.add(f)
    await db.commit()
    await db.refresh(f)
    return _formula_dict(f)


@router.get("/formulas/{formula_id}")
async def get_formula(
    formula_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(DrugFormula).where(
            DrugFormula.id == formula_id, DrugFormula.organization_id == org_id, DrugFormula.deleted_at.is_(None)
        )
    )
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="Formula not found")
    return _formula_dict(f)


@router.put("/formulas/{formula_id}")
async def update_formula(
    formula_id: uuid.UUID,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(DrugFormula).where(
            DrugFormula.id == formula_id, DrugFormula.organization_id == org_id, DrugFormula.deleted_at.is_(None)
        )
    )
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="Formula not found")
    for field in [
        "product_name",
        "generic_name",
        "drap_registration",
        "strength",
        "form",
        "composition",
        "storage_conditions",
        "manufacturer",
        "notes",
    ]:
        if field in data:
            setattr(f, field, data[field])
    if "is_controlled" in data:
        f.is_controlled = bool(data["is_controlled"])
    await db.commit()
    await db.refresh(f)
    return _formula_dict(f)


# ── Quality Checks ────────────────────────────────────────────────────────────


@router.get("/quality-checks")
async def list_qc(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(QualityCheck)
        .where(
            QualityCheck.organization_id == org_id,
            QualityCheck.deleted_at.is_(None),
        )
        .order_by(QualityCheck.check_date.desc())
    )
    return [_qc_dict(q) for q in result.scalars().all()]


@router.post("/quality-checks")
async def create_qc(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    q = QualityCheck(
        organization_id=org_id,
        batch_lot_id=uuid.UUID(data["batch_lot_id"]),
        check_date=date.fromisoformat(data["check_date"]),
        checked_by=data["checked_by"],
        parameters=data.get("parameters", "{}"),
        result=data["result"],
        remarks=data.get("remarks"),
        action_taken=data.get("action_taken"),
        batch_number=data.get("batch_number"),
        product_name=data.get("product_name"),
    )
    db.add(q)
    await db.commit()
    await db.refresh(q)
    return _qc_dict(q)


# ── Recalls ───────────────────────────────────────────────────────────────────


@router.get("/recalls")
async def list_recalls(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(RecallRecord)
        .where(
            RecallRecord.organization_id == org_id,
            RecallRecord.deleted_at.is_(None),
        )
        .order_by(RecallRecord.recall_date.desc())
    )
    return [_recall_dict(r) for r in result.scalars().all()]


@router.put("/recalls/{recall_id}")
async def update_recall(
    recall_id: uuid.UUID,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(RecallRecord).where(
            RecallRecord.id == recall_id, RecallRecord.organization_id == org_id, RecallRecord.deleted_at.is_(None)
        )
    )
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="Recall not found")
    for field in ["status", "notes", "reason"]:
        if field in data:
            setattr(r, field, data[field])
    if "quantity_returned" in data:
        r.quantity_returned = float(data["quantity_returned"])
    await db.commit()
    await db.refresh(r)
    return _recall_dict(r)


# ── Cold Chain ────────────────────────────────────────────────────────────────


@router.get("/cold-chain")
async def list_cold_chain(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    result = await db.execute(
        select(ColdChainLog)
        .where(
            ColdChainLog.organization_id == org_id,
            ColdChainLog.deleted_at.is_(None),
        )
        .order_by(ColdChainLog.recorded_at.desc())
        .limit(100)
    )
    return [_cold_dict(c) for c in result.scalars().all()]


@router.post("/cold-chain")
async def create_cold_chain(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    recorded_at = datetime.fromisoformat(data["recorded_at"]) if data.get("recorded_at") else datetime.now(timezone.utc)
    c = ColdChainLog(
        organization_id=org_id,
        batch_lot_id=uuid.UUID(data["batch_lot_id"]),
        recorded_at=recorded_at,
        temperature_celsius=float(data["temperature_celsius"]),
        humidity_percent=float(data["humidity_percent"]) if data.get("humidity_percent") is not None else None,
        location=data["location"],
        status=data.get("status", "normal"),
        notes=data.get("notes"),
        batch_number=data.get("batch_number"),
        product_name=data.get("product_name"),
    )
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return _cold_dict(c)


# ── Reports ───────────────────────────────────────────────────────────────────


@router.get("/reports/expiry")
async def expiry_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id
    date.today()
    result = await db.execute(
        select(BatchLot)
        .where(
            BatchLot.organization_id == org_id,
            BatchLot.deleted_at.is_(None),
            BatchLot.status == "active",
        )
        .order_by(BatchLot.expiry_date.asc())
    )
    batches = result.scalars().all()
    by_month: dict[str, list] = {}
    for b in batches:
        if b.expiry_date:
            key = b.expiry_date.strftime("%Y-%m")
            if key not in by_month:
                by_month[key] = []
            by_month[key].append(_batch_dict(b))
    return {"by_month": by_month, "total": len(batches)}
