"""002 fee voucher templates

Revision ID: 002
Revises: 001
Create Date: 2026-06-22
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid

revision = '002'
down_revision = '001_initial_billing'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    existing_tables = inspector.get_table_names()
    existing_indexes = {
        idx['name']
        for tbl in existing_tables
        for idx in inspector.get_indexes(tbl)
    }

    if 'fee_voucher_templates' not in existing_tables:
        op.create_table(
            'fee_voucher_templates',
            sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
            sa.Column('organization_id', UUID(as_uuid=True), nullable=False, index=True),
            sa.Column('name', sa.String(200), nullable=False),
            sa.Column('template_image', sa.Text, nullable=True),
            sa.Column('image_width', sa.Integer, nullable=True),
            sa.Column('image_height', sa.Integer, nullable=True),
            sa.Column('field_mappings', JSONB, nullable=True),
            sa.Column('copy_labels', JSONB, nullable=True),
            sa.Column('is_active', sa.Boolean, default=True),
            sa.Column('notes', sa.String(500), nullable=True),
            sa.Column('is_deleted', sa.Boolean, default=False),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column('updated_at', sa.DateTime(timezone=True), onupdate=sa.func.now()),
        )

    if 'ix_fee_voucher_templates_org' not in existing_indexes:
        op.create_index('ix_fee_voucher_templates_org', 'fee_voucher_templates', ['organization_id'])

    # Also create pick_lists and pick_items if not exists (from order picking module)
    op.execute("""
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
        )
    """)
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_pick_lists_org ON pick_lists(organization_id);
        CREATE INDEX IF NOT EXISTS ix_pick_lists_order ON pick_lists(sales_order_id);
    """)
    op.execute("""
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
        )
    """)
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_pick_items_list ON pick_items(pick_list_id);
    """)


def downgrade():
    op.drop_table('fee_voucher_templates')
    op.drop_table('pick_items')
    op.drop_table('pick_lists')
