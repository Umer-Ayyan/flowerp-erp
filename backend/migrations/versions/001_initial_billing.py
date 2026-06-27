"""Initial billing migration — organizations billing columns + payment_requests table.

Revision ID: 001_initial_billing
Revises:
Create Date: 2026-06-21
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "001_initial_billing"
down_revision = "000_create_base_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── organizations: billing columns ─────────────────────────────────────────
    op.execute("""
        ALTER TABLE organizations
            ADD COLUMN IF NOT EXISTS subscription_ends_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS website VARCHAR(255);
    """)

    # ── payment_requests table ─────────────────────────────────────────────────
    op.execute("""
        CREATE TABLE IF NOT EXISTS payment_requests (
            id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            is_deleted      BOOLEAN NOT NULL DEFAULT FALSE,
            organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
            plan            VARCHAR(50) NOT NULL,
            amount          FLOAT NOT NULL,
            payment_method  VARCHAR(50) NOT NULL,
            transaction_id  VARCHAR(200) NOT NULL,
            screenshot_url  VARCHAR(500),
            notes           TEXT,
            status          VARCHAR(20) NOT NULL DEFAULT 'pending',
            reviewed_by     VARCHAR(255),
            reviewed_at     TIMESTAMPTZ,
            rejection_reason TEXT
        );
    """)

    op.execute("CREATE INDEX IF NOT EXISTS idx_payment_requests_org_id ON payment_requests(organization_id);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON payment_requests(status);")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS payment_requests;")
    op.execute("ALTER TABLE organizations DROP COLUMN IF EXISTS subscription_ends_at;")
    op.execute("ALTER TABLE organizations DROP COLUMN IF EXISTS website;")
