"""
First-run seed: creates a demo organization + admin user.
Run once after migrations: python scripts/seed.py
"""

import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.modules.auth.services.organization_service import OrganizationService
from app.modules.auth.schemas.organization import OrganizationCreate


async def seed():
    engine = create_async_engine(settings.DATABASE_URL_ASYNC, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as db:
        svc = OrganizationService(db)
        try:
            org = await svc.create_organization(
                OrganizationCreate(
                    name="FlowERP Demo",
                    slug="demo",
                    email="admin@flowerp.com",
                    admin_name="Admin User",
                    admin_password="Admin@12345",
                ),
            )
            print(f"✅ Organization created: {org.name} (slug: {org.slug})")
            print(f"📧 Admin email: admin@flowerp.com")
            print(f"🔑 Admin password: Admin@12345")
            print(f"🏢 Login org slug: demo")
        except Exception as e:
            print(f"ℹ️  Seed skipped (probably already exists): {e}")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())
