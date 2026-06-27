from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional, Any
from datetime import date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.chemical.models.chemical import (
    ChemicalProduct,
    BatchProduction,
    ChemicalOrder,
    RawMaterialStock,
    ChemicalCategory,
    BatchStatus,
    ChemicalOrderStatus,
)

router = APIRouter(prefix="/chemical", tags=["Chemical / Paint"])


# ── Schemas ──────────────────────────────────────────────────────────────────


class ChemicalProductCreate(BaseModel):
    product_code: str
    name: str
    category: ChemicalCategory = ChemicalCategory.PAINT
    unit: str = "ltr"
    cost_price: float = 0
    sale_price: float = 0
    current_stock: float = 0
    min_stock: float = 0
    hazard_class: Optional[str] = None
    storage_temp: Optional[str] = None


class BatchProductionCreate(BaseModel):
    batch_number: str
    product_id: uuid.UUID
    production_date: Optional[date] = None
    quantity_produced: float = 0
    unit: str = "ltr"
    raw_materials_cost: float = 0
    labour_cost: float = 0
    total_cost: float = 0
    status: BatchStatus = BatchStatus.PLANNED
    qc_passed: Optional[bool] = None
    qc_notes: Optional[str] = None


class ChemicalOrderCreate(BaseModel):
    order_number: str
    customer_name: str
    customer_phone: Optional[str] = None
    order_date: Optional[date] = None
    delivery_date: Optional[date] = None
    status: ChemicalOrderStatus = ChemicalOrderStatus.PENDING
    total_amount: float = 0
    items: list[Any] = []


class RawMaterialCreate(BaseModel):
    material_name: str
    supplier: Optional[str] = None
    quantity: float = 0
    unit: str = "kg"
    cost_per_unit: float = 0
    reorder_level: float = 0


# ── Products ─────────────────────────────────────────────────────────────────


@router.get("/products")
async def list_chemical_products(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ChemicalProduct)
        .where(ChemicalProduct.organization_id == current_user.organization_id, ChemicalProduct.is_deleted == False)
        .order_by(ChemicalProduct.name)
    )
    products = result.scalars().all()
    return [
        {
            "id": str(p.id),
            "product_code": p.product_code,
            "name": p.name,
            "category": p.category,
            "unit": p.unit,
            "cost_price": p.cost_price,
            "sale_price": p.sale_price,
            "current_stock": p.current_stock,
            "min_stock": p.min_stock,
            "low_stock": p.current_stock < p.min_stock,
            "hazard_class": p.hazard_class,
            "storage_temp": p.storage_temp,
        }
        for p in products
    ]


@router.post("/products", status_code=201)
async def create_chemical_product(
    body: ChemicalProductCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = ChemicalProduct(organization_id=current_user.organization_id, **body.model_dump())
    db.add(product)
    await db.commit()
    await db.refresh(product)
    return {"id": str(product.id), "product_code": product.product_code}


# ── Batch Production ──────────────────────────────────────────────────────────


@router.get("/production")
async def list_batch_productions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(BatchProduction)
        .where(BatchProduction.organization_id == current_user.organization_id, BatchProduction.is_deleted == False)
        .order_by(BatchProduction.created_at.desc())
    )
    batches = result.scalars().all()
    return [
        {
            "id": str(b.id),
            "batch_number": b.batch_number,
            "product_id": str(b.product_id),
            "production_date": str(b.production_date) if b.production_date else None,
            "quantity_produced": b.quantity_produced,
            "unit": b.unit,
            "raw_materials_cost": b.raw_materials_cost,
            "labour_cost": b.labour_cost,
            "total_cost": b.total_cost,
            "status": b.status,
            "qc_passed": b.qc_passed,
            "qc_notes": b.qc_notes,
        }
        for b in batches
    ]


@router.post("/production", status_code=201)
async def create_batch_production(
    body: BatchProductionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    batch = BatchProduction(organization_id=current_user.organization_id, **body.model_dump())
    db.add(batch)
    await db.commit()
    await db.refresh(batch)
    return {"id": str(batch.id), "batch_number": batch.batch_number}


# ── Orders ────────────────────────────────────────────────────────────────────


@router.get("/orders")
async def list_chemical_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ChemicalOrder)
        .where(ChemicalOrder.organization_id == current_user.organization_id, ChemicalOrder.is_deleted == False)
        .order_by(ChemicalOrder.created_at.desc())
    )
    orders = result.scalars().all()
    return [
        {
            "id": str(o.id),
            "order_number": o.order_number,
            "customer_name": o.customer_name,
            "customer_phone": o.customer_phone,
            "order_date": str(o.order_date) if o.order_date else None,
            "delivery_date": str(o.delivery_date) if o.delivery_date else None,
            "status": o.status,
            "total_amount": o.total_amount,
            "items": o.items,
        }
        for o in orders
    ]


@router.post("/orders", status_code=201)
async def create_chemical_order(
    body: ChemicalOrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = ChemicalOrder(organization_id=current_user.organization_id, **body.model_dump())
    db.add(order)
    await db.commit()
    await db.refresh(order)
    return {"id": str(order.id), "order_number": order.order_number}


# ── Raw Materials ─────────────────────────────────────────────────────────────


@router.get("/raw-materials")
async def list_raw_materials(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(RawMaterialStock)
        .where(RawMaterialStock.organization_id == current_user.organization_id, RawMaterialStock.is_deleted == False)
        .order_by(RawMaterialStock.material_name)
    )
    materials = result.scalars().all()
    return [
        {
            "id": str(m.id),
            "material_name": m.material_name,
            "supplier": m.supplier,
            "quantity": m.quantity,
            "unit": m.unit,
            "cost_per_unit": m.cost_per_unit,
            "reorder_level": m.reorder_level,
            "low_stock": m.quantity < m.reorder_level,
        }
        for m in materials
    ]


@router.post("/raw-materials", status_code=201)
async def create_raw_material(
    body: RawMaterialCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    material = RawMaterialStock(organization_id=current_user.organization_id, **body.model_dump())
    db.add(material)
    await db.commit()
    await db.refresh(material)
    return {"id": str(material.id), "material_name": material.material_name}


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def chemical_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id

    product_count = await db.execute(
        select(func.count())
        .select_from(ChemicalProduct)
        .where(ChemicalProduct.organization_id == org_id, ChemicalProduct.is_deleted == False)
    )

    low_stock = await db.execute(
        select(func.count())
        .select_from(ChemicalProduct)
        .where(
            ChemicalProduct.organization_id == org_id,
            ChemicalProduct.is_deleted == False,
            ChemicalProduct.current_stock < ChemicalProduct.min_stock,
        )
    )

    pending_orders = await db.execute(
        select(func.count())
        .select_from(ChemicalOrder)
        .where(
            ChemicalOrder.organization_id == org_id,
            ChemicalOrder.is_deleted == False,
            ChemicalOrder.status == ChemicalOrderStatus.PENDING,
        )
    )

    active_batches = await db.execute(
        select(func.count())
        .select_from(BatchProduction)
        .where(
            BatchProduction.organization_id == org_id,
            BatchProduction.is_deleted == False,
            BatchProduction.status == BatchStatus.IN_PROGRESS,
        )
    )

    return {
        "total_products": int(product_count.scalar() or 0),
        "low_stock_products": int(low_stock.scalar() or 0),
        "pending_orders": int(pending_orders.scalar() or 0),
        "active_batches": int(active_batches.scalar() or 0),
    }
