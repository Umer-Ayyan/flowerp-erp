from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.manufacturing.models.manufacturing import ManufacturingQualityCheck as QualityCheck, QCStatus

router = APIRouter()


def _qc_dict(q: QualityCheck) -> dict:
    return {
        "id": str(q.id),
        "qc_no": q.qc_no,
        "work_order_id": str(q.work_order_id),
        "product_name": q.product_name,
        "checked_qty": q.checked_qty,
        "passed_qty": q.passed_qty,
        "failed_qty": q.failed_qty,
        "status": q.status,
        "checked_by": q.checked_by,
        "notes": q.notes,
        "parameters": q.parameters,
        "created_at": q.created_at.isoformat() if q.created_at else None,
    }


@router.get("")
async def list_qc(
    status: str | None = None,
    work_order_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(QualityCheck).where(
        QualityCheck.organization_id == current_user.organization_id,
        QualityCheck.is_deleted == False,
    )
    if status:
        q = q.where(QualityCheck.status == status)
    if work_order_id:
        q = q.where(QualityCheck.work_order_id == uuid.UUID(work_order_id))
    q = q.order_by(QualityCheck.created_at.desc())
    result = await db.execute(q)
    return [_qc_dict(qc) for qc in result.scalars().all()]


@router.post("", status_code=201)
async def create_qc(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    count = await db.execute(
        select(func.count()).where(QualityCheck.organization_id == current_user.organization_id)
    )
    n = (count.scalar() or 0) + 1
    qc = QualityCheck(
        organization_id=current_user.organization_id,
        qc_no=payload.get("qc_no") or f"QC-{n:04d}",
        work_order_id=uuid.UUID(payload["work_order_id"]),
        product_name=payload["product_name"],
        checked_qty=float(payload.get("checked_qty", 0)),
        passed_qty=float(payload.get("passed_qty", 0)),
        failed_qty=float(payload.get("failed_qty", 0)),
        status=payload.get("status", QCStatus.PENDING),
        checked_by=payload.get("checked_by"),
        notes=payload.get("notes"),
        parameters=payload.get("parameters", {}),
    )
    db.add(qc)
    await db.commit()
    await db.refresh(qc)
    return _qc_dict(qc)


@router.put("/{qc_id}")
async def update_qc(
    qc_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(QualityCheck).where(
            QualityCheck.id == uuid.UUID(qc_id),
            QualityCheck.organization_id == current_user.organization_id,
        )
    )
    qc = result.scalar_one_or_none()
    if not qc:
        raise HTTPException(404, "QC record not found")
    for field in ["checked_qty", "passed_qty", "failed_qty", "status", "checked_by", "notes", "parameters"]:
        if field in payload:
            setattr(qc, field, payload[field])
    await db.commit()
    await db.refresh(qc)
    return _qc_dict(qc)
