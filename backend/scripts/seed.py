"""
First-run seed: creates a demo organization + admin user.
Safe to run multiple times.
"""

import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.core.security.auth import get_password_hash
from app.modules.auth.models.organization import Organization, OrganizationSettings
from app.modules.auth.models.user import User, UserStatus


async def seed():
    engine = create_async_engine(
        settings.DATABASE_URL_ASYNC,
        echo=False,
        connect_args={"prepare_threshold": None},
    )

    # Run column migrations first so ORM models don't fail
    async with engine.begin() as conn:
        await conn.execute(text("ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE"))
        await conn.execute(text("ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ"))

    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as db:
        # Check if demo org exists
        result = await db.execute(select(Organization).where(Organization.slug == "demo"))
        org = result.scalar_one_or_none()

        if not org:
            org = Organization(
                name="FlowERP Demo",
                slug="demo",
                email="admin@flowerp.com",
                country="Pakistan",
                currency="PKR",
                timezone="Asia/Karachi",
            )
            db.add(org)
            await db.flush()

            settings_obj = OrganizationSettings(organization_id=org.id)
            db.add(settings_obj)
            print(f"✅ Organization created: {org.name}")
        else:
            print(f"ℹ️  Organization already exists: {org.slug}")

        # Check if admin user exists
        result = await db.execute(
            select(User).where(User.email == "admin@flowerp.com", User.organization_id == org.id)
        )
        user = result.scalar_one_or_none()

        if not user:
            user = User(
                email="admin@flowerp.com",
                first_name="Admin",
                last_name="User",
                hashed_password=get_password_hash("Admin@12345"),
                organization_id=org.id,
                status=UserStatus.ACTIVE,
                is_superuser=True,
            )
            db.add(user)
            print(f"✅ Admin user created: admin@flowerp.com")
        else:
            print(f"ℹ️  Admin user already exists")

        await db.commit()

    await engine.dispose()
    print("🎉 Seed complete! Login: org=demo, email=admin@flowerp.com, password=Admin@12345")


if __name__ == "__main__":
    asyncio.run(seed())
