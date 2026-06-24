from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging
import sentry_sdk

from app.core.config import settings
from app.core.cache.redis_client import cache
from app.shared.middleware.tenant import TenantMiddleware
from app.shared.middleware.logging import RequestLoggingMiddleware
from app.shared.middleware.security_headers import SecurityHeadersMiddleware
from app.shared.middleware.rate_limit import RateLimitMiddleware
from app.shared.exceptions import ERPException
from app.api import api_router

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)

if settings.SENTRY_DSN:
    sentry_sdk.init(dsn=settings.SENTRY_DSN, traces_sample_rate=0.1)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await cache.connect()
    # Ensure any new columns exist (safe ALTER IF NOT EXISTS)
    try:
        from app.core.database.base import engine
        from sqlalchemy import text
        async with engine.begin() as conn:
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE"
            ))
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ"
            ))
            # Fix default max_warehouses from 1 → 2 for trial orgs
            await conn.execute(text(
                "UPDATE organizations SET max_warehouses = 2 WHERE plan = 'trial' AND max_warehouses = 1"
            ))
            # Create audit_logs table if not exists
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS audit_logs (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id UUID,
                    user_email VARCHAR(255),
                    org_id UUID,
                    org_slug VARCHAR(100),
                    action VARCHAR(50) NOT NULL,
                    resource VARCHAR(100),
                    resource_id VARCHAR(100),
                    detail TEXT,
                    ip_address VARCHAR(45),
                    user_agent VARCHAR(500),
                    success BOOLEAN DEFAULT TRUE,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_org_id ON audit_logs(org_id)"
            ))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_user_id ON audit_logs(user_id)"
            ))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action)"
            ))
            # ── Industry & modules columns ─────────────────────────────────
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS industry VARCHAR(50) DEFAULT 'general'"
            ))
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS enabled_modules JSONB DEFAULT '[]'::jsonb"
            ))
            # ── Portal Customers table ─────────────────────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS portal_customers (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    crm_contact_id UUID,
                    email VARCHAR(255) NOT NULL,
                    name VARCHAR(300) NOT NULL,
                    phone VARCHAR(20),
                    password_hash VARCHAR(255) NOT NULL,
                    is_active BOOLEAN DEFAULT TRUE,
                    last_login TIMESTAMPTZ,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_portal_customers_org_id ON portal_customers(organization_id)"
            ))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_portal_customers_email ON portal_customers(email)"
            ))
        try:
            await db.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS enabled_features JSONB DEFAULT '[]'::jsonb"
            ))
            await db.commit()
        except Exception:
            await db.rollback()
        # ── Add missing deleted_at column to FF tables (SoftDeleteMixin) ──
        ff_tables = ["job_orders", "quotations", "rate_cards", "freight_invoices",
                     "containers", "shipments", "fleet_vehicles", "fleet_drivers",
                     "fleet_trips", "fleet_maintenance", "customs_declarations",
                     "hs_codes", "customs_documents"]
        for tbl in ff_tables:
            try:
                async with engine.begin() as cx:
                    await cx.execute(text(
                        f"ALTER TABLE {tbl} ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ"
                    ))
            except Exception:
                pass  # table may not exist yet, that's fine
        logging.info("✅ deleted_at columns ensured on FF tables")
        # ── Manufacturing tables ──────────────────────────────────────────────
        try:
            from app.modules.manufacturing.models.manufacturing import BillOfMaterials, BOMItem, WorkOrder, WorkOrderMaterial, ManufacturingQualityCheck as QualityCheck, Machine
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS machines (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        machine_no VARCHAR(50) NOT NULL,
                        name VARCHAR(255) NOT NULL,
                        machine_type VARCHAR(100),
                        location VARCHAR(255),
                        status VARCHAR(20) DEFAULT 'active',
                        capacity_per_hour FLOAT,
                        capacity_unit VARCHAR(50),
                        last_maintenance TIMESTAMPTZ,
                        next_maintenance TIMESTAMPTZ,
                        hourly_cost FLOAT DEFAULT 0,
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS bill_of_materials (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        bom_no VARCHAR(50) NOT NULL,
                        product_id UUID NOT NULL,
                        product_name VARCHAR(255) NOT NULL,
                        quantity FLOAT DEFAULT 1.0,
                        unit VARCHAR(50) DEFAULT 'pcs',
                        status VARCHAR(20) DEFAULT 'draft',
                        version VARCHAR(20) DEFAULT '1.0',
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS bom_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        bom_id UUID NOT NULL REFERENCES bill_of_materials(id),
                        product_id UUID NOT NULL,
                        product_name VARCHAR(255) NOT NULL,
                        quantity FLOAT NOT NULL,
                        unit VARCHAR(50) DEFAULT 'pcs',
                        unit_cost FLOAT DEFAULT 0,
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS work_orders (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        wo_no VARCHAR(50) NOT NULL,
                        bom_id UUID REFERENCES bill_of_materials(id),
                        product_id UUID NOT NULL,
                        product_name VARCHAR(255) NOT NULL,
                        planned_qty FLOAT NOT NULL,
                        produced_qty FLOAT DEFAULT 0,
                        rejected_qty FLOAT DEFAULT 0,
                        unit VARCHAR(50) DEFAULT 'pcs',
                        status VARCHAR(20) DEFAULT 'draft',
                        planned_start TIMESTAMPTZ,
                        planned_end TIMESTAMPTZ,
                        actual_start TIMESTAMPTZ,
                        actual_end TIMESTAMPTZ,
                        warehouse_id UUID,
                        sales_order_id UUID,
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS work_order_materials (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        work_order_id UUID NOT NULL REFERENCES work_orders(id),
                        product_id UUID NOT NULL,
                        product_name VARCHAR(255) NOT NULL,
                        required_qty FLOAT NOT NULL,
                        consumed_qty FLOAT DEFAULT 0,
                        unit VARCHAR(50) DEFAULT 'pcs',
                        unit_cost FLOAT DEFAULT 0,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS quality_checks (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        qc_no VARCHAR(50) NOT NULL,
                        work_order_id UUID NOT NULL REFERENCES work_orders(id),
                        product_name VARCHAR(255) NOT NULL,
                        checked_qty FLOAT DEFAULT 0,
                        passed_qty FLOAT DEFAULT 0,
                        failed_qty FLOAT DEFAULT 0,
                        status VARCHAR(20) DEFAULT 'pending',
                        checked_by VARCHAR(255),
                        notes TEXT,
                        parameters JSONB DEFAULT '{}',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ Manufacturing tables created")
        except Exception as e:
            logging.warning(f"Manufacturing migration warning: {e}")
        # ── Manufacturing schema upgrades ─────────────────────────────────────
        for alter_sql in [
            "ALTER TABLE work_orders ADD COLUMN IF NOT EXISTS machine_id UUID REFERENCES machines(id)",
            "ALTER TABLE work_orders ADD COLUMN IF NOT EXISTS total_material_cost FLOAT DEFAULT 0",
            "ALTER TABLE work_orders ADD COLUMN IF NOT EXISTS machine_cost FLOAT DEFAULT 0",
            "ALTER TABLE work_orders ADD COLUMN IF NOT EXISTS labour_cost FLOAT DEFAULT 0",
            "ALTER TABLE work_orders ADD COLUMN IF NOT EXISTS overhead_cost FLOAT DEFAULT 0",
        ]:
            try:
                async with engine.begin() as cx:
                    await cx.execute(text(alter_sql))
            except Exception:
                pass
        logging.info("✅ Manufacturing schema upgrades done")
        # ── Restaurant tables ─────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS menu_categories (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        name VARCHAR(100) NOT NULL,
                        description TEXT,
                        sort_order INTEGER DEFAULT 0,
                        is_active BOOLEAN DEFAULT TRUE,
                        color VARCHAR(20),
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS menu_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        category_id UUID NOT NULL REFERENCES menu_categories(id),
                        name VARCHAR(255) NOT NULL,
                        description TEXT,
                        price FLOAT NOT NULL,
                        cost FLOAT DEFAULT 0,
                        tax_rate FLOAT DEFAULT 0,
                        is_available BOOLEAN DEFAULT TRUE,
                        is_vegetarian BOOLEAN DEFAULT FALSE,
                        preparation_time INTEGER,
                        image_url VARCHAR(500),
                        variants JSONB DEFAULT '[]',
                        allergens VARCHAR(255),
                        sort_order INTEGER DEFAULT 0,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS restaurant_tables (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        table_no VARCHAR(20) NOT NULL,
                        floor VARCHAR(50),
                        zone VARCHAR(50),
                        capacity INTEGER DEFAULT 4,
                        status VARCHAR(20) DEFAULT 'available',
                        current_order_id UUID,
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS restaurant_orders (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        order_no VARCHAR(50) NOT NULL,
                        table_id UUID REFERENCES restaurant_tables(id),
                        order_type VARCHAR(20) DEFAULT 'dine_in',
                        status VARCHAR(20) DEFAULT 'pending',
                        customer_name VARCHAR(255),
                        customer_phone VARCHAR(30),
                        delivery_address TEXT,
                        waiter VARCHAR(100),
                        guests INTEGER DEFAULT 1,
                        notes TEXT,
                        subtotal FLOAT DEFAULT 0,
                        discount_pct FLOAT DEFAULT 0,
                        discount_amount FLOAT DEFAULT 0,
                        tax_amount FLOAT DEFAULT 0,
                        total FLOAT DEFAULT 0,
                        paid_amount FLOAT DEFAULT 0,
                        payment_method VARCHAR(20),
                        paid_at TIMESTAMPTZ,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS order_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL,
                        order_id UUID NOT NULL REFERENCES restaurant_orders(id),
                        menu_item_id UUID REFERENCES menu_items(id),
                        item_name VARCHAR(255) NOT NULL,
                        variant VARCHAR(100),
                        qty FLOAT NOT NULL,
                        unit_price FLOAT NOT NULL,
                        discount FLOAT DEFAULT 0,
                        tax_rate FLOAT DEFAULT 0,
                        line_total FLOAT NOT NULL,
                        notes VARCHAR(255),
                        status VARCHAR(20) DEFAULT 'pending',
                        kot_sent BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ Restaurant tables created")
        except Exception as e:
            logging.warning(f"Restaurant migration warning: {e}")
        # ── CRM tables ────────────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS crm_companies (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        name VARCHAR(200) NOT NULL,
                        industry VARCHAR(100),
                        website VARCHAR(255),
                        phone VARCHAR(30),
                        email VARCHAR(255),
                        address TEXT,
                        city VARCHAR(100),
                        country VARCHAR(100) DEFAULT 'Pakistan',
                        annual_revenue FLOAT,
                        employee_count INTEGER,
                        notes TEXT,
                        tags JSONB DEFAULT '[]'::jsonb,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS crm_contacts (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        first_name VARCHAR(100) NOT NULL,
                        last_name VARCHAR(100),
                        email VARCHAR(255),
                        phone VARCHAR(30),
                        mobile VARCHAR(30),
                        position VARCHAR(100),
                        department VARCHAR(100),
                        company_id UUID REFERENCES crm_companies(id),
                        contact_type VARCHAR(20) DEFAULT 'prospect',
                        linkedin VARCHAR(255),
                        notes TEXT,
                        is_primary BOOLEAN DEFAULT FALSE,
                        tags JSONB DEFAULT '[]'::jsonb,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS leads (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        lead_no VARCHAR(30) NOT NULL,
                        title VARCHAR(255) NOT NULL,
                        company_name VARCHAR(200),
                        contact_name VARCHAR(200),
                        email VARCHAR(255),
                        phone VARCHAR(30),
                        company_id UUID REFERENCES crm_companies(id),
                        contact_id UUID REFERENCES crm_contacts(id),
                        assigned_to_id UUID REFERENCES users(id),
                        source VARCHAR(30) DEFAULT 'other',
                        status VARCHAR(20) DEFAULT 'new',
                        pipeline_stage INTEGER DEFAULT 0,
                        value FLOAT DEFAULT 0,
                        currency VARCHAR(10) DEFAULT 'PKR',
                        probability INTEGER DEFAULT 20,
                        expected_close_date DATE,
                        actual_close_date DATE,
                        description TEXT,
                        notes TEXT,
                        lost_reason VARCHAR(255),
                        tags JSONB DEFAULT '[]'::jsonb,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS crm_activities (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        lead_id UUID REFERENCES leads(id),
                        contact_id UUID REFERENCES crm_contacts(id),
                        assigned_to_id UUID REFERENCES users(id),
                        activity_type VARCHAR(20) DEFAULT 'task',
                        status VARCHAR(20) DEFAULT 'pending',
                        subject VARCHAR(255) NOT NULL,
                        description TEXT,
                        outcome TEXT,
                        due_date TIMESTAMPTZ,
                        completed_at TIMESTAMPTZ,
                        duration_minutes INTEGER,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ CRM tables created")
        except Exception as e:
            logging.warning(f"CRM migration warning: {e}")
        # ── Assets tables ──────────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS asset_categories (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        name VARCHAR(150) NOT NULL,
                        description TEXT,
                        depreciation_method VARCHAR(20) DEFAULT 'straight_line',
                        useful_life_years INTEGER DEFAULT 5,
                        salvage_percent FLOAT DEFAULT 10.0,
                        depreciation_rate FLOAT DEFAULT 20.0,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS assets (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        asset_code VARCHAR(50) NOT NULL,
                        name VARCHAR(255) NOT NULL,
                        description TEXT,
                        category_id UUID REFERENCES asset_categories(id),
                        status VARCHAR(20) DEFAULT 'active',
                        purchase_date DATE NOT NULL,
                        purchase_price FLOAT DEFAULT 0,
                        supplier VARCHAR(200),
                        invoice_no VARCHAR(100),
                        current_value FLOAT DEFAULT 0,
                        accumulated_depreciation FLOAT DEFAULT 0,
                        last_depreciation_date DATE,
                        location VARCHAR(200),
                        department VARCHAR(100),
                        assigned_to_id UUID REFERENCES users(id),
                        serial_number VARCHAR(100),
                        model_number VARCHAR(100),
                        brand VARCHAR(100),
                        warranty_expiry DATE,
                        disposal_date DATE,
                        disposal_value FLOAT,
                        disposal_reason TEXT,
                        notes TEXT,
                        image_url VARCHAR(500),
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS asset_depreciations (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        asset_id UUID NOT NULL REFERENCES assets(id),
                        period_year INTEGER NOT NULL,
                        period_month INTEGER NOT NULL,
                        depreciation_amount FLOAT NOT NULL,
                        book_value_before FLOAT NOT NULL,
                        book_value_after FLOAT NOT NULL,
                        depreciation_date DATE NOT NULL,
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS asset_maintenance (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        asset_id UUID NOT NULL REFERENCES assets(id),
                        maintenance_type VARCHAR(20) DEFAULT 'scheduled',
                        status VARCHAR(20) DEFAULT 'pending',
                        description TEXT NOT NULL,
                        done_by VARCHAR(200),
                        cost FLOAT DEFAULT 0,
                        scheduled_date DATE NOT NULL,
                        completed_date DATE,
                        next_maintenance_date DATE,
                        findings TEXT,
                        parts_replaced TEXT,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ Assets tables created")
        except Exception as e:
            logging.warning(f"Assets migration warning: {e}")
        # ── Services tables ────────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS service_contracts (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        contract_no VARCHAR(50) NOT NULL,
                        customer_name VARCHAR(200) NOT NULL,
                        customer_phone VARCHAR(30),
                        customer_email VARCHAR(255),
                        customer_address TEXT,
                        contract_type VARCHAR(20) DEFAULT 'amc',
                        status VARCHAR(20) DEFAULT 'draft',
                        title VARCHAR(255) NOT NULL,
                        description TEXT,
                        scope_of_work TEXT,
                        start_date DATE NOT NULL,
                        end_date DATE NOT NULL,
                        value FLOAT DEFAULT 0,
                        billing_cycle VARCHAR(20) DEFAULT 'monthly',
                        payment_terms INTEGER DEFAULT 30,
                        covered_items JSONB DEFAULT '[]'::jsonb,
                        inclusions TEXT,
                        exclusions TEXT,
                        visits_per_year INTEGER,
                        response_time_hours INTEGER,
                        assigned_team VARCHAR(200),
                        notes TEXT,
                        attachments JSONB DEFAULT '[]'::jsonb,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS job_cards (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        job_no VARCHAR(50) NOT NULL,
                        contract_id UUID REFERENCES service_contracts(id),
                        assigned_to_id UUID REFERENCES users(id),
                        status VARCHAR(20) DEFAULT 'open',
                        priority VARCHAR(10) DEFAULT 'medium',
                        customer_name VARCHAR(200) NOT NULL,
                        customer_phone VARCHAR(30),
                        customer_email VARCHAR(255),
                        customer_address TEXT,
                        title VARCHAR(255) NOT NULL,
                        problem_description TEXT,
                        equipment_name VARCHAR(200),
                        equipment_serial VARCHAR(100),
                        equipment_model VARCHAR(100),
                        reported_date DATE NOT NULL,
                        scheduled_date DATE,
                        started_at TIMESTAMPTZ,
                        completed_at TIMESTAMPTZ,
                        diagnosis TEXT,
                        resolution TEXT,
                        technician_notes TEXT,
                        is_billable BOOLEAN DEFAULT TRUE,
                        labour_cost FLOAT DEFAULT 0,
                        parts_cost FLOAT DEFAULT 0,
                        travel_cost FLOAT DEFAULT 0,
                        other_cost FLOAT DEFAULT 0,
                        discount FLOAT DEFAULT 0,
                        tax_amount FLOAT DEFAULT 0,
                        total_amount FLOAT DEFAULT 0,
                        invoice_no VARCHAR(50),
                        is_invoiced BOOLEAN DEFAULT FALSE,
                        customer_signature TEXT,
                        customer_rating INTEGER,
                        customer_feedback TEXT,
                        attachments JSONB DEFAULT '[]'::jsonb,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS job_card_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        job_card_id UUID NOT NULL REFERENCES job_cards(id),
                        item_type VARCHAR(20) DEFAULT 'labour',
                        name VARCHAR(255) NOT NULL,
                        description TEXT,
                        qty FLOAT DEFAULT 1,
                        unit VARCHAR(20) DEFAULT 'unit',
                        unit_price FLOAT DEFAULT 0,
                        discount FLOAT DEFAULT 0,
                        line_total FLOAT DEFAULT 0,
                        from_inventory BOOLEAN DEFAULT FALSE,
                        product_id UUID,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now(),
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ Services tables created")
        except Exception as e:
            logging.warning(f"Services migration warning: {e}")
        # ── Indenting tables ──────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS indent_principals (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        name VARCHAR(200) NOT NULL,
                        country VARCHAR(100),
                        contact_person VARCHAR(150),
                        email VARCHAR(200),
                        phone VARCHAR(50),
                        commission_rate NUMERIC(5,2) DEFAULT 5.00,
                        currency VARCHAR(10) DEFAULT 'USD',
                        payment_terms VARCHAR(200),
                        notes TEXT,
                        is_active BOOLEAN DEFAULT TRUE,
                        is_deleted BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now()
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS indent_orders (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        indent_number VARCHAR(50) NOT NULL,
                        principal_id UUID NOT NULL REFERENCES indent_principals(id),
                        buyer_name VARCHAR(200) NOT NULL,
                        buyer_contact VARCHAR(150),
                        buyer_email VARCHAR(200),
                        buyer_phone VARCHAR(50),
                        order_date DATE DEFAULT CURRENT_DATE,
                        expected_shipment DATE,
                        actual_shipment DATE,
                        status VARCHAR(30) DEFAULT 'draft',
                        currency VARCHAR(10) DEFAULT 'USD',
                        exchange_rate NUMERIC(10,4) DEFAULT 1.0000,
                        commission_rate NUMERIC(5,2) DEFAULT 5.00,
                        commission_status VARCHAR(20) DEFAULT 'pending',
                        commission_received_date DATE,
                        shipping_terms VARCHAR(50),
                        port_of_loading VARCHAR(100),
                        port_of_discharge VARCHAR(100),
                        notes TEXT,
                        is_deleted BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMPTZ DEFAULT now(),
                        updated_at TIMESTAMPTZ DEFAULT now()
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS indent_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        order_id UUID NOT NULL REFERENCES indent_orders(id),
                        description VARCHAR(300) NOT NULL,
                        specification TEXT,
                        quantity NUMERIC(12,3) DEFAULT 0,
                        unit VARCHAR(30),
                        unit_price NUMERIC(14,4) DEFAULT 0,
                        total_price NUMERIC(14,2) DEFAULT 0
                    )
                """))
            logging.info("✅ Indenting tables created")
        except Exception as e:
            logging.warning(f"Indenting migration warning: {e}")
        # ── POS tables ─────────────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS pos_sessions (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        session_number VARCHAR(50) NOT NULL,
                        cashier_id UUID NOT NULL REFERENCES users(id),
                        opened_at TIMESTAMPTZ,
                        closed_at TIMESTAMPTZ,
                        opening_cash NUMERIC(14,2) DEFAULT 0,
                        closing_cash NUMERIC(14,2),
                        total_sales NUMERIC(14,2) DEFAULT 0,
                        status VARCHAR(20) DEFAULT 'open',
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text(
                    "CREATE INDEX IF NOT EXISTS ix_pos_sessions_org ON pos_sessions(organization_id)"
                ))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS pos_sales (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        sale_number VARCHAR(50) NOT NULL,
                        session_id UUID NOT NULL REFERENCES pos_sessions(id),
                        customer_id UUID,
                        subtotal NUMERIC(14,2) DEFAULT 0,
                        discount_amount NUMERIC(14,2) DEFAULT 0,
                        tax_amount NUMERIC(14,2) DEFAULT 0,
                        total NUMERIC(14,2) DEFAULT 0,
                        paid_amount NUMERIC(14,2) DEFAULT 0,
                        change_amount NUMERIC(14,2) DEFAULT 0,
                        payment_method VARCHAR(20) DEFAULT 'cash',
                        status VARCHAR(20) DEFAULT 'completed',
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text(
                    "CREATE INDEX IF NOT EXISTS ix_pos_sales_org ON pos_sales(organization_id)"
                ))
                await cx.execute(text(
                    "CREATE INDEX IF NOT EXISTS ix_pos_sales_session ON pos_sales(session_id)"
                ))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS pos_sale_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        sale_id UUID NOT NULL REFERENCES pos_sales(id),
                        product_id UUID NOT NULL,
                        product_name VARCHAR(300) NOT NULL,
                        product_sku VARCHAR(100),
                        qty NUMERIC(12,3) NOT NULL,
                        unit_price NUMERIC(14,2) NOT NULL,
                        discount_pct NUMERIC(5,2) DEFAULT 0,
                        line_total NUMERIC(14,2) NOT NULL,
                        org_id UUID NOT NULL
                    )
                """))
                await cx.execute(text(
                    "CREATE INDEX IF NOT EXISTS ix_pos_sale_items_sale ON pos_sale_items(sale_id)"
                ))
            logging.info("✅ POS tables created")
        except Exception as e:
            logging.warning(f"POS migration warning: {e}")
        # ── Make org owners superusers (fix for permission system) ────────
        # Each org's first/only user (the owner who registered) should be superuser
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    UPDATE users u
                    SET is_superuser = TRUE
                    WHERE u.is_superuser = FALSE
                    AND NOT EXISTS (
                        SELECT 1 FROM users u2
                        WHERE u2.organization_id = u.organization_id
                        AND u2.created_at < u.created_at
                    )
                """))
            logging.info("✅ Org owners set as superuser")
        except Exception as e2:
            logging.warning(f"Owner superuser migration warning: {e2}")
        # ── NIC + email_verified columns (each in its own tx) ────────────────
        for stmt, desc in [
            ("ALTER TABLE users ADD COLUMN IF NOT EXISTS nic_hash VARCHAR(64)", "nic_hash column"),
            ("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT TRUE", "email_verified column"),
            ("UPDATE users SET email_verified = TRUE WHERE email_verified IS NULL", "email_verified backfill"),
            ("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_nic_hash ON users(nic_hash) WHERE nic_hash IS NOT NULL", "nic_hash index"),
        ]:
            try:
                async with engine.begin() as cx:
                    await cx.execute(text(stmt))
                logging.info(f"✅ {desc} done")
            except Exception as e2:
                logging.warning(f"Migration warning ({desc}): {e2}")
        # ── Hospital tables ────────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_patients (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        patient_number VARCHAR(20) NOT NULL,
                        name VARCHAR(255) NOT NULL,
                        age INTEGER,
                        gender VARCHAR(10),
                        phone VARCHAR(30),
                        address TEXT,
                        blood_group VARCHAR(10),
                        emergency_contact VARCHAR(255),
                        emergency_phone VARCHAR(30),
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_opd_visits (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        visit_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        doctor_id VARCHAR(255),
                        visit_date TIMESTAMPTZ,
                        chief_complaint TEXT,
                        diagnosis TEXT,
                        prescription TEXT,
                        notes TEXT,
                        fee_amount FLOAT DEFAULT 0,
                        status VARCHAR(20) DEFAULT 'waiting',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_ipd_admissions (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        admission_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        doctor_id VARCHAR(255),
                        ward VARCHAR(100),
                        bed_number VARCHAR(20),
                        admission_date TIMESTAMPTZ,
                        discharge_date TIMESTAMPTZ,
                        diagnosis TEXT,
                        notes TEXT,
                        daily_rate FLOAT DEFAULT 0,
                        total_charges FLOAT DEFAULT 0,
                        status VARCHAR(20) DEFAULT 'admitted',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_lab_tests (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        test_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        visit_id UUID REFERENCES hospital_opd_visits(id),
                        test_name VARCHAR(255) NOT NULL,
                        test_date TIMESTAMPTZ,
                        result TEXT,
                        normal_range VARCHAR(100),
                        status VARCHAR(20) DEFAULT 'pending',
                        fee FLOAT DEFAULT 0,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ Hospital tables created")
        except Exception as e:
            logging.warning(f"Hospital migration warning: {e}")
        # ── Hospital enterprise tables ─────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                # Patient new columns
                for col_sql in [
                    "ALTER TABLE hospital_patients ADD COLUMN IF NOT EXISTS date_of_birth DATE",
                    "ALTER TABLE hospital_patients ADD COLUMN IF NOT EXISTS mrn VARCHAR(30)",
                    "ALTER TABLE hospital_patients ADD COLUMN IF NOT EXISTS allergies TEXT",
                ]:
                    await cx.execute(text(col_sql))
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_doctors (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        doctor_number VARCHAR(20) NOT NULL,
                        name VARCHAR(255) NOT NULL,
                        specialization VARCHAR(200),
                        phone VARCHAR(30),
                        email VARCHAR(200),
                        qualification VARCHAR(300),
                        consultation_fee FLOAT DEFAULT 0,
                        availability TEXT,
                        status VARCHAR(20) DEFAULT 'active',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                # OPD new columns
                await cx.execute(text("ALTER TABLE hospital_opd_visits ADD COLUMN IF NOT EXISTS referring_doctor VARCHAR(255)"))
                await cx.execute(text("ALTER TABLE hospital_opd_visits ADD COLUMN IF NOT EXISTS doctor_uuid UUID REFERENCES hospital_doctors(id)"))
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_wards (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        name VARCHAR(100) NOT NULL,
                        ward_type VARCHAR(50),
                        total_beds INTEGER DEFAULT 0,
                        daily_rate FLOAT DEFAULT 0,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_beds (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        bed_number VARCHAR(20) NOT NULL,
                        ward_id UUID NOT NULL REFERENCES hospital_wards(id),
                        status VARCHAR(20) DEFAULT 'available',
                        patient_id UUID REFERENCES hospital_patients(id),
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                # IPD new columns
                await cx.execute(text("ALTER TABLE hospital_ipd_admissions ADD COLUMN IF NOT EXISTS ward_id UUID REFERENCES hospital_wards(id)"))
                await cx.execute(text("ALTER TABLE hospital_ipd_admissions ADD COLUMN IF NOT EXISTS bed_id UUID REFERENCES hospital_beds(id)"))
                await cx.execute(text("ALTER TABLE hospital_ipd_admissions ADD COLUMN IF NOT EXISTS attending_doctor_id UUID REFERENCES hospital_doctors(id)"))
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_appointments (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        appointment_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        doctor_id UUID NOT NULL REFERENCES hospital_doctors(id),
                        appointment_date DATE,
                        appointment_time VARCHAR(10),
                        type VARCHAR(30) DEFAULT 'opd',
                        status VARCHAR(20) DEFAULT 'scheduled',
                        notes TEXT,
                        fee FLOAT DEFAULT 0,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_pharmacy (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        medicine_name VARCHAR(255) NOT NULL,
                        generic_name VARCHAR(255),
                        category VARCHAR(100),
                        unit VARCHAR(30),
                        stock_qty FLOAT DEFAULT 0,
                        reorder_level FLOAT DEFAULT 10,
                        unit_price FLOAT DEFAULT 0,
                        expiry_date DATE,
                        batch_number VARCHAR(50),
                        manufacturer VARCHAR(200),
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_prescriptions (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        prescription_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        doctor_id UUID REFERENCES hospital_doctors(id),
                        visit_id UUID REFERENCES hospital_opd_visits(id),
                        prescribed_date DATE,
                        notes TEXT,
                        status VARCHAR(20) DEFAULT 'active',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_prescription_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        prescription_id UUID NOT NULL REFERENCES hospital_prescriptions(id),
                        medicine_id UUID REFERENCES hospital_pharmacy(id),
                        medicine_name VARCHAR(255) NOT NULL,
                        dosage VARCHAR(100),
                        duration VARCHAR(50),
                        qty_dispensed FLOAT DEFAULT 0,
                        dispensed BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_bills (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        bill_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        admission_id UUID REFERENCES hospital_ipd_admissions(id),
                        bill_date DATE,
                        subtotal FLOAT DEFAULT 0,
                        discount FLOAT DEFAULT 0,
                        tax FLOAT DEFAULT 0,
                        total FLOAT DEFAULT 0,
                        paid_amount FLOAT DEFAULT 0,
                        balance FLOAT DEFAULT 0,
                        payment_method VARCHAR(30) DEFAULT 'cash',
                        status VARCHAR(20) DEFAULT 'pending',
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_bill_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        bill_id UUID NOT NULL REFERENCES hospital_bills(id),
                        description VARCHAR(300) NOT NULL,
                        category VARCHAR(50),
                        qty FLOAT DEFAULT 1,
                        unit_price FLOAT DEFAULT 0,
                        total FLOAT DEFAULT 0,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_vitals (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        admission_id UUID REFERENCES hospital_ipd_admissions(id),
                        recorded_at TIMESTAMPTZ DEFAULT NOW(),
                        blood_pressure VARCHAR(20),
                        pulse INTEGER,
                        temperature FLOAT,
                        oxygen_saturation FLOAT,
                        weight FLOAT,
                        height FLOAT,
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_doctor_payroll (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        doctor_id UUID NOT NULL REFERENCES hospital_doctors(id),
                        month VARCHAR(20) NOT NULL,
                        consultations_count INTEGER DEFAULT 0,
                        consultation_revenue FLOAT DEFAULT 0,
                        fixed_salary FLOAT DEFAULT 0,
                        total_amount FLOAT DEFAULT 0,
                        status VARCHAR(20) DEFAULT 'pending',
                        payment_date DATE,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS hospital_ot_schedule (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        ot_number VARCHAR(20) NOT NULL,
                        patient_id UUID NOT NULL REFERENCES hospital_patients(id),
                        doctor_id UUID NOT NULL REFERENCES hospital_doctors(id),
                        procedure_name VARCHAR(300) NOT NULL,
                        scheduled_date DATE,
                        scheduled_time VARCHAR(10),
                        duration_minutes INTEGER DEFAULT 60,
                        anesthesia_type VARCHAR(100),
                        status VARCHAR(20) DEFAULT 'scheduled',
                        pre_op_notes TEXT,
                        post_op_notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            logging.info("✅ Hospital enterprise tables created")
        except Exception as e:
            logging.warning(f"Hospital enterprise migration warning: {e}")
        # ── School tables ──────────────────────────────────────────────────────
        try:
            async with engine.begin() as cx:
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS school_students (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        student_number VARCHAR(20) NOT NULL,
                        name VARCHAR(255) NOT NULL,
                        father_name VARCHAR(255),
                        class_name VARCHAR(50),
                        section VARCHAR(20),
                        dob DATE,
                        gender VARCHAR(10),
                        phone VARCHAR(30),
                        address TEXT,
                        admission_date DATE,
                        status VARCHAR(20) DEFAULT 'active',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS school_fee_collections (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        receipt_number VARCHAR(20) NOT NULL,
                        student_id UUID NOT NULL REFERENCES school_students(id),
                        month VARCHAR(50) NOT NULL,
                        amount FLOAT DEFAULT 0,
                        paid_amount FLOAT DEFAULT 0,
                        discount FLOAT DEFAULT 0,
                        balance FLOAT DEFAULT 0,
                        payment_date DATE,
                        payment_method VARCHAR(50),
                        status VARCHAR(20) DEFAULT 'unpaid',
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
                await cx.execute(text("""
                    CREATE TABLE IF NOT EXISTS school_attendance (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organization_id UUID NOT NULL REFERENCES organizations(id),
                        student_id UUID NOT NULL REFERENCES school_students(id),
                        date DATE NOT NULL,
                        status VARCHAR(20) DEFAULT 'present',
                        notes TEXT,
                        created_at TIMESTAMPTZ DEFAULT NOW(),
                        updated_at TIMESTAMPTZ DEFAULT NOW(),
                        is_deleted BOOLEAN DEFAULT FALSE,
                        deleted_at TIMESTAMPTZ
                    )
                """))
            # New school tables
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_teachers (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    teacher_number VARCHAR(20) NOT NULL,
                    name VARCHAR(200) NOT NULL,
                    subject VARCHAR(100),
                    phone VARCHAR(20),
                    email VARCHAR(200),
                    qualification VARCHAR(200),
                    join_date DATE,
                    salary FLOAT DEFAULT 0,
                    status VARCHAR(20) DEFAULT 'active',
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_classes (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    name VARCHAR(50) NOT NULL,
                    section VARCHAR(20),
                    class_teacher_id UUID REFERENCES school_teachers(id),
                    capacity INTEGER DEFAULT 40,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await cx.execute(text("""
                ALTER TABLE school_students ADD COLUMN IF NOT EXISTS class_id UUID REFERENCES school_classes(id)
            """))
            await cx.execute(text("""
                ALTER TABLE school_students ADD COLUMN IF NOT EXISTS roll_number VARCHAR(20)
            """))
            await cx.execute(text("""
                ALTER TABLE school_students ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500)
            """))
            await cx.execute(text("""
                ALTER TABLE school_fee_collections ADD COLUMN IF NOT EXISTS voucher_number VARCHAR(30)
            """))
            await cx.execute(text("""
                ALTER TABLE school_fee_collections ADD COLUMN IF NOT EXISTS due_date DATE
            """))
            await cx.execute(text("""
                ALTER TABLE school_fee_collections ADD COLUMN IF NOT EXISTS fee_type VARCHAR(30) DEFAULT 'tuition'
            """))
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_teacher_payroll (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    teacher_id UUID NOT NULL REFERENCES school_teachers(id),
                    month VARCHAR(20) NOT NULL,
                    basic_salary FLOAT DEFAULT 0,
                    allowances FLOAT DEFAULT 0,
                    deductions FLOAT DEFAULT 0,
                    net_salary FLOAT DEFAULT 0,
                    payment_date DATE,
                    payment_method VARCHAR(30) DEFAULT 'bank',
                    status VARCHAR(20) DEFAULT 'pending',
                    notes TEXT,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_subjects (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    name VARCHAR(100) NOT NULL,
                    code VARCHAR(20),
                    class_id UUID REFERENCES school_classes(id),
                    teacher_id UUID REFERENCES school_teachers(id),
                    marks_total INTEGER DEFAULT 100,
                    passing_marks INTEGER DEFAULT 40,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_timetable (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    class_id UUID NOT NULL REFERENCES school_classes(id),
                    day VARCHAR(20) NOT NULL,
                    period_number INTEGER NOT NULL,
                    start_time VARCHAR(10),
                    end_time VARCHAR(10),
                    subject_id UUID REFERENCES school_subjects(id),
                    teacher_id UUID REFERENCES school_teachers(id),
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_exams (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    name VARCHAR(200) NOT NULL,
                    class_id UUID REFERENCES school_classes(id),
                    start_date DATE,
                    end_date DATE,
                    status VARCHAR(20) DEFAULT 'upcoming',
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            await cx.execute(text("""
                CREATE TABLE IF NOT EXISTS school_exam_results (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    organization_id UUID NOT NULL REFERENCES organizations(id),
                    exam_id UUID NOT NULL REFERENCES school_exams(id),
                    student_id UUID NOT NULL REFERENCES school_students(id),
                    subject_id UUID NOT NULL REFERENCES school_subjects(id),
                    marks_obtained FLOAT DEFAULT 0,
                    grade VARCHAR(5),
                    remarks VARCHAR(200),
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    is_deleted BOOLEAN DEFAULT FALSE,
                    deleted_at TIMESTAMPTZ
                )
            """))
            logging.info("✅ School tables created")
        except Exception as e:
            logging.warning(f"School migration warning: {e}")
    except Exception as e:
        logging.warning(f"DB migration warning (non-fatal): {e}")
    yield
    await cache.disconnect()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_HOSTS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(TenantMiddleware)
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)


# ── Rate limiting (Redis-backed) ──────────────────────────────────────────────
@app.on_event("startup")
async def setup_rate_limiter():
    """Attach rate limiter after Redis is ready."""
    try:
        redis_client = cache._client  # reuse existing Redis connection
        app.add_middleware(RateLimitMiddleware, redis_client=redis_client)
    except Exception as e:
        logging.warning(f"Rate limiter not attached (non-fatal): {e}")


# ── Trial paywall middleware ──────────────────────────────────────────────────
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse as StarletteJSON
from app.core.security.auth import verify_token

_PAYWALL_EXEMPT = {
    "/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/demo",
    "/api/v1/auth/refresh", "/api/v1/auth/logout",
    "/api/v1/auth/trial-status", "/api/v1/auth/me",
    "/api/docs", "/api/redoc", "/api/openapi.json",
}

class TrialPaywallMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        path = request.url.path
        if not path.startswith("/api/v1/"):
            return await call_next(request)
        if any(path.startswith(p) for p in _PAYWALL_EXEMPT):
            return await call_next(request)
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return await call_next(request)
        token = auth_header[7:]
        payload = verify_token(token)
        if not payload:
            return await call_next(request)
        org_id = payload.get("org_id")
        if not org_id:
            return await call_next(request)
        try:
            from sqlalchemy import select as sa_select
            import uuid
            from app.core.database.base import AsyncSessionLocal
            from app.modules.auth.models.organization import Organization
            async with AsyncSessionLocal() as db:
                result = await db.execute(
                    sa_select(Organization).where(Organization.id == uuid.UUID(org_id))
                )
                org = result.scalar_one_or_none()
                if org and not org.is_demo and org.is_trial_expired:
                    return StarletteJSON(
                        status_code=402,
                        content={
                            "code": "TRIAL_EXPIRED",
                            "message": "Your 14-day free trial has expired. Please upgrade to continue.",
                        }
                    )
        except Exception:
            pass
        return await call_next(request)

app.add_middleware(TrialPaywallMiddleware)


@app.exception_handler(ERPException)
async def erp_exception_handler(request: Request, exc: ERPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.error_code or "ERROR",
            "message": exc.detail,
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    import traceback
    tb = traceback.format_exc()
    logging.error("Unhandled exception: %s\n%s", exc, tb)
    return JSONResponse(
        status_code=500,
        content={"error": "INTERNAL_ERROR", "message": str(exc), "trace": tb[-500:]},
    )


app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/debug/fix-ff-tables")
async def debug_fix_ff_tables():
    """Add deleted_at to all FF tables that are missing it."""
    import traceback
    results = {}
    try:
        from app.core.database.base import engine
        from sqlalchemy import text
        ff_tables = ["job_orders", "quotations", "rate_cards", "freight_invoices",
                     "containers", "shipments", "fleet_vehicles", "fleet_drivers",
                     "fleet_trips", "fleet_maintenance", "customs_declarations",
                     "hs_codes", "customs_documents"]
        for tbl in ff_tables:
            try:
                async with engine.begin() as cx:
                    await cx.execute(text(
                        f"ALTER TABLE {tbl} ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ"
                    ))
                results[tbl] = "ok"
            except Exception as e:
                results[tbl] = str(e)
    except Exception as e:
        return {"error": str(e)}
    return {"results": results}


@app.get("/debug/job-test")
async def debug_job_test():
    """Try inserting a test job and return real error."""
    import traceback
    try:
        from app.core.database.base import AsyncSessionLocal
        from app.modules.freight.models.job_order import JobOrder, JobType, JobStatus
        import uuid
        async with AsyncSessionLocal() as db:
            # Use a fixed org_id that exists
            result = await db.execute(__import__('sqlalchemy').text("SELECT id FROM organizations LIMIT 1"))
            row = result.fetchone()
            if not row:
                return {"error": "no orgs found"}
            org_id = row[0]
            j = JobOrder(
                organization_id=org_id,
                job_no=f"DEBUG-{uuid.uuid4().hex[:6].upper()}",
                job_type=JobType.IMPORT,
                status=JobStatus.DRAFT,
            )
            db.add(j)
            await db.commit()
            await db.refresh(j)
            return {"success": True, "job_id": str(j.id), "job_no": j.job_no}
    except Exception as e:
        return {"error": str(e), "traceback": traceback.format_exc()}


@app.get("/debug/tables")
async def debug_tables():
    """Temp debug endpoint — check if FF tables exist + columns."""
    try:
        from app.core.database.base import engine
        from sqlalchemy import text
        async with engine.connect() as conn:
            result = await conn.execute(text(
                "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name"
            ))
            tables = [r[0] for r in result.fetchall()]
            # Check job_orders columns
            cols_result = await conn.execute(text(
                "SELECT column_name, data_type FROM information_schema.columns WHERE table_name='job_orders' ORDER BY ordinal_position"
            ))
            job_cols = [{"col": r[0], "type": r[1]} for r in cols_result.fetchall()]
        return {"tables": tables, "job_orders_columns": job_cols}
    except Exception as e:
        return {"error": str(e)}


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@app.get("/debug/fix-user-columns")
async def fix_user_columns():
    """Force-add nic_hash + email_verified columns to users table."""
    from app.core.database.base import engine
    from sqlalchemy import text
    results = {}
    stmts = [
        ("ALTER TABLE users ADD COLUMN IF NOT EXISTS nic_hash VARCHAR(64)", "nic_hash"),
        ("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT TRUE", "email_verified"),
        ("UPDATE users SET email_verified = TRUE WHERE email_verified IS NULL", "backfill"),
        ("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_nic_hash ON users(nic_hash) WHERE nic_hash IS NOT NULL", "index"),
    ]
    for stmt, name in stmts:
        try:
            async with engine.begin() as cx:
                await cx.execute(text(stmt))
            results[name] = "ok"
        except Exception as e:
            results[name] = str(e)
    return results


@app.get("/debug/check-org")
async def check_org(email: str):
    """Debug: check org modules for a user email."""
    from app.core.database.base import engine
    from sqlalchemy import text
    async with engine.connect() as conn:
        result = await conn.execute(text("""
            SELECT o.id, o.slug, o.industry, o.enabled_modules, o.plan, o.status
            FROM organizations o
            JOIN users u ON u.organization_id = o.id
            WHERE u.email = :email LIMIT 1
        """), {"email": email.lower().strip()})
        row = result.fetchone()
        if not row:
            return {"found": False}
        return {
            "org_id": str(row[0]),
            "slug": row[1],
            "industry": row[2],
            "enabled_modules": row[3],
            "plan": row[4],
            "status": row[5],
        }


@app.get("/debug/check-user")
async def check_user(email: str):
    """Debug: check user record by email using raw SQL."""
    from app.core.database.base import engine
    from sqlalchemy import text
    async with engine.connect() as conn:
        result = await conn.execute(text(
            "SELECT id, email, status, failed_login_attempts, is_superuser, email_verified, hashed_password "
            "FROM users WHERE email = :email LIMIT 1"
        ), {"email": email.lower().strip()})
        row = result.fetchone()
        if not row:
            return {"found": False}
        return {
            "found": True,
            "id": str(row[0]),
            "email": row[1],
            "status": row[2],
            "failed_login_attempts": row[3],
            "is_superuser": row[4],
            "email_verified": row[5],
            "hash_prefix": row[6][:20] if row[6] else None,
        }


@app.get("/debug/delete-org")
async def delete_org(org_id: str, secret: str):
    """Hard delete an org and all its data. Requires admin secret."""
    if secret != settings.PLATFORM_ADMIN_SECRET:
        return {"error": "Unauthorized"}
    from app.core.database.base import engine
    from sqlalchemy import text
    async with engine.begin() as cx:
        # Delete in order to avoid FK violations
        for tbl in ["user_sessions", "user_roles", "role_permissions", "roles",
                    "organization_settings", "users"]:
            await cx.execute(text(f"DELETE FROM {tbl} WHERE organization_id = :oid"), {"oid": org_id})
        await cx.execute(text("DELETE FROM organizations WHERE id = :oid"), {"oid": org_id})
    return {"deleted": True, "org_id": org_id}


@app.post("/debug/create-platform-admin")
async def create_platform_admin(request: Request):
    """Create platform admin user (no org). Requires admin secret."""
    from app.core.database.base import engine
    from sqlalchemy import text
    from app.core.security import get_password_hash
    body = await request.json()
    secret = body.get("secret", "")
    if secret != settings.PLATFORM_ADMIN_SECRET:
        return {"error": "Unauthorized"}
    email = body.get("email", "").strip().lower()
    password = body.get("password", "")
    first_name = body.get("first_name", "Admin")
    last_name = body.get("last_name", "User")
    if not email or not password:
        return {"error": "email and password required"}
    hashed = get_password_hash(password)
    import uuid as _uuid
    user_id = str(_uuid.uuid4())
    async with engine.begin() as cx:
        # Check if exists
        existing = await cx.execute(text("SELECT id FROM users WHERE email = :e LIMIT 1"), {"e": email})
        row = existing.fetchone()
        if row:
            # Update password
            await cx.execute(text("UPDATE users SET hashed_password = :h WHERE email = :e"), {"h": hashed, "e": email})
            return {"updated": True, "email": email}
        # Get any existing org to use as dummy (platform admin needs org_id)
        existing_org = await cx.execute(text("SELECT id FROM organizations LIMIT 1"))
        org_row = existing_org.fetchone()
        if org_row:
            org_id = str(org_row[0])
        else:
            org_id = str(_uuid.uuid4())
            await cx.execute(text("""
                INSERT INTO organizations (id, name, slug, email, country, currency, plan, status, max_users, max_warehouses, is_demo, created_at, updated_at, is_deleted)
                VALUES (:id, 'Platform', 'platform', :email, 'Pakistan', 'PKR', 'TRIAL', 'TRIAL', 1, 1, false, NOW(), NOW(), false)
            """), {"id": org_id, "email": email})
        await cx.execute(text("""
            INSERT INTO users (id, organization_id, email, hashed_password, first_name, last_name, is_superuser, status, failed_login_attempts, email_verified, preferences, created_at, updated_at, is_deleted)
            VALUES (:id, :org_id, :email, :hash, :fn, :ln, true, 'ACTIVE', 0, true, '{}', NOW(), NOW(), false)
        """), {"id": user_id, "org_id": org_id, "email": email, "hash": hashed, "fn": first_name, "ln": last_name})
    return {"created": True, "email": email, "id": user_id}


@app.post("/debug/clear-all-data")
async def clear_all_data(request: Request):
    """Delete ALL orgs, users, and related data except platform admin user."""
    from app.core.database.base import engine
    from sqlalchemy import text
    body = await request.json()
    if body.get("secret") != settings.PLATFORM_ADMIN_SECRET:
        return {"error": "Unauthorized"}
    keep_user_id = body.get("keep_user_id")  # platform admin user id to keep
    results = {}
    tables = [
        "audit_logs", "user_sessions", "user_roles", "role_permissions", "roles",
        "organization_settings",
        "sales_order_items", "sales_orders", "invoices", "invoice_items",
        "payments", "price_list_items", "price_lists", "customers",
        "purchase_order_items", "purchase_orders", "grn_items", "grns", "vendors",
        "attendance", "payroll_items", "payroll_runs", "employees",
        "stock_movements", "stock_levels", "product_variants", "products", "warehouses",
        "journal_lines", "journal_entries", "accounts", "expenses",
        "job_orders", "quotations", "rate_cards", "freight_invoices",
        "containers", "shipments", "fleet_trips", "fleet_maintenance",
        "fleet_vehicles", "fleet_drivers",
        "customs_documents", "customs_declarations", "hs_codes",
    ]
    for tbl in tables:
        try:
            async with engine.begin() as cx:
                await cx.execute(text(f"DELETE FROM {tbl}"))
            results[tbl] = "ok"
        except Exception as e:
            results[tbl] = str(e)[:60]

    # Delete users except platform admin
    try:
        async with engine.begin() as cx:
            if keep_user_id:
                await cx.execute(text("DELETE FROM users WHERE id != :uid"), {"uid": keep_user_id})
            else:
                await cx.execute(text("DELETE FROM users"))
        results["users"] = "ok"
    except Exception as e:
        results["users"] = str(e)[:60]

    # Delete all orgs
    try:
        async with engine.begin() as cx:
            await cx.execute(text("DELETE FROM organizations"))
        results["organizations"] = "ok"
    except Exception as e:
        results["organizations"] = str(e)[:60]

    return {"cleared": True, "kept_user": keep_user_id, "results": results}


@app.get("/")
async def root():
    return {"message": f"Welcome to {settings.APP_NAME} API", "docs": "/api/docs"}
