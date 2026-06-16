from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.auth.models.user import User, UserRole, Role, UserStatus
from app.modules.auth.schemas.user import UserCreate, UserUpdate, UserResponse
from app.core.security import get_password_hash
from app.shared.exceptions import DuplicateError, NotFoundError
from app.shared.utils.pagination import PaginationParams, PaginatedResponse, paginate


class UserService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create_user(self, data: UserCreate) -> User:
        existing = await self.db.execute(
            select(User).where(
                User.email == data.email,
                User.organization_id == self.org_id,
                User.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("User", "email")

        user = User(
            organization_id=self.org_id,
            email=data.email,
            first_name=data.first_name,
            last_name=data.last_name,
            phone=data.phone,
            hashed_password=get_password_hash(data.password),
            status=UserStatus.ACTIVE,
        )
        self.db.add(user)
        await self.db.flush()

        for role_id in data.role_ids:
            user_role = UserRole(
                organization_id=self.org_id,
                user_id=user.id,
                role_id=role_id,
            )
            self.db.add(user_role)

        await self.db.commit()
        await self.db.refresh(user, ["user_roles"])
        return user

    async def get_user(self, user_id: uuid.UUID) -> User:
        result = await self.db.execute(
            select(User).where(
                User.id == user_id,
                User.organization_id == self.org_id,
                User.is_deleted == False,
            )
        )
        user = result.scalar_one_or_none()
        if not user:
            raise NotFoundError("User", str(user_id))
        await self.db.refresh(user, ["user_roles"])
        return user

    async def list_users(self, params: PaginationParams) -> PaginatedResponse:
        query = select(User).where(
            User.organization_id == self.org_id,
            User.is_deleted == False,
        )
        if params.search:
            query = query.where(
                (User.first_name.ilike(f"%{params.search}%")) |
                (User.last_name.ilike(f"%{params.search}%")) |
                (User.email.ilike(f"%{params.search}%"))
            )
        return await paginate(self.db, query, params, UserResponse)

    async def update_user(self, user_id: uuid.UUID, data: UserUpdate) -> User:
        user = await self.get_user(user_id)

        if data.role_ids is not None:
            existing_roles = await self.db.execute(
                select(UserRole).where(
                    UserRole.user_id == user_id,
                    UserRole.organization_id == self.org_id,
                )
            )
            for ur in existing_roles.scalars().all():
                await self.db.delete(ur)
            for role_id in data.role_ids:
                new_ur = UserRole(
                    organization_id=self.org_id,
                    user_id=user_id,
                    role_id=role_id,
                )
                self.db.add(new_ur)

        update_data = data.model_dump(exclude={"role_ids"}, exclude_none=True)
        for field, value in update_data.items():
            setattr(user, field, value)

        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def delete_user(self, user_id: uuid.UUID) -> None:
        user = await self.get_user(user_id)
        user.is_deleted = True
        user.status = UserStatus.INACTIVE
        await self.db.commit()
