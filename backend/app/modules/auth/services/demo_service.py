"""
Demo sandbox service — creates a fully-seeded temporary org per session.
The org is marked is_demo=True and can be purged by a scheduled job.
"""

from datetime import datetime, timezone, timedelta
from decimal import Decimal
import random
import string

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.security import create_access_token, get_password_hash
from app.modules.auth.models.organization import (
    Organization,
    OrganizationSettings,
    SubscriptionPlan,
    OrganizationStatus,
)
from app.modules.auth.models.user import User, UserStatus
from app.modules.inventory.models.warehouse import Warehouse
from app.modules.inventory.models.product import Product, ProductCategory, UnitOfMeasure, ProductStatus
from app.modules.inventory.models.stock import StockLevel
from app.modules.sales.models.customer import Customer, CustomerStatus, CustomerType
from app.modules.purchasing.models.vendor import Vendor, VendorStatus


DEMO_PRODUCTS = [
    ("Premium Widget A", "DEMO-WGT-A", "Widgets", 350, 280),
    ("Premium Widget B", "DEMO-WGT-B", "Widgets", 220, 175),
    ("Basic Supply X", "DEMO-SPL-X", "Supplies", 180, 140),
    ("Basic Supply Y", "DEMO-SPL-Y", "Supplies", 650, 510),
    ("Pro Component 1", "DEMO-CMP-1", "Components", 290, 230),
    ("Pro Component 2", "DEMO-CMP-2", "Components", 145, 112),
    ("Standard Item P", "DEMO-ITM-P", "Items", 60, 45),
    ("Standard Item Q", "DEMO-ITM-Q", "Items", 55, 42),
]

DEMO_CUSTOMERS = [
    ("Alpha Retail Co", "Downtown", "alpha@demo.com", "555-0001", "CUST-D-001"),
    ("Beta Wholesale Ltd", "Midtown", "beta@demo.com", "555-0002", "CUST-D-002"),
    ("Gamma Trading", "Uptown", "gamma@demo.com", "555-0003", "CUST-D-003"),
    ("Delta Stores", "East Side", "delta@demo.com", "555-0004", "CUST-D-004"),
    ("Epsilon Group", "West Side", "epsilon@demo.com", "555-0005", "CUST-D-005"),
]


def _rand_slug() -> str:
    return "demo-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


async def create_demo_session(db: AsyncSession) -> dict:
    slug = _rand_slug()

    org = Organization(
        name="Demo Company",
        slug=slug,
        email=f"{slug}@demo.flowerp.com",
        phone="555-0000",
        address="123 Demo Street",
        city="Demo City",
        currency="USD",
        plan=SubscriptionPlan.TRIAL,
        status=OrganizationStatus.ACTIVE,
        is_demo=True,
        max_users=10,
        max_warehouses=3,
    )
    db.add(org)
    await db.flush()

    db.add(
        OrganizationSettings(
            organization_id=org.id,
            tax_rate=10.0,
            require_so_approval=True,
        )
    )

    user = User(
        organization_id=org.id,
        email=f"admin@{slug}.demo",
        hashed_password=get_password_hash("demo1234"),
        first_name="Demo",
        last_name="Admin",
        is_superuser=True,
        status=UserStatus.ACTIVE,
    )
    db.add(user)
    await db.flush()

    warehouse = Warehouse(
        organization_id=org.id,
        name="Main Warehouse",
        code="WH-MAIN",
        city="Demo City",
        is_active=True,
        allows_negative_stock=True,
    )
    db.add(warehouse)
    await db.flush()

    uom = UnitOfMeasure(
        organization_id=org.id,
        name="Piece",
        abbreviation="Pcs",
        category="piece",
    )
    db.add(uom)
    await db.flush()

    # Categories
    categories: dict[str, ProductCategory] = {}
    for _, _, cat_name, _, _ in DEMO_PRODUCTS:
        if cat_name not in categories:
            cat = ProductCategory(
                organization_id=org.id,
                name=cat_name,
            )
            db.add(cat)
            await db.flush()
            categories[cat_name] = cat

    # Products + Stock
    for name, sku, cat_name, price, cost in DEMO_PRODUCTS:
        p = Product(
            organization_id=org.id,
            name=name,
            sku=sku,
            category_id=categories[cat_name].id,
            uom_id=uom.id,
            sale_price=Decimal(str(price)),
            cost_price=Decimal(str(cost)),
            tax_rate=Decimal("10.0"),
            status=ProductStatus.ACTIVE,
            track_stock=True,
            reorder_point=20,
        )
        db.add(p)
        await db.flush()

        qty = random.randint(80, 500)
        db.add(
            StockLevel(
                organization_id=org.id,
                product_id=p.id,
                warehouse_id=warehouse.id,
                quantity_on_hand=Decimal(str(qty)),
                quantity_reserved=Decimal("0"),
                quantity_incoming=Decimal("0"),
                average_cost=Decimal(str(cost)),
            )
        )

    # Customers
    for cname, area, email, phone, code in DEMO_CUSTOMERS:
        db.add(
            Customer(
                organization_id=org.id,
                code=code,
                name=cname,
                area=area,
                email=email,
                phone=phone,
                status=CustomerStatus.ACTIVE,
                type=CustomerType.RETAIL,
                credit_limit=Decimal("50000"),
                payment_terms_days=30,
            )
        )

    # Vendor
    db.add(
        Vendor(
            organization_id=org.id,
            code="VEND-D-001",
            name="Demo Supplier Inc",
            email="supplier@demo.com",
            phone="555-9999",
            status=VendorStatus.ACTIVE,
        )
    )

    await db.commit()

    token = create_access_token(
        str(user.id),
        {
            "org_id": str(org.id),
            "org_slug": org.slug,
        },
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "demo": True,
        "org_slug": org.slug,
        "message": "Demo session created.",
    }


async def cleanup_old_demo_orgs(db: AsyncSession) -> int:
    """Delete demo orgs older than 4 hours."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=4)
    result = await db.execute(
        select(Organization).where(
            Organization.is_demo,
            Organization.created_at < cutoff,
        )
    )
    orgs = result.scalars().all()
    count = 0
    for org in orgs:
        await db.delete(org)
        count += 1
    await db.commit()
    return count
