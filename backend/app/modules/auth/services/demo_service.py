"""
Demo sandbox service — creates a fully-seeded temporary org per session.
The org is marked is_demo=True and can be purged by a scheduled job.
"""

from datetime import datetime, timezone, timedelta, date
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
from app.modules.sales.models.invoice import Invoice, InvoiceItem, InvoiceStatus
from app.modules.purchasing.models.vendor import Vendor, VendorStatus
from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem, POStatus
from app.modules.finance.models.account import (
    Account,
    AccountType,
    AccountSubType,
    JournalEntry,
    JournalEntryLine,
    JournalEntryStatus,
)
from app.modules.finance.models.payment import Payment, PaymentType, PaymentMethod, PaymentStatus
from app.modules.finance.models.expense import Expense, ExpenseCategory, ExpenseStatus


DEMO_PRODUCTS = [
    ("Premium Widget A", "DEMO-WGT-A", "Widgets", 350, 280),
    ("Premium Widget B", "DEMO-WGT-B", "Widgets", 220, 175),
    ("Basic Supply X", "DEMO-SPL-X", "Supplies", 180, 140),
    ("Basic Supply Y", "DEMO-SPL-Y", "Supplies", 650, 510),
    ("Pro Component 1", "DEMO-CMP-1", "Components", 290, 230),
    ("Pro Component 2", "DEMO-CMP-2", "Components", 145, 112),
    ("Standard Item P", "DEMO-ITM-P", "Items", 60, 45),
    ("Standard Item Q", "DEMO-ITM-Q", "Items", 55, 42),
    ("Elite Package", "DEMO-ELT-1", "Packages", 850, 680),
    ("Value Bundle", "DEMO-BND-1", "Packages", 420, 330),
]

DEMO_CUSTOMERS = [
    ("Alpha Retail Co", "Downtown", "alpha@demo.com", "555-0001", "CUST-D-001"),
    ("Beta Wholesale Ltd", "Midtown", "beta@demo.com", "555-0002", "CUST-D-002"),
    ("Gamma Trading", "Uptown", "gamma@demo.com", "555-0003", "CUST-D-003"),
    ("Delta Stores", "East Side", "delta@demo.com", "555-0004", "CUST-D-004"),
    ("Epsilon Group", "West Side", "epsilon@demo.com", "555-0005", "CUST-D-005"),
    ("Zeta Distributors", "North", "zeta@demo.com", "555-0006", "CUST-D-006"),
    ("Eta Enterprises", "South", "eta@demo.com", "555-0007", "CUST-D-007"),
]


def _rand_slug() -> str:
    return "demo-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


def _days_ago(n: int) -> date:
    return (datetime.now(timezone.utc) - timedelta(days=n)).date()


import asyncio

_pool: asyncio.Queue = asyncio.Queue()
_pool_target = 5
_refilling = False


async def _refill_pool() -> None:
    global _refilling
    if _refilling:
        return
    _refilling = True
    try:
        from app.core.database.base import AsyncSessionLocal

        while _pool.qsize() < _pool_target:
            async with AsyncSessionLocal() as db:
                session = await _create_demo_session_raw(db)
            await _pool.put(session)
    except Exception:
        import logging

        logging.exception("Failed to refill demo pool")
    finally:
        _refilling = False


def warm_demo_pool() -> None:
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return
    if _pool.qsize() < _pool_target and not _refilling:
        asyncio.create_task(_refill_pool())


async def create_demo_session(db: AsyncSession) -> dict:
    if not _pool.empty():
        session = _pool.get_nowait()
        warm_demo_pool()
        # Pooled sessions may sit longer than the 60-min token expiry;
        # mint a fresh token at claim time.
        user_id = session.pop("_user_id", None)
        org_id = session.pop("_org_id", None)
        if user_id and org_id:
            session["access_token"] = create_access_token(
                user_id, {"org_id": org_id, "org_slug": session["org_slug"]}
            )
        return session
    warm_demo_pool()
    session = await _create_demo_session_raw(db)
    session.pop("_user_id", None)
    session.pop("_org_id", None)
    return session


async def _create_demo_session_raw(db: AsyncSession) -> dict:
    slug = _rand_slug()
    rng = random.Random()  # unseeded — different each session

    # ── Flush 1: org ─────────────────────────────────────────────────────────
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

    # ── Flush 2: user, warehouse, uom, settings ───────────────────────────────
    db.add(OrganizationSettings(organization_id=org.id, tax_rate=10.0, require_so_approval=True))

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

    warehouse = Warehouse(
        organization_id=org.id,
        name="Main Warehouse",
        code="WH-MAIN",
        city="Demo City",
        is_active=True,
        allows_negative_stock=True,
    )
    db.add(warehouse)

    uom = UnitOfMeasure(organization_id=org.id, name="Piece", abbreviation="Pcs", category="piece")
    db.add(uom)

    await db.flush()

    # ── Flush 3: chart of accounts ────────────────────────────────────────────
    accounts_data = [
        ("1000", "Cash in Hand", AccountType.ASSET, AccountSubType.CASH),
        ("1010", "Bank Account", AccountType.ASSET, AccountSubType.BANK),
        ("1100", "Accounts Receivable", AccountType.ASSET, AccountSubType.ACCOUNTS_RECEIVABLE),
        ("1200", "Inventory", AccountType.ASSET, AccountSubType.INVENTORY),
        ("2000", "Accounts Payable", AccountType.LIABILITY, AccountSubType.ACCOUNTS_PAYABLE),
        ("2100", "Tax Payable", AccountType.LIABILITY, AccountSubType.TAX_PAYABLE),
        ("4000", "Sales Revenue", AccountType.REVENUE, AccountSubType.SALES_REVENUE),
        ("5000", "Cost of Goods Sold", AccountType.EXPENSE, AccountSubType.COST_OF_GOODS_SOLD),
        ("5100", "Salaries", AccountType.EXPENSE, AccountSubType.PAYROLL_EXPENSE),
        ("5200", "Rent", AccountType.EXPENSE, AccountSubType.OPERATING_EXPENSE),
        ("5201", "Utilities", AccountType.EXPENSE, AccountSubType.OPERATING_EXPENSE),
        ("5202", "Marketing", AccountType.EXPENSE, AccountSubType.OPERATING_EXPENSE),
    ]
    accts: dict[str, Account] = {}
    for code, name, atype, sub in accounts_data:
        a = Account(
            organization_id=org.id,
            code=code,
            name=name,
            type=atype,
            sub_type=sub,
            is_system=True,
            is_active=True,
            opening_balance=0,
            currency="USD",
        )
        db.add(a)
        accts[code] = a

    await db.flush()

    # ── Flush 4: categories ───────────────────────────────────────────────────
    categories: dict[str, ProductCategory] = {}
    for _, _, cat_name, _, _ in DEMO_PRODUCTS:
        if cat_name not in categories:
            cat = ProductCategory(organization_id=org.id, name=cat_name)
            db.add(cat)
            categories[cat_name] = cat
    await db.flush()

    # ── Flush 5: products ─────────────────────────────────────────────────────
    products: list[tuple[Product, int]] = []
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
        products.append((p, cost))
    await db.flush()

    # ── Stock levels (no flush needed — warehouse.id already known) ───────────
    for p, cost in products:
        db.add(
            StockLevel(
                organization_id=org.id,
                product_id=p.id,
                warehouse_id=warehouse.id,
                quantity_on_hand=Decimal(str(rng.randint(80, 500))),
                quantity_reserved=Decimal("0"),
                quantity_incoming=Decimal("0"),
                average_cost=Decimal(str(cost)),
            )
        )

    # ── Flush 6: customers ────────────────────────────────────────────────────
    customers: list[Customer] = []
    for cname, area, email, phone, code in DEMO_CUSTOMERS:
        c = Customer(
            organization_id=org.id,
            code=code,
            name=cname,
            area=area,
            email=email,
            phone=phone,
            status=CustomerStatus.ACTIVE,
            type=rng.choice([CustomerType.RETAIL, CustomerType.WHOLESALE]),
            credit_limit=Decimal(str(rng.choice([25000, 50000, 100000]))),
            payment_terms_days=rng.choice([15, 30, 45]),
        )
        db.add(c)
        customers.append(c)

    # Vendor
    vendor = Vendor(
        organization_id=org.id,
        code="VEND-D-001",
        name="Demo Supplier Inc",
        email="supplier@demo.com",
        phone="555-9999",
        status=VendorStatus.ACTIVE,
        payment_terms_days=30,
    )
    db.add(vendor)

    # Expense category
    exp_cat = ExpenseCategory(organization_id=org.id, name="Operating Expenses", account_id=accts["5201"].id)
    db.add(exp_cat)

    await db.flush()

    # ── Invoices (20 — mix of paid/partial/overdue) ───────────────────────────
    inv_statuses = [
        InvoiceStatus.PAID,
        InvoiceStatus.PAID,
        InvoiceStatus.PAID,
        InvoiceStatus.PARTIALLY_PAID,
        InvoiceStatus.PARTIALLY_PAID,
        InvoiceStatus.OVERDUE,
        InvoiceStatus.ISSUED,
    ]
    # Short unique prefix derived from org slug (last 6 chars of random suffix)
    pfx = slug[-6:].upper()

    # Stage 1: create invoices and collect metadata
    inv_meta = []
    for i in range(20):
        cust = rng.choice(customers)
        prods = rng.sample(products, rng.randint(2, 4))
        inv_date = _days_ago(rng.randint(3, 90))
        due_date = inv_date + timedelta(days=30)
        status = rng.choice(inv_statuses)

        subtotal = sum(float(p.sale_price) * rng.randint(1, 20) for p, _ in prods)
        tax = round(subtotal * 0.10, 2)
        total = round(subtotal + tax, 2)
        paid = (
            total
            if status == InvoiceStatus.PAID
            else (round(total * rng.uniform(0.3, 0.7), 2) if status == InvoiceStatus.PARTIALLY_PAID else 0.0)
        )

        inv = Invoice(
            organization_id=org.id,
            number=f"INV-{pfx}-{i + 1:03d}",
            customer_id=cust.id,
            status=status,
            invoice_date=inv_date,
            due_date=due_date,
            subtotal=round(subtotal, 2),
            tax_amount=tax,
            total_amount=total,
            paid_amount=paid,
            balance_due=round(total - paid, 2),
            currency="USD",
            created_by=user.id,
        )
        db.add(inv)
        inv_meta.append((inv, cust, prods, inv_date, paid, i))

    # Flush so inv.id is populated before creating child rows
    await db.flush()

    # Stage 2: create invoice items and payments using real inv.id
    for inv, cust, prods, inv_date, paid, i in inv_meta:
        for p, _ in prods:
            qty = rng.randint(1, 20)
            db.add(
                InvoiceItem(
                    organization_id=org.id,
                    invoice_id=inv.id,
                    product_id=p.id,
                    description=p.name,
                    quantity=float(qty),
                    unit_price=float(p.sale_price),
                    tax_percent=10.0,
                    tax_amount=round(float(p.sale_price) * qty * 0.10, 2),
                    line_total=round(float(p.sale_price) * qty * 1.10, 2),
                )
            )

        if paid > 0:
            db.add(
                Payment(
                    organization_id=org.id,
                    number=f"RCP-{pfx}-{i + 1:03d}",
                    payment_type=PaymentType.CUSTOMER_RECEIPT,
                    payment_method=rng.choice([PaymentMethod.CASH, PaymentMethod.BANK_TRANSFER, PaymentMethod.CHEQUE]),
                    status=PaymentStatus.CONFIRMED,
                    payment_date=inv_date + timedelta(days=rng.randint(1, 10)),
                    amount=paid,
                    currency="USD",
                    partner_id=cust.id,
                    partner_type="customer",
                    invoice_id=inv.id,
                    account_id=accts["1010"].id,
                    created_by=user.id,
                )
            )

    # ── Purchase orders (8) ───────────────────────────────────────────────────
    po_statuses = [POStatus.RECEIVED, POStatus.RECEIVED, POStatus.APPROVED, POStatus.SENT, POStatus.DRAFT]
    # Stage 1: create POs
    po_meta = []
    for i in range(8):
        prods = rng.sample(products, rng.randint(2, 3))
        po_date = _days_ago(rng.randint(5, 60))
        sub = sum(float(p.cost_price) * rng.randint(20, 100) for p, _ in prods)
        tax = round(sub * 0.10, 2)
        total = round(sub + tax, 2)
        status = rng.choice(po_statuses)

        po = PurchaseOrder(
            organization_id=org.id,
            number=f"PO-{pfx}-{i + 1:03d}",
            vendor_id=vendor.id,
            warehouse_id=warehouse.id,
            status=status,
            order_date=po_date,
            expected_date=po_date + timedelta(days=14),
            subtotal=round(sub, 2),
            tax_amount=tax,
            total_amount=total,
            paid_amount=total if status == POStatus.RECEIVED else 0.0,
            currency="USD",
            created_by=user.id,
        )
        db.add(po)
        po_meta.append((po, prods, status))

    # Flush so po.id is populated before creating PO items
    await db.flush()

    # Stage 2: create PO items using real po.id
    for po, prods, status in po_meta:
        for p, cost in prods:
            qty = rng.randint(20, 100)
            db.add(
                PurchaseOrderItem(
                    organization_id=org.id,
                    order_id=po.id,
                    product_id=p.id,
                    quantity_ordered=float(qty),
                    quantity_received=float(qty) if status == POStatus.RECEIVED else 0.0,
                    unit_price=float(p.cost_price),
                    tax_percent=10.0,
                    tax_amount=round(float(p.cost_price) * qty * 0.10, 2),
                    line_total=round(float(p.cost_price) * qty * 1.10, 2),
                )
            )

    # ── Expenses (12) ─────────────────────────────────────────────────────────
    expense_items = [
        ("Office Rent — Monthly", 2500, ExpenseStatus.PAID),
        ("Electricity Bill", 180, ExpenseStatus.PAID),
        ("Internet & Phone", 95, ExpenseStatus.PAID),
        ("Marketing — Social Ads", 450, ExpenseStatus.APPROVED),
        ("Staff Salaries", 3200, ExpenseStatus.PAID),
        ("Warehouse Supplies", 220, ExpenseStatus.PAID),
        ("Fuel & Transport", 310, ExpenseStatus.PAID),
        ("Office Rent — Monthly", 2500, ExpenseStatus.PAID),
        ("Electricity Bill", 165, ExpenseStatus.SUBMITTED),
        ("Marketing — Printing", 280, ExpenseStatus.APPROVED),
        ("Staff Salaries", 3200, ExpenseStatus.PAID),
        ("Miscellaneous", 150, ExpenseStatus.PAID),
    ]
    for i, (desc, amt, status) in enumerate(expense_items):
        db.add(
            Expense(
                organization_id=org.id,
                number=f"EXP-{pfx}-{i + 1:03d}",
                category_id=exp_cat.id,
                expense_date=_days_ago(rng.randint(1, 90)),
                amount=Decimal(str(amt)),
                tax_amount=Decimal("0"),
                total_amount=Decimal(str(amt)),
                status=status,
                description=desc,
                payment_method="bank_transfer",
                created_by=user.id,
            )
        )

    # ── Journal entries (3 summary entries) ───────────────────────────────────
    je_specs = [
        ("Monthly Sales Revenue", "1100", "4000", 18500),
        ("Cost of Goods Sold", "5000", "1200", 12800),
        ("Salary Payment", "5100", "1010", 3200),
    ]
    journal_entries = []
    for i, (desc, dr_code, cr_code, amount) in enumerate(je_specs):
        je = JournalEntry(
            organization_id=org.id,
            number=f"JV-{pfx}-{i + 1:03d}",
            entry_date=_days_ago(rng.randint(1, 30)),
            status=JournalEntryStatus.POSTED,
            description=desc,
            created_by=user.id,
            posted_by=user.id,
        )
        db.add(je)
        journal_entries.append((je, dr_code, cr_code, amount, desc))

    # Flush so je.id is populated before creating lines
    await db.flush()

    for je, dr_code, cr_code, amount, desc in journal_entries:
        db.add(
            JournalEntryLine(
                organization_id=org.id,
                entry_id=je.id,
                account_id=accts[dr_code].id,
                debit_amount=float(amount),
                credit_amount=0,
                description=desc,
            )
        )
        db.add(
            JournalEntryLine(
                organization_id=org.id,
                entry_id=je.id,
                account_id=accts[cr_code].id,
                debit_amount=0,
                credit_amount=float(amount),
                description=desc,
            )
        )

    await db.commit()

    token = create_access_token(
        str(user.id),
        {"org_id": str(org.id), "org_slug": org.slug},
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "demo": True,
        "org_slug": org.slug,
        "message": "Demo session created.",
        "_user_id": str(user.id),
        "_org_id": str(org.id),
    }


async def cleanup_old_demo_orgs(db: AsyncSession) -> int:
    """Soft-delete demo orgs older than 4 hours.

    Hard-deleting fails on FK constraints (users, products, invoices, etc.
    reference the org), which made the cleanup endpoint 500. Soft-delete
    hides them from all listings without touching related rows.
    """
    cutoff = datetime.now(timezone.utc) - timedelta(hours=4)
    result = await db.execute(
        select(Organization).where(
            Organization.is_demo == True,
            Organization.is_deleted == False,
            Organization.created_at < cutoff,
        )
    )
    orgs = result.scalars().all()
    org_ids = [org.id for org in orgs]
    for org in orgs:
        org.is_deleted = True
    # Cascade soft-delete to the orgs' users so they drop out of counts/lists
    if org_ids:
        users = (
            (await db.execute(select(User).where(User.organization_id.in_(org_ids), User.is_deleted == False)))
            .scalars()
            .all()
        )
        for u in users:
            u.is_deleted = True
    await db.commit()
    return len(orgs)
