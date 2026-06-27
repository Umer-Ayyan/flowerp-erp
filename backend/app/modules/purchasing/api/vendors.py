from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid
from datetime import date
from typing import Optional

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.purchasing.services.vendor_service import VendorService
from app.modules.purchasing.schemas.vendor import VendorCreate, VendorUpdate, VendorResponse, VendorListResponse
from app.modules.purchasing.models.vendor import Vendor
from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("")
async def list_vendors(
    params: PaginationParams = Depends(),
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    result = await service.list(params)
    return {
        "items": [VendorListResponse.model_validate(v).model_dump() for v in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=VendorResponse, status_code=201)
async def create_vendor(
    data: VendorCreate,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    vendor = await service.create(data)
    return VendorResponse.model_validate(vendor)


@router.get("/{vendor_id}", response_model=VendorResponse)
async def get_vendor(
    vendor_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    vendor = await service.get(vendor_id)
    return VendorResponse.model_validate(vendor)


@router.patch("/{vendor_id}", response_model=VendorResponse)
async def update_vendor(
    vendor_id: uuid.UUID,
    data: VendorUpdate,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    vendor = await service.update(vendor_id, data)
    return VendorResponse.model_validate(vendor)


@router.delete("/{vendor_id}", status_code=204)
async def delete_vendor(
    vendor_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.APPROVE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = VendorService(db, current_user.organization_id)
    await service.delete(vendor_id)


@router.get("/{vendor_id}/ledger")
async def vendor_ledger(
    vendor_id: uuid.UUID,
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    """Vendor ledger — opening balance + all POs + payments + running balance."""
    org_id = current_user.organization_id

    # Get vendor
    v_res = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id, Vendor.organization_id == org_id, Vendor.is_deleted == False)
    )
    vendor = v_res.scalar_one_or_none()
    if not vendor:
        from fastapi import HTTPException

        raise HTTPException(404, "Vendor not found")

    # Get all POs for this vendor (with items + products)
    from sqlalchemy.orm import selectinload

    q = (
        select(PurchaseOrder)
        .options(selectinload(PurchaseOrder.items).selectinload(PurchaseOrderItem.product))
        .where(
            PurchaseOrder.vendor_id == vendor_id,
            PurchaseOrder.organization_id == org_id,
            PurchaseOrder.is_deleted == False,
            PurchaseOrder.status.notin_(["draft", "cancelled"]),
        )
        .order_by(PurchaseOrder.order_date, PurchaseOrder.created_at)
    )

    if date_from:
        q = q.where(PurchaseOrder.order_date >= date_from)
    if date_to:
        q = q.where(PurchaseOrder.order_date <= date_to)

    po_res = await db.execute(q)
    pos = po_res.scalars().all()

    # Build ledger entries with running balance
    opening = float(vendor.opening_balance or 0)
    running = opening
    entries = []

    for po in pos:
        purchase_amount = float(po.total_amount or 0)
        paid = float(po.paid_amount or 0)

        running += purchase_amount
        entries.append(
            {
                "date": po.order_date.isoformat() if po.order_date else None,
                "type": "purchase",
                "ref": po.number,
                "description": f"Purchase Order #{po.number}",
                "debit": purchase_amount,
                "credit": 0,
                "balance": running,
                "status": po.status,
                "items": [
                    {
                        "product_name": (item.product.name if item.product else str(item.product_id)),
                        "qty": float(item.quantity_ordered),
                        "unit_price": float(item.unit_price),
                        "line_total": float(item.line_total),
                    }
                    for item in po.items
                ],
            }
        )

        if paid > 0:
            running -= paid
            entries.append(
                {
                    "date": po.order_date.isoformat() if po.order_date else None,
                    "type": "payment",
                    "ref": po.number,
                    "description": f"Payment against PO#{po.number}",
                    "debit": 0,
                    "credit": paid,
                    "balance": running,
                    "status": None,
                    "items": [],
                }
            )

    total_purchases = sum(e["debit"] for e in entries)
    total_payments = sum(e["credit"] for e in entries)

    return {
        "vendor": {
            "id": str(vendor.id),
            "name": vendor.name,
            "phone": vendor.phone,
            "email": vendor.email,
            "opening_balance": opening,
        },
        "opening_balance": opening,
        "total_purchases": total_purchases,
        "total_payments": total_payments,
        "closing_balance": running,
        "entries": entries,
    }
