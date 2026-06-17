"""
Pre-start migration script — runs before uvicorn.
Adds any missing columns safely with IF NOT EXISTS.
Usage: python migrate.py
"""
import asyncio
import logging
import os

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)


async def run_migrations():
    from sqlalchemy.ext.asyncio import create_async_engine
    from sqlalchemy import text

    db_url = os.environ.get("DATABASE_URL_ASYNC") or os.environ.get("DATABASE_URL", "")
    if not db_url:
        log.error("DATABASE_URL_ASYNC not set — skipping migrations")
        return

    engine = create_async_engine(
        db_url,
        echo=False,
        connect_args={"prepare_threshold": None},
    )

    migrations = [
        # Organizations table
        "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE",
        "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ",
        "UPDATE organizations SET max_warehouses = 2 WHERE plan = 'trial' AND max_warehouses = 1",

        # Audit logs table
        """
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
        """,
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_org_id ON audit_logs(org_id)",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_user_id ON audit_logs(user_id)",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action)",

        # Set superadmin by env var email
        """
        UPDATE users SET is_superuser = TRUE
        WHERE email = current_setting('app.admin_email', true)
        AND current_setting('app.admin_email', true) != ''
        AND current_setting('app.admin_email', true) IS NOT NULL
        """,
    ]

    async with engine.begin() as conn:
        for sql in migrations:
            try:
                await conn.execute(text(sql.strip()))
                log.info(f"✓ Migration OK: {sql.strip()[:60]}...")
            except Exception as e:
                log.warning(f"Migration skipped (non-fatal): {e}")

    # Set superadmin via Python (more reliable than pg setting)
    admin_email = os.environ.get("PLATFORM_ADMIN_EMAIL", "").strip()
    if admin_email:
        async with engine.begin() as conn:
            try:
                result = await conn.execute(
                    text("UPDATE users SET is_superuser = TRUE WHERE email = :email"),
                    {"email": admin_email}
                )
                if result.rowcount:
                    log.info(f"✓ Superadmin set for: {admin_email}")
                else:
                    log.warning(f"No user found with email: {admin_email} (they may not have registered yet)")
            except Exception as e:
                log.warning(f"Superadmin update skipped: {e}")

    await engine.dispose()
    log.info("✅ All migrations completed")


if __name__ == "__main__":
    asyncio.run(run_migrations())
