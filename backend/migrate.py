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
        "UPDATE organizations SET max_warehouses = 2 WHERE plan::text = 'trial' AND max_warehouses = 1",

        # Audit logs table
        """CREATE TABLE IF NOT EXISTS audit_logs (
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
        )""",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_org_id ON audit_logs(org_id)",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_user_id ON audit_logs(user_id)",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action)",
        # Add signature column for tamper-evident audit logs
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS signature VARCHAR(64)",
    ]

    # Run each migration in its own transaction so one failure doesn't block others
    for sql in migrations:
        try:
            async with engine.begin() as conn:
                await conn.execute(text(sql.strip()))
            log.info(f"✓ Migration OK: {sql.strip()[:70]}...")
        except Exception as e:
            log.warning(f"Migration skipped (non-fatal): {e}")

    # Create platform owner account if not exists + set superadmin
    admin_email = os.environ.get("PLATFORM_ADMIN_EMAIL", "").strip()
    admin_password = os.environ.get("PLATFORM_ADMIN_PASSWORD", "").strip()

    if admin_email and admin_password:
        try:
            from passlib.context import CryptContext
            pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
            hashed = pwd_context.hash(admin_password)

            async with engine.begin() as conn:
                # Check if owner org exists
                org_result = await conn.execute(
                    text("SELECT id FROM organizations WHERE slug = 'suvora-tech' LIMIT 1")
                )
                org_row = org_result.fetchone()

                if not org_row:
                    # Create platform owner org
                    await conn.execute(text("""
                        INSERT INTO organizations
                            (id, name, slug, email, country, currency, timezone,
                             fiscal_year_start, plan, status, max_users, max_warehouses,
                             is_demo, created_at, updated_at, is_deleted)
                        VALUES
                            (gen_random_uuid(), 'Suvora Tech', 'suvora-tech', :email,
                             'Pakistan', 'USD', 'Asia/Karachi', 7,
                             'enterprise', 'active', 999, 999,
                             FALSE, NOW(), NOW(), FALSE)
                    """), {"email": admin_email})
                    log.info("✓ Platform owner org created: suvora-tech")

                # Get org id
                org_result = await conn.execute(
                    text("SELECT id FROM organizations WHERE slug = 'suvora-tech' LIMIT 1")
                )
                org_id = org_result.fetchone()[0]

                # Check if admin user exists
                user_result = await conn.execute(
                    text("SELECT id FROM users WHERE email = :email LIMIT 1"),
                    {"email": admin_email}
                )
                user_row = user_result.fetchone()

                if not user_row:
                    # Create admin user
                    await conn.execute(text("""
                        INSERT INTO users
                            (id, email, first_name, last_name, hashed_password,
                             organization_id, status, is_superuser,
                             failed_login_attempts, created_at, updated_at, is_deleted)
                        VALUES
                            (gen_random_uuid(), :email, 'Umer', 'Ayyan', :password,
                             :org_id, 'active', TRUE,
                             0, NOW(), NOW(), FALSE)
                    """), {"email": admin_email, "password": hashed, "org_id": org_id})
                    log.info(f"✓ Platform admin account created: {admin_email}")
                else:
                    # Just ensure superadmin flag is set
                    await conn.execute(
                        text("UPDATE users SET is_superuser = TRUE WHERE email = :email"),
                        {"email": admin_email}
                    )
                    log.info(f"✓ Superadmin flag set for: {admin_email}")

        except Exception as e:
            log.warning(f"Admin account setup skipped: {e}")

    await engine.dispose()
    log.info("✅ All migrations completed")


if __name__ == "__main__":
    asyncio.run(run_migrations())
