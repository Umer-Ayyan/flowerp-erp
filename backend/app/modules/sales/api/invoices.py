from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization
from app.modules.sales.services.invoice_service import InvoiceService
from app.modules.sales.schemas.invoice import InvoiceCreate, InvoiceResponse, InvoiceListResponse
from app.modules.sales.models.invoice import InvoiceStatus
from app.shared.utils import PaginationParams
from app.shared.utils.pdf import generate_invoice_pdf

router = APIRouter()


@router.get("")
async def list_invoices(
    params: PaginationParams = Depends(),
    status: Optional[InvoiceStatus] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_SALES)),
    db: AsyncSession = Depends(get_db),
):
    service = InvoiceService(db, current_user.organization_id)
    result = await service.list(params, status)
    return {
        "items": [
            {
                "id": i.id,
                "number": i.number,
                "customer_id": i.customer_id,
                "customer_name": i.customer.name if i.customer else None,
                "status": i.status,
                "invoice_date": i.invoice_date,
                "due_date": i.due_date,
                "total_amount": float(i.total_amount),
                "paid_amount": float(i.paid_amount),
                "balance_due": float(i.balance_due),
                "created_at": i.created_at,
            }
            for i in result.items
        ],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=InvoiceResponse, status_code=201)
async def create_invoice(
    data: InvoiceCreate,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = InvoiceService(db, current_user.organization_id)
    invoice = await service.create(data, current_user.id)
    return InvoiceResponse.model_validate(invoice)


@router.post("/from-order/{order_id}", response_model=InvoiceResponse, status_code=201)
async def create_invoice_from_order(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = InvoiceService(db, current_user.organization_id)
    invoice = await service.create_from_order(order_id, current_user.id)
    return InvoiceResponse.model_validate(invoice)


@router.get("/{invoice_id}")
async def get_invoice(
    invoice_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_SALES)),
    db: AsyncSession = Depends(get_db),
):
    service = InvoiceService(db, current_user.organization_id)
    inv = await service.get(invoice_id)
    return {
        "id": inv.id,
        "number": inv.number,
        "order_id": inv.order_id,
        "customer_id": inv.customer_id,
        "customer_name": inv.customer.name if inv.customer else None,
        "customer": {
            "name": inv.customer.name if inv.customer else None,
            "payment_terms_days": getattr(inv.customer, "payment_terms_days", 30),
        } if inv.customer else None,
        "status": inv.status,
        "invoice_date": inv.invoice_date,
        "due_date": inv.due_date,
        "subtotal": float(inv.subtotal),
        "discount_amount": float(inv.discount_amount),
        "tax_amount": float(inv.tax_amount),
        "freight_charges": float(inv.freight_charges),
        "total_amount": float(inv.total_amount),
        "paid_amount": float(inv.paid_amount),
        "balance_due": float(inv.balance_due),
        "currency": inv.currency,
        "notes": inv.notes,
        "terms": inv.terms,
        "created_at": inv.created_at,
        "updated_at": inv.updated_at,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "description": item.description or (item.product.name if item.product else ""),
                "quantity": float(item.quantity),
                "unit_price": float(item.unit_price),
                "discount_percent": float(item.discount_percent),
                "discount_amount": float(item.discount_amount),
                "tax_percent": float(item.tax_percent),
                "tax_amount": float(item.tax_amount),
                "line_total": float(item.line_total),
                "product": {"name": item.product.name, "sku": item.product.sku} if item.product else None,
            }
            for item in inv.items
        ],
    }


@router.get("/{invoice_id}/pdf")
async def download_invoice_pdf(
    invoice_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_SALES)),
    db: AsyncSession = Depends(get_db),
):
    service = InvoiceService(db, current_user.organization_id)
    invoice = await service.get(invoice_id)

    org_result = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = org_result.scalar_one()

    org_data = {
        "name": org.name,
        "address": org.address if hasattr(org, "address") else "",
        "city": org.city if hasattr(org, "city") else "",
        "tax_number": org.tax_number if hasattr(org, "tax_number") else "",
        "phone": org.phone if hasattr(org, "phone") else "",
    }

    invoice_data = {
        "number": invoice.number,
        "invoice_date": str(invoice.invoice_date),
        "due_date": str(invoice.due_date) if invoice.due_date else "",
        "customer_name": invoice.customer.name if invoice.customer else "",
        "customer_address": getattr(invoice.customer, "address", "") or "",
        "customer_ntn": getattr(invoice.customer, "tax_number", "") or "",
        "notes": invoice.notes,
        "subtotal": float(invoice.subtotal),
        "discount_amount": float(invoice.discount_amount),
        "tax_amount": float(invoice.tax_amount),
        "freight_charges": float(invoice.freight_charges) if invoice.freight_charges else 0,
        "total_amount": float(invoice.total_amount),
        "paid_amount": float(invoice.paid_amount),
        "balance_due": float(invoice.balance_due),
        "items": [
            {
                "description": item.description or (item.product.name if item.product else ""),
                "quantity": float(item.quantity),
                "unit_price": float(item.unit_price),
                "discount_percent": float(item.discount_percent) if item.discount_percent else 0,
                "tax_percent": float(item.tax_percent) if item.tax_percent else 0,
                "line_total": float(item.line_total),
            }
            for item in invoice.items
        ],
    }

    pdf_bytes = generate_invoice_pdf(invoice_data, org_data)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="invoice-{invoice.number}.pdf"'},
    )


@router.post("/{invoice_id}/cancel")
async def cancel_invoice(
    invoice_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = InvoiceService(db, current_user.organization_id)
    invoice = await service.cancel(invoice_id)
    return {"status": invoice.status}
