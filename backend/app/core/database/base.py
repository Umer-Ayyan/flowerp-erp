from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, MappedColumn, mapped_column
from sqlalchemy import DateTime, String, Boolean, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.pool import NullPool, AsyncAdaptedQueuePool
from datetime import datetime, timezone
import uuid

from app.core.config import settings


engine = create_async_engine(
    settings.DATABASE_URL_ASYNC,
    poolclass=NullPool,
    echo=settings.DEBUG,
    # Supabase uses PgBouncer in transaction mode; asyncpg prepared statements
    # are not preserved across transactions, causing InterfaceError on any
    # request that executes more than one SQL statement.
    connect_args={"prepare_threshold": None},
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: MappedColumn[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=text("NOW()"),
        nullable=False,
    )
    updated_at: MappedColumn[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        server_default=text("NOW()"),
        nullable=False,
    )


class SoftDeleteMixin:
    is_deleted: MappedColumn[bool] = mapped_column(Boolean, default=False, nullable=False)
    deleted_at: MappedColumn[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class TenantMixin:
    """Multi-tenancy: every record belongs to an organization."""
    organization_id: MappedColumn[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), nullable=False, index=True
    )


class BaseModel(Base, TimestampMixin, SoftDeleteMixin):
    __abstract__ = True

    id: MappedColumn[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )


class TenantModel(BaseModel, TenantMixin):
    """Base for all tenant-scoped models."""
    __abstract__ = True


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
