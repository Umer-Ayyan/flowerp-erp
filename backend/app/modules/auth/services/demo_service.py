"""
Demo sandbox service — creates a fully-seeded temporary org per session.
The org is marked is_demo=True and can be purged by a scheduled job.
"""
from datetime import date, timedelta, datetime, timezone
from decimal import Decimal
import uuid
import random
import string

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from app.core.security import create_access_token, get_password_hash
from app.modules.auth.models.organization import Organization, OrganizationSettings, SubscriptionPlan, OrganizationStatus
from app.modules.auth.models.user import User, UserStatus, Role, RolePermission, UserRole
from app.modules.inventory.models.warehouse import Warehouse
from app.modules.inventory.models.product import Product, ProductCategory, UnitOfMeasure
from app.modules.inventory.models.stock import StockLevel
from app.modules.sales.models.customer import Customer
from app.modules.purchasing.models.vendor import Vendor
from app.core.security.permissions import Permission


DEMO_PRODUCTS = [
    ("Surf Excel 1kg",  "SURF-1KG",  "Detergents",  350, 280),
    ("Ariel 500g",      "ARIEL-500", "Detergents",  220, 175),
    ("Lipton Tea 200g", "LIPTON-200","Beverages",   180, 140),
    ("Nestle Milo 1kg", "MILO-1KG",  "Beverages",   650, 510),
    ("Sunsilk Shampoo", "SUNSILK-S", "Personal Care",290, 230),
    ("Colgate 120g",    "COLO-120",  "Personal Care",145, 112),
    ("Lays Classic",    "LAYS-CL",   "Snacks",       60,  45),
    ("Kurkure 80g",     "KURK-80",   "Snacks",       55,  42),
]

DEMO_CUSTOMERS = [
    ("Ahmed General Store",  "Gulshan-e-Iqbal",  "ahmed.gs@demo.com",   "0300-1234567"),
    ("City Mart Karachi",    "PECHS",            "citymart@demo.com",    "0321-9876543"),
    ("Al-Noor Traders",      "Korangi",          "alnoor@demo.com",      "0333-5551234"),
    ("Star Supermarket",     "Clifton",          "star.super@demo.com",  "0312-7778888"),
    ("Rehman Brothers",      "Orangi",           "rehman.bro@demo.com",  "0345-3334444"),
]


def _rand_slug() -> str:
    return "demo-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


async def create_demo_session(db: AsyncSession) -> dict:
    slug = _rand_slug()
    org = Organization(
        name="Demo Company (FlowERP)",
        slug=slug,
        email=f"{slug}@demo.flowerp.com",
        phone="0300-0000000",
        address="Demo Street, Demo City",
        city="Karachi",
        currency="PKR",
        plan=SubscriptionPlan.TRIAL,
        status=OrganizationStatus.ACTIVE,
        is_demo=True,
        max_users=10,
        max_warehouses=3,
    )
    db.add(org)
    await db.flush()

    # Org settings
    db.add(OrganizationSettings(
        organization_id=org.id,
        tax_rate=17.0,
        require_so_approval=True,
    ))

    # Admin user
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

    # Warehouse
    warehouse = Warehouse(
        organization_id=org.id,
        name="Main Warehouse",
        code="WH-DEMO",
        city="Karachi",
        is_active=True,
        allows_negative_stock=True,
    )
    db.add(warehouse)
    await db.flush()

    # UoM
    uom = UnitOfMeasure(
        organization_id=org.id,
        name="Piece",
        symbol="Pcs",
        is_base=True,
    )
    db.add(uom)
    await db.flush()

    # Categories + Products
    categories: dict[str, ProductCategory] = {}
    for _, _, cat_name, _, _ in DEMO_PRODUCTS:
        if cat_name not in categories:
            cat = ProductCategory(
                organization_id=org.id,
                name=cat_name,
                description=f"{cat_name} category",
            )
            db.add(cat)
            await db.flush()
            categories[cat_name] = cat

    products = []
    for i, (name, sku, cat_name, price, cost) in enumerate(DEMO_PRODUCTS):
        p = Product(
            organization_id=org.id,
            name=name,
            sku=sku,
            category_id=categories[cat_name].id,
            uom_id=uom.id,
            selling_price=Decimal(str(price)),
            cost_price=Decimal(str(cost)),
            tax_percent=Decimal("17.0"),
            is_active=True,
            track_stock=True,
            reorder_point=20,
        )
        db.add(p)
        await db.flush()
        products.append(p)

        # Stock
        qty = random.randint(80, 500)
        stock = StockLevel(
            organization_id=org.id,
            product_id=p.id,
            warehouse_id=warehouse.id,
            quantity_on_hand=Decimal(str(qty)),
            quantity_reserved=Decimal("0"),
            quantity_incoming=Decimal("0"),
            average_cost=Decimal(str(cost)),
        )
        db.add(stock)

    # Customers
    for cname, area, email, phone in DEMO_CUSTOMERS:
        db.add(Customer(
            organization_id=org.id,
            name=cname,
            area=area,
            email=email,
            phone=phone,
            credit_limit=Decimal("500000"),
            payment_terms_days=30,
            is_active=True,
        ))

    # Vendor
    db.add(Vendor(
        organization_id=org.id,
        name="Unilever Pakistan",
        email="vendor@demo.com",
        phone="0300-1111111",
        is_active=True,
    ))

    await db.commit()

    # JWT for this demo user
    token = create_access_token(str(user.id), {
        "org_id": str(org.id),
        "org_slug": org.slug,
    })

    return {
        "access_token": token,
        "token_type": "bearer",
        "demo": True,
        "org_slug": org.slug,
        "message": "Demo session created. Data resets when you close the browser.",
    }


async def cleanup_old_demo_orgs(db: AsyncSession) -> int:
    """Delete demo orgs older than 4 hours. Call from a scheduled task."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=4)
    result = await db.execute(
        select(Organization).where(
            Organization.is_demo == True,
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
