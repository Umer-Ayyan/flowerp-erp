"""Industry modules: rice, chemical, trading, and existing industry tables

Revision ID: 003_industry_modules
Revises: 002
Create Date: 2026-06-22
"""
from alembic import op
import sqlalchemy as sa

revision = "003_industry_modules"
down_revision = None  # adjust to your last migration ID
branch_labels = None
depends_on = None


def upgrade():
    # ── Rice Mill Tables ──────────────────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS rice_paddy_lots (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            lot_number VARCHAR(50) NOT NULL,
            variety VARCHAR(100) NOT NULL,
            source_farm VARCHAR(200),
            quantity_kg FLOAT DEFAULT 0,
            purchase_price_per_kg FLOAT DEFAULT 0,
            purchase_date DATE,
            status VARCHAR(20) DEFAULT 'received',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_rice_paddy_lots_org ON rice_paddy_lots(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS rice_milling_records (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            lot_id UUID NOT NULL REFERENCES rice_paddy_lots(id),
            mill_date DATE,
            paddy_qty_kg FLOAT DEFAULT 0,
            rice_yield_kg FLOAT DEFAULT 0,
            bran_qty_kg FLOAT DEFAULT 0,
            husk_qty_kg FLOAT DEFAULT 0,
            broken_pct FLOAT DEFAULT 0,
            moisture_pct FLOAT DEFAULT 0,
            miller_name VARCHAR(200),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_rice_milling_records_org ON rice_milling_records(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS rice_stock (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            variety VARCHAR(100) NOT NULL,
            grade VARCHAR(20) DEFAULT 'standard',
            quantity_bags FLOAT DEFAULT 0,
            bag_weight_kg FLOAT DEFAULT 50,
            price_per_bag FLOAT DEFAULT 0,
            warehouse_location VARCHAR(200),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_rice_stock_org ON rice_stock(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS rice_orders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            order_number VARCHAR(50) NOT NULL,
            buyer_name VARCHAR(200) NOT NULL,
            buyer_phone VARCHAR(30),
            variety VARCHAR(100),
            grade VARCHAR(20),
            bags_ordered FLOAT DEFAULT 0,
            bags_delivered FLOAT DEFAULT 0,
            price_per_bag FLOAT DEFAULT 0,
            total_amount FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'pending',
            order_date DATE,
            delivery_date DATE,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_rice_orders_org ON rice_orders(organization_id)")

    # ── Chemical / Paint Tables ───────────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS chemical_products (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            product_code VARCHAR(50) NOT NULL,
            name VARCHAR(255) NOT NULL,
            category VARCHAR(30) DEFAULT 'paint',
            unit VARCHAR(30) DEFAULT 'ltr',
            cost_price FLOAT DEFAULT 0,
            sale_price FLOAT DEFAULT 0,
            current_stock FLOAT DEFAULT 0,
            min_stock FLOAT DEFAULT 0,
            hazard_class VARCHAR(50),
            storage_temp VARCHAR(50),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_chemical_products_org ON chemical_products(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS chemical_batch_productions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            batch_number VARCHAR(50) NOT NULL,
            product_id UUID NOT NULL REFERENCES chemical_products(id),
            production_date DATE,
            quantity_produced FLOAT DEFAULT 0,
            unit VARCHAR(30) DEFAULT 'ltr',
            raw_materials_cost FLOAT DEFAULT 0,
            labour_cost FLOAT DEFAULT 0,
            total_cost FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'planned',
            qc_passed BOOLEAN,
            qc_notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_chemical_batch_productions_org ON chemical_batch_productions(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS chemical_orders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            order_number VARCHAR(50) NOT NULL,
            customer_name VARCHAR(200) NOT NULL,
            customer_phone VARCHAR(30),
            order_date DATE,
            delivery_date DATE,
            status VARCHAR(20) DEFAULT 'pending',
            total_amount FLOAT DEFAULT 0,
            items JSONB DEFAULT '[]'::jsonb,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_chemical_orders_org ON chemical_orders(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS chemical_raw_materials (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            material_name VARCHAR(200) NOT NULL,
            supplier VARCHAR(200),
            quantity FLOAT DEFAULT 0,
            unit VARCHAR(30) DEFAULT 'kg',
            cost_per_unit FLOAT DEFAULT 0,
            reorder_level FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_chemical_raw_materials_org ON chemical_raw_materials(organization_id)")

    # ── Trading / Import-Export Tables ────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS trading_deals (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            deal_number VARCHAR(50) NOT NULL,
            deal_type VARCHAR(20) DEFAULT 'local',
            commodity VARCHAR(200) NOT NULL,
            quantity FLOAT DEFAULT 0,
            unit VARCHAR(30) DEFAULT 'MT',
            buying_price FLOAT DEFAULT 0,
            selling_price FLOAT DEFAULT 0,
            margin FLOAT DEFAULT 0,
            supplier_name VARCHAR(200),
            buyer_name VARCHAR(200),
            origin_country VARCHAR(100),
            destination_country VARCHAR(100),
            status VARCHAR(20) DEFAULT 'negotiating',
            deal_date DATE,
            delivery_date DATE,
            lc_number VARCHAR(100),
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_trading_deals_org ON trading_deals(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS trading_deal_payments (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            deal_id UUID NOT NULL REFERENCES trading_deals(id),
            payment_date DATE,
            amount FLOAT DEFAULT 0,
            payment_type VARCHAR(20) DEFAULT 'partial',
            bank_reference VARCHAR(100),
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_trading_deal_payments_org ON trading_deal_payments(organization_id)")

    op.execute("""
        CREATE TABLE IF NOT EXISTS trading_commodity_prices (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            commodity VARCHAR(200) NOT NULL,
            unit VARCHAR(30) DEFAULT 'MT',
            buy_price FLOAT DEFAULT 0,
            sell_price FLOAT DEFAULT 0,
            market VARCHAR(100),
            date DATE,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_trading_commodity_prices_org ON trading_commodity_prices(organization_id)")

    # ── Automotive Tables (IF NOT EXISTS) ─────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS automotive_vehicles (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            reg_number VARCHAR(50) NOT NULL,
            make VARCHAR(100),
            model VARCHAR(100),
            year INTEGER,
            color VARCHAR(50),
            chassis_no VARCHAR(100),
            engine_no VARCHAR(100),
            customer_name VARCHAR(200),
            customer_phone VARCHAR(30),
            status VARCHAR(20) DEFAULT 'active',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS automotive_job_cards (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            job_number VARCHAR(50) NOT NULL,
            vehicle_id UUID REFERENCES automotive_vehicles(id),
            customer_name VARCHAR(200),
            customer_phone VARCHAR(30),
            status VARCHAR(20) DEFAULT 'open',
            complaint TEXT,
            diagnosis TEXT,
            technician VARCHAR(200),
            labour_cost FLOAT DEFAULT 0,
            parts_cost FLOAT DEFAULT 0,
            total_amount FLOAT DEFAULT 0,
            open_date DATE,
            close_date DATE,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS automotive_job_card_items (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            job_card_id UUID NOT NULL REFERENCES automotive_job_cards(id),
            item_type VARCHAR(20) DEFAULT 'part',
            description VARCHAR(300) NOT NULL,
            qty FLOAT DEFAULT 1,
            unit_price FLOAT DEFAULT 0,
            total FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS automotive_spare_parts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            part_number VARCHAR(50) NOT NULL,
            name VARCHAR(255) NOT NULL,
            brand VARCHAR(100),
            category VARCHAR(100),
            unit VARCHAR(20) DEFAULT 'pcs',
            cost_price FLOAT DEFAULT 0,
            sale_price FLOAT DEFAULT 0,
            stock_qty FLOAT DEFAULT 0,
            min_stock FLOAT DEFAULT 0,
            location VARCHAR(100),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)

    # ── Steel Tables (IF NOT EXISTS) ──────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS steel_products (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            product_code VARCHAR(50) NOT NULL,
            name VARCHAR(255) NOT NULL,
            category VARCHAR(100),
            grade VARCHAR(50),
            size_spec VARCHAR(100),
            unit VARCHAR(20) DEFAULT 'ton',
            cost_price FLOAT DEFAULT 0,
            sale_price FLOAT DEFAULT 0,
            stock_qty FLOAT DEFAULT 0,
            min_stock FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS steel_orders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            order_number VARCHAR(50) NOT NULL,
            customer_name VARCHAR(200) NOT NULL,
            customer_phone VARCHAR(30),
            order_date DATE,
            delivery_date DATE,
            status VARCHAR(20) DEFAULT 'pending',
            total_amount FLOAT DEFAULT 0,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)

    # ── Real Estate Tables (IF NOT EXISTS) ────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS real_estate_properties (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            property_code VARCHAR(50) NOT NULL,
            name VARCHAR(255) NOT NULL,
            property_type VARCHAR(50),
            address TEXT,
            city VARCHAR(100),
            total_area FLOAT,
            area_unit VARCHAR(20) DEFAULT 'sqft',
            status VARCHAR(20) DEFAULT 'available',
            total_units INTEGER DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS real_estate_units (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            property_id UUID NOT NULL REFERENCES real_estate_properties(id),
            unit_number VARCHAR(50) NOT NULL,
            floor VARCHAR(20),
            unit_type VARCHAR(50),
            area FLOAT,
            area_unit VARCHAR(20) DEFAULT 'sqft',
            status VARCHAR(20) DEFAULT 'available',
            sale_price FLOAT DEFAULT 0,
            rent_per_month FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS real_estate_bookings (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            booking_number VARCHAR(50) NOT NULL,
            unit_id UUID NOT NULL REFERENCES real_estate_units(id),
            customer_name VARCHAR(200) NOT NULL,
            customer_phone VARCHAR(30),
            customer_cnic VARCHAR(20),
            booking_date DATE,
            total_price FLOAT DEFAULT 0,
            booking_amount FLOAT DEFAULT 0,
            balance FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'booked',
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS real_estate_installments (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            booking_id UUID NOT NULL REFERENCES real_estate_bookings(id),
            installment_number INTEGER,
            due_date DATE,
            amount FLOAT DEFAULT 0,
            paid_amount FLOAT DEFAULT 0,
            paid_date DATE,
            status VARCHAR(20) DEFAULT 'pending',
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)

    # ── Textile Tables (IF NOT EXISTS) ────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS textile_yarn_lots (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            lot_number VARCHAR(50) NOT NULL,
            yarn_type VARCHAR(100),
            count VARCHAR(30),
            supplier VARCHAR(200),
            quantity_kg FLOAT DEFAULT 0,
            cost_per_kg FLOAT DEFAULT 0,
            purchase_date DATE,
            status VARCHAR(20) DEFAULT 'in_stock',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS textile_production_orders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            order_number VARCHAR(50) NOT NULL,
            product_type VARCHAR(100),
            design VARCHAR(200),
            quantity_meters FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'planned',
            start_date DATE,
            end_date DATE,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS textile_fabric_stock (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            fabric_type VARCHAR(100) NOT NULL,
            design VARCHAR(200),
            color VARCHAR(100),
            quantity_meters FLOAT DEFAULT 0,
            cost_per_meter FLOAT DEFAULT 0,
            sale_price_per_meter FLOAT DEFAULT 0,
            warehouse_location VARCHAR(200),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)

    # ── Pharma Tables (IF NOT EXISTS) ─────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS pharma_batches (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            batch_number VARCHAR(50) NOT NULL,
            product_name VARCHAR(255) NOT NULL,
            generic_name VARCHAR(255),
            formula_id UUID,
            manufacture_date DATE,
            expiry_date DATE,
            quantity FLOAT DEFAULT 0,
            unit VARCHAR(30) DEFAULT 'pcs',
            status VARCHAR(20) DEFAULT 'active',
            qc_status VARCHAR(20) DEFAULT 'pending',
            storage_condition VARCHAR(100),
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS pharma_formulas (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            formula_code VARCHAR(50) NOT NULL,
            product_name VARCHAR(255) NOT NULL,
            dosage_form VARCHAR(100),
            strength VARCHAR(50),
            ingredients JSONB DEFAULT '[]'::jsonb,
            manufacturing_steps TEXT,
            shelf_life_months INTEGER DEFAULT 24,
            storage_temp VARCHAR(50),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS pharma_quality_checks (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            batch_id UUID NOT NULL REFERENCES pharma_batches(id),
            check_date DATE,
            parameter VARCHAR(100) NOT NULL,
            specification VARCHAR(200),
            result VARCHAR(200),
            passed BOOLEAN,
            checked_by VARCHAR(200),
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS pharma_recalls (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL,
            recall_number VARCHAR(50) NOT NULL,
            batch_id UUID NOT NULL REFERENCES pharma_batches(id),
            reason TEXT NOT NULL,
            recall_date DATE,
            status VARCHAR(20) DEFAULT 'initiated',
            quantity_recalled FLOAT DEFAULT 0,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )
    """)


def downgrade():
    # Drop in reverse dependency order
    for tbl in [
        "pharma_recalls", "pharma_quality_checks", "pharma_formulas", "pharma_batches",
        "textile_fabric_stock", "textile_production_orders", "textile_yarn_lots",
        "real_estate_installments", "real_estate_bookings", "real_estate_units", "real_estate_properties",
        "steel_orders", "steel_products",
        "automotive_spare_parts", "automotive_job_card_items", "automotive_job_cards", "automotive_vehicles",
        "trading_commodity_prices", "trading_deal_payments", "trading_deals",
        "chemical_raw_materials", "chemical_orders", "chemical_batch_productions", "chemical_products",
        "rice_orders", "rice_stock", "rice_milling_records", "rice_paddy_lots",
    ]:
        op.execute(f"DROP TABLE IF EXISTS {tbl} CASCADE")
