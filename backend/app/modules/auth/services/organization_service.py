from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import re

from app.modules.auth.models.organization import Organization, OrganizationSettings
from app.modules.auth.models.user import User, Role, RolePermission, UserRole, UserStatus
from app.modules.auth.schemas.organization import OrganizationCreate, OrganizationUpdate, OrganizationResponse
from app.core.security import get_password_hash, ROLE_PERMISSIONS
from app.core.security.permissions import ROLE_PERMISSIONS
from app.shared.exceptions import DuplicateError, NotFoundError


class OrganizationService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_organization(self, data: OrganizationCreate) -> Organization:
        slug = re.sub(r"[^a-z0-9-]", "-", data.slug.lower()).strip("-")
        existing = await self.db.execute(
            select(Organization).where(Organization.slug == slug)
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("Organization", "slug")

        org = Organization(
            name=data.name,
            slug=slug,
            email=data.email,
            phone=data.phone,
            address=data.address,
            city=data.city,
            country=data.country,
            currency=data.currency,
            timezone=data.timezone,
            tax_number=data.tax_number,
        )
        self.db.add(org)
        await self.db.flush()

        org_settings = OrganizationSettings(organization_id=org.id)
        self.db.add(org_settings)

        system_roles = await self._create_system_roles(org.id)

        admin_role = next((r for r in system_roles if r.slug == "admin"), None)
        admin_user = User(
            organization_id=org.id,
            email=data.admin_email,
            first_name=data.admin_first_name,
            last_name=data.admin_last_name,
            hashed_password=get_password_hash(data.admin_password),
            status=UserStatus.ACTIVE,
        )
        self.db.add(admin_user)
        await self.db.flush()

        if admin_role:
            user_role = UserRole(
                organization_id=org.id,
                user_id=admin_user.id,
                role_id=admin_role.id,
            )
            self.db.add(user_role)

        await self.db.commit()
        await self.db.refresh(org)
        return org

    async def _create_system_roles(self, org_id) -> list:
        roles = []
        for role_slug, permissions in ROLE_PERMISSIONS.items():
            role = Role(
                organization_id=org_id,
                name=role_slug.replace("_", " ").title(),
                slug=role_slug,
                is_system=True,
            )
            self.db.add(role)
            await self.db.flush()

            for perm in permissions:
                rp = RolePermission(
                    organization_id=org_id,
                    role_id=role.id,
                    permission=perm.value if hasattr(perm, "value") else perm,
                )
                self.db.add(rp)

            roles.append(role)
        return roles

    async def get_organization(self, org_id) -> Organization:
        result = await self.db.execute(
            select(Organization).where(Organization.id == org_id, Organization.is_deleted == False)
        )
        org = result.scalar_one_or_none()
        if not org:
            raise NotFoundError("Organization", str(org_id))
        return org

    async def update_organization(self, org_id, data: OrganizationUpdate) -> Organization:
        org = await self.get_organization(org_id)
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(org, field, value)
        await self.db.commit()
        await self.db.refresh(org)
        return org
