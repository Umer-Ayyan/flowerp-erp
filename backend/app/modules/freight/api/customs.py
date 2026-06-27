"""Customs Management API — Declarations, HS Codes, Documents."""

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.freight.models.customs import (
    CustomsDeclaration,
    DeclarationType,
    DeclarationStatus,
    HSCode,
    CustomsDocument,
    DocumentType,
)

router = APIRouter(tags=["Customs"])


def _org(user: User):
    if not user.organization_id:
        raise HTTPException(403, "No organization")
    return user.organization_id


# ── Declarations ─────────────────────────────────────────────────────────────


class DeclarationCreate(BaseModel):
    declaration_no: Optional[str] = None
    declaration_type: DeclarationType
    status: DeclarationStatus = DeclarationStatus.DRAFT
    shipment_ref: Optional[str] = None
    importer_name: Optional[str] = None
    exporter_name: Optional[str] = None
    consignee_name: Optional[str] = None
    country_of_origin: Optional[str] = None
    country_of_destination: Optional[str] = None
    port_of_entry: Optional[str] = None
    hs_codes: Optional[list] = None
    goods_description: Optional[str] = None
    packages: Optional[int] = None
    gross_weight_kg: Optional[float] = None
    customs_value: Optional[float] = None
    duty_amount: Optional[float] = None
    tax_amount: Optional[float] = None
    total_charges: Optional[float] = None
    currency: str = "USD"
    submission_date: Optional[datetime] = None
    clearance_date: Optional[datetime] = None
    notes: Optional[str] = None


def _decl_dict(d: CustomsDeclaration) -> dict:
    return {
        "id": str(d.id),
        "declaration_no": d.declaration_no,
        "declaration_type": d.declaration_type,
        "status": d.status,
        "shipment_ref": d.shipment_ref,
        "importer_name": d.importer_name,
        "exporter_name": d.exporter_name,
        "consignee_name": d.consignee_name,
        "country_of_origin": d.country_of_origin,
        "country_of_destination": d.country_of_destination,
        "port_of_entry": d.port_of_entry,
        "hs_codes": d.hs_codes or [],
        "goods_description": d.goods_description,
        "packages": d.packages,
        "gross_weight_kg": float(d.gross_weight_kg) if d.gross_weight_kg else None,
        "customs_value": float(d.customs_value) if d.customs_value else None,
        "duty_amount": float(d.duty_amount) if d.duty_amount else None,
        "tax_amount": float(d.tax_amount) if d.tax_amount else None,
        "total_charges": float(d.total_charges) if d.total_charges else None,
        "currency": d.currency,
        "submission_date": d.submission_date.isoformat() if d.submission_date else None,
        "clearance_date": d.clearance_date.isoformat() if d.clearance_date else None,
        "notes": d.notes,
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


def _auto_decl_no() -> str:
    import random
    import string

    s = "".join(random.choices(string.digits, k=8))
    return f"CD-{s}"


@router.get("/customs/declarations")
async def list_declarations(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[DeclarationStatus] = None,
    declaration_type: Optional[DeclarationType] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(CustomsDeclaration).where(
        CustomsDeclaration.organization_id == org_id, CustomsDeclaration.is_deleted == False
    )
    if search:
        like = f"%{search}%"
        q = q.where(
            or_(
                CustomsDeclaration.declaration_no.ilike(like),
                CustomsDeclaration.shipment_ref.ilike(like),
                CustomsDeclaration.importer_name.ilike(like),
                CustomsDeclaration.goods_description.ilike(like),
            )
        )
    if status:
        q = q.where(CustomsDeclaration.status == status)
    if declaration_type:
        q = q.where(CustomsDeclaration.declaration_type == declaration_type)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (
            await db.execute(
                q.order_by(CustomsDeclaration.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
            )
        )
        .scalars()
        .all()
    )

    return {"total": total, "page": page, "items": [_decl_dict(d) for d in items]}


@router.post("/customs/declarations", status_code=201)
async def create_declaration(
    data: DeclarationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    decl_no = data.declaration_no or _auto_decl_no()
    d = CustomsDeclaration(
        organization_id=org_id,
        declaration_no=decl_no,
        **{k: v for k, v in data.model_dump().items() if k != "declaration_no"},
    )
    db.add(d)
    await db.commit()
    await db.refresh(d)
    return _decl_dict(d)


@router.patch("/customs/declarations/{decl_id}")
async def update_declaration(
    decl_id: uuid.UUID,
    data: DeclarationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(
        select(CustomsDeclaration).where(CustomsDeclaration.id == decl_id, CustomsDeclaration.organization_id == org_id)
    )
    d = result.scalar_one_or_none()
    if not d:
        raise HTTPException(404, "Declaration not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(d, k, v)
    await db.commit()
    await db.refresh(d)
    return _decl_dict(d)


@router.delete("/customs/declarations/{decl_id}", status_code=204)
async def delete_declaration(
    decl_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(
        select(CustomsDeclaration).where(CustomsDeclaration.id == decl_id, CustomsDeclaration.organization_id == org_id)
    )
    d = result.scalar_one_or_none()
    if not d:
        raise HTTPException(404, "Not found")
    d.is_deleted = True
    await db.commit()


# ── HS Codes ─────────────────────────────────────────────────────────────────


@router.get("/customs/hs-codes")
async def search_hs_codes(
    q: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    # Search global codes + org-specific
    stmt = select(HSCode).where(
        HSCode.is_deleted == False,
        or_(HSCode.organization_id == None, HSCode.organization_id == org_id),  # noqa
    )
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(HSCode.code.ilike(like), HSCode.description.ilike(like)))

    total = (await db.execute(select(func.count()).select_from(stmt.subquery()))).scalar()
    items = (
        (await db.execute(stmt.order_by(HSCode.code).offset((page - 1) * page_size).limit(page_size))).scalars().all()
    )

    return {
        "total": total,
        "items": [
            {
                "id": str(h.id),
                "code": h.code,
                "description": h.description,
                "unit": h.unit,
                "duty_rate": float(h.duty_rate) if h.duty_rate else None,
                "notes": h.notes,
                "is_custom": h.organization_id is not None,
            }
            for h in items
        ],
    }


class HSCodeCreate(BaseModel):
    code: str
    description: str
    unit: Optional[str] = None
    duty_rate: Optional[float] = None
    notes: Optional[str] = None


@router.post("/customs/hs-codes", status_code=201)
async def create_hs_code(
    data: HSCodeCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    h = HSCode(organization_id=org_id, **data.model_dump())
    db.add(h)
    await db.commit()
    await db.refresh(h)
    return {
        "id": str(h.id),
        "code": h.code,
        "description": h.description,
        "unit": h.unit,
        "duty_rate": float(h.duty_rate) if h.duty_rate else None,
        "notes": h.notes,
        "is_custom": True,
    }


# ── Documents ─────────────────────────────────────────────────────────────────


class DocumentCreate(BaseModel):
    name: str
    document_type: DocumentType
    shipment_ref: Optional[str] = None
    declaration_id: Optional[uuid.UUID] = None
    reference_no: Optional[str] = None
    file_url: Optional[str] = None
    notes: Optional[str] = None


def _doc_dict(d: CustomsDocument) -> dict:
    return {
        "id": str(d.id),
        "name": d.name,
        "document_type": d.document_type,
        "shipment_ref": d.shipment_ref,
        "declaration_id": str(d.declaration_id) if d.declaration_id else None,
        "reference_no": d.reference_no,
        "file_url": d.file_url,
        "notes": d.notes,
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


@router.get("/customs/documents")
async def list_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    shipment_ref: Optional[str] = None,
    document_type: Optional[DocumentType] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(CustomsDocument).where(CustomsDocument.organization_id == org_id, CustomsDocument.is_deleted == False)
    if shipment_ref:
        q = q.where(CustomsDocument.shipment_ref == shipment_ref)
    if document_type:
        q = q.where(CustomsDocument.document_type == document_type)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (
            await db.execute(
                q.order_by(CustomsDocument.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
            )
        )
        .scalars()
        .all()
    )
    return {"total": total, "items": [_doc_dict(d) for d in items]}


@router.post("/customs/documents", status_code=201)
async def create_document(
    data: DocumentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    d = CustomsDocument(organization_id=org_id, **data.model_dump())
    db.add(d)
    await db.commit()
    await db.refresh(d)
    return _doc_dict(d)


@router.post("/customs/documents/upload", status_code=201)
async def upload_document(
    file: UploadFile,
    name: str = Form(...),
    document_type: str = Form(...),
    shipment_ref: Optional[str] = Form(None),
    reference_no: Optional[str] = Form(None),
    notes: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a file to Supabase Storage and save document record."""
    from app.core.storage import upload_file

    org_id = _org(current_user)

    if file.size and file.size > 20 * 1024 * 1024:
        raise HTTPException(400, "File too large. Max 20MB.")

    file_bytes = await file.read()
    file_url = await upload_file(file_bytes, file.filename or "document", folder=f"org_{str(org_id)[:8]}")

    d = CustomsDocument(
        organization_id=org_id,
        name=name,
        document_type=document_type,
        shipment_ref=shipment_ref,
        reference_no=reference_no,
        notes=notes,
        file_url=file_url,
    )
    db.add(d)
    await db.commit()
    await db.refresh(d)
    return _doc_dict(d)


@router.delete("/customs/documents/{doc_id}", status_code=204)
async def delete_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(
        select(CustomsDocument).where(CustomsDocument.id == doc_id, CustomsDocument.organization_id == org_id)
    )
    d = result.scalar_one_or_none()
    if not d:
        raise HTTPException(404, "Not found")
    if d.file_url:
        from app.core.storage import delete_file

        await delete_file(d.file_url)
    d.is_deleted = True
    await db.commit()
