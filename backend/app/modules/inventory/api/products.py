from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.inventory.services.product_service import ProductService
from app.modules.inventory.schemas.product import (
    ProductCreate,
    ProductUpdate,
    ProductResponse,
    ProductListResponse,
    CategoryCreate,
    CategoryResponse,
)
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("/categories", response_model=list[CategoryResponse])
async def list_categories(
    current_user: User = Depends(require_permissions(Permission.VIEW_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    return await service.list_categories()


@router.post("/categories", response_model=CategoryResponse, status_code=201)
async def create_category(
    data: CategoryCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    return await service.create_category(data)


@router.get("")
async def list_products(
    params: PaginationParams = Depends(),
    category_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    result = await service.list_products(params, category_id)
    return {
        "items": [ProductListResponse.model_validate(p).model_dump() for p in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=ProductResponse, status_code=201)
async def create_product(
    data: ProductCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    return await service.create_product(data)


@router.get("/by-barcode/{barcode}", response_model=ProductResponse)
async def get_by_barcode(
    barcode: str,
    current_user: User = Depends(require_permissions(Permission.VIEW_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    return await service.get_by_barcode(barcode)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(
    product_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    return await service.get_product(product_id)


@router.patch("/{product_id}", response_model=ProductResponse)
@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: uuid.UUID,
    data: ProductUpdate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    return await service.update_product(product_id, data)


@router.delete("/{product_id}", status_code=204)
async def delete_product(
    product_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRODUCTS)),
    db: AsyncSession = Depends(get_db),
):
    service = ProductService(db, current_user.organization_id)
    await service.delete_product(product_id)
