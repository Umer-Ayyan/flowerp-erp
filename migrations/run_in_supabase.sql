-- ============================================================
-- FlowERP — Full Migration SQL
-- Run this in Supabase Dashboard > SQL Editor
-- ============================================================

-- ── 001: Billing ─────────────────────────────────────────────
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS subscription_ends_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS website VARCHAR(255);

CREATE TABLE IF NOT EXISTS payment_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan VARCHAR(50) NOT NULL DEFAULT 'starter',
    amount FLOAT NOT NULL DEFAULT 0,
    payment_method VARCHAR(50),
    transaction_id VARCHAR(200),
    screenshot_url VARCHAR(500),
    notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    reviewed_by VARCHAR(255),
    reviewed_at TIMESTAMPTZ,
    rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_payment_requests_org ON payment_requests(organization_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON payment_requests(status);

-- ── 002: Fee Voucher Templates + Order Picking ───────────────
CREATE TABLE IF NOT EXISTS fee_voucher_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name VARCHAR(200) NOT NULL,
    template_image TEXT,
    image_width INTEGER,
    image_height INTEGER,
    field_mappings JSONB,
    copy_labels JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    notes VARCHAR(500),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_fee_voucher_templates_org ON fee_voucher_templates(organization_id);

CREATE TABLE IF NOT EXISTS pick_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    pick_number VARCHAR(50) NOT NULL,
    sales_order_id UUID NOT NULL,
    sales_order_number VARCHAR(50) NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    warehouse_id UUID,
    warehouse_name VARCHAR(200),
    assigned_to VARCHAR(200),
    status VARCHAR(50) DEFAULT 'pending',
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_pick_lists_org ON pick_lists(organization_id);

CREATE TABLE IF NOT EXISTS pick_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    pick_list_id UUID NOT NULL REFERENCES pick_lists(id),
    sales_order_item_id UUID,
    product_id UUID,
    product_name VARCHAR(300) NOT NULL,
    sku VARCHAR(100),
    location VARCHAR(200),
    quantity_ordered NUMERIC(14,4) NOT NULL,
    quantity_picked NUMERIC(14,4) DEFAULT 0,
    unit VARCHAR(30) DEFAULT 'pcs',
    status VARCHAR(50) DEFAULT 'pending',
    picked_at TIMESTAMPTZ,
    notes VARCHAR(500),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_pick_items_list ON pick_items(pick_list_id);

-- ── 003: Rice Mill ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rice_paddy_lots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    lot_number VARCHAR(50) NOT NULL,
    variety VARCHAR(100),
    source_farm VARCHAR(200),
    quantity_kg NUMERIC(14,2) DEFAULT 0,
    purchase_price_per_kg NUMERIC(14,4) DEFAULT 0,
    purchase_date DATE,
    status VARCHAR(30) DEFAULT 'received',
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS rice_milling_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    lot_id UUID REFERENCES rice_paddy_lots(id),
    mill_date DATE,
    paddy_qty_kg NUMERIC(14,2) DEFAULT 0,
    rice_yield_kg NUMERIC(14,2) DEFAULT 0,
    bran_qty_kg NUMERIC(14,2) DEFAULT 0,
    husk_qty_kg NUMERIC(14,2) DEFAULT 0,
    broken_pct NUMERIC(5,2) DEFAULT 0,
    moisture_pct NUMERIC(5,2) DEFAULT 0,
    miller_name VARCHAR(200),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS rice_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    variety VARCHAR(100),
    grade VARCHAR(50) DEFAULT 'standard',
    quantity_bags INTEGER DEFAULT 0,
    bag_weight_kg NUMERIC(10,2) DEFAULT 50,
    price_per_bag NUMERIC(14,2) DEFAULT 0,
    warehouse_location VARCHAR(200),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS rice_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    order_number VARCHAR(50) NOT NULL,
    buyer_name VARCHAR(200),
    buyer_phone VARCHAR(30),
    variety VARCHAR(100),
    grade VARCHAR(50),
    bags_ordered INTEGER DEFAULT 0,
    bags_delivered INTEGER DEFAULT 0,
    price_per_bag NUMERIC(14,2) DEFAULT 0,
    total_amount NUMERIC(14,2) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'pending',
    order_date DATE,
    delivery_date DATE,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ── 004: Chemical/Paint ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS chemical_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    product_code VARCHAR(50),
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    unit VARCHAR(30) DEFAULT 'kg',
    cost_price NUMERIC(14,4) DEFAULT 0,
    sale_price NUMERIC(14,4) DEFAULT 0,
    current_stock NUMERIC(14,2) DEFAULT 0,
    min_stock NUMERIC(14,2) DEFAULT 0,
    hazard_class VARCHAR(50),
    storage_temp VARCHAR(50),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS chemical_batch_productions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    batch_number VARCHAR(50),
    product_id UUID REFERENCES chemical_products(id),
    production_date DATE,
    quantity_produced NUMERIC(14,2) DEFAULT 0,
    unit VARCHAR(30),
    raw_materials_cost NUMERIC(14,2) DEFAULT 0,
    labour_cost NUMERIC(14,2) DEFAULT 0,
    total_cost NUMERIC(14,2) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'planned',
    qc_passed BOOLEAN,
    qc_notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS chemical_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    order_number VARCHAR(50),
    customer_name VARCHAR(200),
    customer_phone VARCHAR(30),
    order_date DATE,
    delivery_date DATE,
    status VARCHAR(30) DEFAULT 'pending',
    total_amount NUMERIC(14,2) DEFAULT 0,
    items JSONB,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS chemical_raw_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    material_name VARCHAR(255) NOT NULL,
    supplier VARCHAR(200),
    quantity NUMERIC(14,2) DEFAULT 0,
    unit VARCHAR(30) DEFAULT 'kg',
    cost_per_unit NUMERIC(14,4) DEFAULT 0,
    reorder_level NUMERIC(14,2) DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ── 005: Trading / Import-Export ─────────────────────────────
CREATE TABLE IF NOT EXISTS trading_deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    deal_number VARCHAR(50) NOT NULL,
    deal_type VARCHAR(30) DEFAULT 'local',
    commodity VARCHAR(200),
    quantity NUMERIC(14,2) DEFAULT 0,
    unit VARCHAR(30),
    buying_price NUMERIC(14,4) DEFAULT 0,
    selling_price NUMERIC(14,4) DEFAULT 0,
    margin NUMERIC(14,4) DEFAULT 0,
    supplier_name VARCHAR(200),
    buyer_name VARCHAR(200),
    origin_country VARCHAR(100),
    destination_country VARCHAR(100),
    status VARCHAR(30) DEFAULT 'negotiating',
    deal_date DATE,
    delivery_date DATE,
    lc_number VARCHAR(100),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS trading_deal_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    deal_id UUID REFERENCES trading_deals(id),
    payment_date DATE,
    amount NUMERIC(14,2) DEFAULT 0,
    payment_type VARCHAR(30) DEFAULT 'partial',
    bank_reference VARCHAR(200),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS trading_commodity_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    commodity VARCHAR(200) NOT NULL,
    unit VARCHAR(30),
    buy_price NUMERIC(14,4) DEFAULT 0,
    sell_price NUMERIC(14,4) DEFAULT 0,
    market VARCHAR(100),
    date DATE,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ── 006: Automotive ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS automotive_vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    reg_number VARCHAR(30) NOT NULL,
    make VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    year INTEGER,
    color VARCHAR(50),
    engine_no VARCHAR(100),
    chassis_no VARCHAR(100),
    customer_name VARCHAR(255),
    customer_phone VARCHAR(30),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS automotive_job_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    job_number VARCHAR(30) NOT NULL,
    vehicle_id UUID REFERENCES automotive_vehicles(id),
    customer_name VARCHAR(255),
    customer_phone VARCHAR(30),
    date_in DATE,
    date_out DATE,
    odometer_in INTEGER,
    odometer_out INTEGER,
    complaint TEXT,
    diagnosis TEXT,
    technician_name VARCHAR(255),
    status VARCHAR(30) DEFAULT 'received',
    estimated_cost FLOAT DEFAULT 0,
    total_parts_cost FLOAT DEFAULT 0,
    total_labour_cost FLOAT DEFAULT 0,
    discount FLOAT DEFAULT 0,
    total_amount FLOAT DEFAULT 0,
    is_paid BOOLEAN DEFAULT FALSE,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS automotive_job_card_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    job_card_id UUID NOT NULL REFERENCES automotive_job_cards(id),
    item_type VARCHAR(20) DEFAULT 'part',
    description VARCHAR(500),
    part_number VARCHAR(100),
    quantity FLOAT DEFAULT 1,
    unit_price FLOAT DEFAULT 0,
    total_price FLOAT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS automotive_spare_parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    part_number VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    compatible_models TEXT,
    quantity INTEGER DEFAULT 0,
    min_stock INTEGER DEFAULT 2,
    cost_price FLOAT DEFAULT 0,
    sale_price FLOAT DEFAULT 0,
    supplier VARCHAR(255),
    location VARCHAR(100),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ── 007: Steel ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS steel_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    product_code VARCHAR(50),
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    grade VARCHAR(100),
    unit VARCHAR(30) DEFAULT 'ton',
    weight_per_unit FLOAT DEFAULT 1,
    cost_price FLOAT DEFAULT 0,
    sale_price FLOAT DEFAULT 0,
    stock_quantity FLOAT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS steel_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    order_number VARCHAR(50),
    order_type VARCHAR(20) DEFAULT 'sale',
    party_name VARCHAR(200),
    party_phone VARCHAR(30),
    product_id UUID,
    quantity FLOAT DEFAULT 0,
    unit VARCHAR(30),
    price_per_unit FLOAT DEFAULT 0,
    total_weight FLOAT DEFAULT 0,
    total_amount FLOAT DEFAULT 0,
    status VARCHAR(30) DEFAULT 'pending',
    order_date DATE,
    delivery_date DATE,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ── 008: Real Estate ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS real_estate_properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    name VARCHAR(255) NOT NULL,
    property_type VARCHAR(50),
    location VARCHAR(500),
    total_units INTEGER DEFAULT 0,
    status VARCHAR(30) DEFAULT 'active',
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS real_estate_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    property_id UUID REFERENCES real_estate_properties(id),
    unit_number VARCHAR(50),
    floor VARCHAR(50),
    area_sqft FLOAT,
    price NUMERIC(14,2) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'available',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS real_estate_bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    unit_id UUID REFERENCES real_estate_units(id),
    booking_number VARCHAR(50),
    customer_name VARCHAR(200),
    customer_phone VARCHAR(30),
    total_price NUMERIC(14,2) DEFAULT 0,
    down_payment NUMERIC(14,2) DEFAULT 0,
    installment_months INTEGER DEFAULT 12,
    status VARCHAR(30) DEFAULT 'active',
    booking_date DATE,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS real_estate_installments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    tenant_id UUID,
    booking_id UUID REFERENCES real_estate_bookings(id),
    installment_number INTEGER,
    due_date DATE,
    amount NUMERIC(14,2) DEFAULT 0,
    paid_date DATE,
    is_paid BOOLEAN DEFAULT FALSE,
    notes VARCHAR(500),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ── Done ─────────────────────────────────────────────────────
-- All tables created successfully with IF NOT EXISTS guards.
-- Safe to run multiple times.
