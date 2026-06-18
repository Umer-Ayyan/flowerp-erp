from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging
import sentry_sdk

from app.core.config import settings
from app.core.cache.redis_client import cache
from app.shared.middleware.tenant import TenantMiddleware
from app.shared.middleware.logging import RequestLoggingMiddleware
from app.shared.middleware.security_headers import SecurityHeadersMiddleware
from app.shared.middleware.rate_limit import RateLimitMiddleware
from app.shared.exceptions import ERPException
from app.api import api_router

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)

if settings.SENTRY_DSN:
    sentry_sdk.init(dsn=settings.SENTRY_DSN, traces_sample_rate=0.1)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await cache.connect()
    # Ensure any new columns exist (safe ALTER IF NOT EXISTS)
    try:
        from app.core.database.base import engine
        from sqlalchemy import text
        async with engine.begin() as conn:
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE"
            ))
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ"
            ))
            # Fix default max_warehouses from 1 → 2 for trial orgs
            await conn.execute(text(
                "UPDATE organizations SET max_warehouses = 2 WHERE plan = 'trial' AND max_warehouses = 1"
            ))
            # Create audit_logs table if not exists
            await conn.execute(text("""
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
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_org_id ON audit_logs(org_id)"
            ))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_user_id ON audit_logs(user_id)"
            ))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action)"
            ))
            # ── Industry & modules columns ─────────────────────────────────
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS industry VARCHAR(50) DEFAULT 'general'"
            ))
            await conn.execute(text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS enabled_modules JSONB DEFAULT '[]'::jsonb"
            ))
        # ── Create all FF model tables via SQLAlchemy metadata ─────────────
        try:
            from app.core.database.base import engine, Base
            # Import all FF models so they register on Base.metadata
            import app.modules.freight.models.job_order      # noqa
            import app.modules.freight.models.quotation      # noqa
            import app.modules.freight.models.freight_invoice # noqa
            import app.modules.freight.models.container      # noqa
            import app.modules.freight.models.shipment       # noqa
            import app.modules.freight.models.fleet          # noqa
            import app.modules.freight.models.customs        # noqa
            import app.modules.freight.models.trips          # noqa
            async with engine.begin() as conn2:
                await conn2.run_sync(Base.metadata.create_all, checkfirst=True)
            logging.info("✅ FF tables created/verified via SQLAlchemy metadata")
        except Exception as e:
            logging.warning(f"FF table creation warning (non-fatal): {e}")
    except Exception as e:
        logging.warning(f"DB migration warning (non-fatal): {e}")
    yield
    await cache.disconnect()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_HOSTS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(TenantMiddleware)
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)


# ── Rate limiting (Redis-backed) ──────────────────────────────────────────────
@app.on_event("startup")
async def setup_rate_limiter():
    """Attach rate limiter after Redis is ready."""
    try:
        redis_client = cache._client  # reuse existing Redis connection
        app.add_middleware(RateLimitMiddleware, redis_client=redis_client)
    except Exception as e:
        logging.warning(f"Rate limiter not attached (non-fatal): {e}")


# ── Trial paywall middleware ──────────────────────────────────────────────────
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse as StarletteJSON
from app.core.security.auth import verify_token

_PAYWALL_EXEMPT = {
    "/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/demo",
    "/api/v1/auth/refresh", "/api/v1/auth/logout",
    "/api/v1/auth/trial-status", "/api/v1/auth/me",
    "/api/docs", "/api/redoc", "/api/openapi.json",
}

class TrialPaywallMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        path = request.url.path
        if not path.startswith("/api/v1/"):
            return await call_next(request)
        if any(path.startswith(p) for p in _PAYWALL_EXEMPT):
            return await call_next(request)
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return await call_next(request)
        token = auth_header[7:]
        payload = verify_token(token)
        if not payload:
            return await call_next(request)
        org_id = payload.get("org_id")
        if not org_id:
            return await call_next(request)
        try:
            from sqlalchemy import select as sa_select
            import uuid
            from app.core.database.base import AsyncSessionLocal
            from app.modules.auth.models.organization import Organization
            async with AsyncSessionLocal() as db:
                result = await db.execute(
                    sa_select(Organization).where(Organization.id == uuid.UUID(org_id))
                )
                org = result.scalar_one_or_none()
                if org and not org.is_demo and org.is_trial_expired:
                    return StarletteJSON(
                        status_code=402,
                        content={
                            "code": "TRIAL_EXPIRED",
                            "message": "Your 14-day free trial has expired. Please upgrade to continue.",
                        }
                    )
        except Exception:
            pass
        return await call_next(request)

app.add_middleware(TrialPaywallMiddleware)


@app.exception_handler(ERPException)
async def erp_exception_handler(request: Request, exc: ERPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.error_code or "ERROR",
            "message": exc.detail,
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logging.error("Unhandled exception: %s", exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"error": "INTERNAL_ERROR", "message": "An unexpected error occurred"},
    )


app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/debug/tables")
async def debug_tables():
    """Temp debug endpoint — check if FF tables exist + columns."""
    try:
        from app.core.database.base import engine
        from sqlalchemy import text
        async with engine.connect() as conn:
            result = await conn.execute(text(
                "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name"
            ))
            tables = [r[0] for r in result.fetchall()]
            # Check job_orders columns
            cols_result = await conn.execute(text(
                "SELECT column_name, data_type FROM information_schema.columns WHERE table_name='job_orders' ORDER BY ordinal_position"
            ))
            job_cols = [{"col": r[0], "type": r[1]} for r in cols_result.fetchall()]
        return {"tables": tables, "job_orders_columns": job_cols}
    except Exception as e:
        return {"error": str(e)}


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@app.get("/")
async def root():
    return {"message": f"Welcome to {settings.APP_NAME} API", "docs": "/api/docs"}
