from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.restaurant.models.restaurant import MenuCategory, MenuItem

router = APIRouter()


def _cat_dict(c: MenuCategory) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "description": c.description,
        "sort_order": c.sort_order,
        "is_active": c.is_active,
        "color": c.color,
        "item_count": len(c.items) if c.items else 0,
    }


def _item_dict(i: MenuItem) -> dict:
    return {
        "id": str(i.id),
        "category_id": str(i.category_id),
        "name": i.name,
        "description": i.description,
        "price": i.price,
        "cost": i.cost,
        "tax_rate": i.tax_rate,
        "is_available": i.is_available,
        "is_vegetarian": i.is_vegetarian,
        "preparation_time": i.preparation_time,
        "image_url": i.image_url,
        "variants": i.variants or [],
        "allergens": i.allergens,
        "sort_order": i.sort_order,
    }


# ── Categories ────────────────────────────────────────────────────────────────
@router.get("/categories")
async def list_categories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MenuCategory)
        .where(
            MenuCategory.organization_id == current_user.organization_id,
            MenuCategory.is_deleted == False,
        )
        .order_by(MenuCategory.sort_order, MenuCategory.name)
    )
    cats = result.scalars().all()
    for c in cats:
        await db.refresh(c, ["items"])
    return [_cat_dict(c) for c in cats]


@router.post("/categories", status_code=201)
async def create_category(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = MenuCategory(
        organization_id=current_user.organization_id,
        name=payload["name"],
        description=payload.get("description"),
        sort_order=int(payload.get("sort_order", 0)),
        is_active=payload.get("is_active", True),
        color=payload.get("color"),
    )
    db.add(c)
    await db.commit()
    await db.refresh(c, ["items"])
    return _cat_dict(c)


@router.put("/categories/{cat_id}")
async def update_category(
    cat_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MenuCategory).where(
            MenuCategory.id == uuid.UUID(cat_id),
            MenuCategory.organization_id == current_user.organization_id,
        )
    )
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Category not found")
    for field in ["name", "description", "sort_order", "is_active", "color"]:
        if field in payload:
            setattr(c, field, payload[field])
    await db.commit()
    await db.refresh(c, ["items"])
    return _cat_dict(c)


@router.delete("/categories/{cat_id}")
async def delete_category(
    cat_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MenuCategory).where(
            MenuCategory.id == uuid.UUID(cat_id),
            MenuCategory.organization_id == current_user.organization_id,
        )
    )
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Category not found")
    c.is_deleted = True
    await db.commit()
    return {"deleted": True}


# ── Items ─────────────────────────────────────────────────────────────────────
@router.get("/items")
async def list_items(
    category_id: str | None = None,
    available_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(MenuItem).where(
        MenuItem.organization_id == current_user.organization_id,
        MenuItem.is_deleted == False,
    )
    if category_id:
        q = q.where(MenuItem.category_id == uuid.UUID(category_id))
    if available_only:
        q = q.where(MenuItem.is_available)
    q = q.order_by(MenuItem.sort_order, MenuItem.name)
    result = await db.execute(q)
    return [_item_dict(i) for i in result.scalars().all()]


@router.post("/items", status_code=201)
async def create_item(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Resolve category: accept UUID string or plain name (find-or-create)
    category_id_str = payload.get("category_id")
    if category_id_str:
        try:
            resolved_category_id = uuid.UUID(str(category_id_str))
        except (ValueError, AttributeError):
            raise HTTPException(
                status_code=422, detail={"error": "VALIDATION_ERROR", "message": "category_id must be a valid UUID"}
            )
    elif payload.get("category"):
        cat_name = str(payload["category"])
        cat_result = await db.execute(
            select(MenuCategory).where(
                MenuCategory.organization_id == current_user.organization_id,
                MenuCategory.name == cat_name,
            )
        )
        cat = cat_result.scalar_one_or_none()
        if not cat:
            cat = MenuCategory(organization_id=current_user.organization_id, name=cat_name)
            db.add(cat)
            await db.flush()
        resolved_category_id = cat.id
    else:
        raise HTTPException(
            status_code=422, detail={"error": "VALIDATION_ERROR", "message": "category_id or category name is required"}
        )

    if not payload.get("name"):
        raise HTTPException(status_code=422, detail={"error": "VALIDATION_ERROR", "message": "name is required"})
    if payload.get("price") is None:
        raise HTTPException(status_code=422, detail={"error": "VALIDATION_ERROR", "message": "price is required"})

    item = MenuItem(
        organization_id=current_user.organization_id,
        category_id=resolved_category_id,
        name=payload["name"],
        description=payload.get("description"),
        price=float(payload["price"]),
        cost=float(payload.get("cost", 0)),
        tax_rate=float(payload.get("tax_rate", 0)),
        is_available=payload.get("is_available", True),
        is_vegetarian=payload.get("is_vegetarian", False),
        preparation_time=int(payload["preparation_time"]) if payload.get("preparation_time") else None,
        image_url=payload.get("image_url"),
        variants=payload.get("variants", []),
        allergens=payload.get("allergens"),
        sort_order=int(payload.get("sort_order", 0)),
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return _item_dict(item)


@router.put("/items/{item_id}")
async def update_item(
    item_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == uuid.UUID(item_id),
            MenuItem.organization_id == current_user.organization_id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Menu item not found")
    for field in [
        "name",
        "description",
        "price",
        "cost",
        "tax_rate",
        "is_available",
        "is_vegetarian",
        "preparation_time",
        "image_url",
        "variants",
        "allergens",
        "sort_order",
        "category_id",
    ]:
        if field in payload:
            val = payload[field]
            if field == "category_id":
                val = uuid.UUID(val)
            setattr(item, field, val)
    await db.commit()
    await db.refresh(item)
    return _item_dict(item)


@router.delete("/items/{item_id}")
async def delete_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == uuid.UUID(item_id),
            MenuItem.organization_id == current_user.organization_id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Menu item not found")
    item.is_deleted = True
    await db.commit()
    return {"deleted": True}
