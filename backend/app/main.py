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
            # ── Freight Forwarding: Job Orders ─────────────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS job_orders (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                    job_no VARCHAR(50) NOT NULL,
                    job_type VARCHAR(20) NOT NULL DEFAULT 'import',
                    mode VARCHAR(20),
                    status VARCHAR(30) NOT NULL DEFAULT 'draft',
                    customer_name VARCHAR(200),
                    shipper_name VARCHAR(200),
                    consignee_name VARCHAR(200),
                    agent_name VARCHAR(200),
                    carrier VARCHAR(200),
                    origin_port VARCHAR(100),
                    destination_port VARCHAR(100),
                    etd TIMESTAMPTZ,
                    eta TIMESTAMPTZ,
                    incoterms VARCHAR(20),
                    shipment_ref VARCHAR(100),
                    declaration_no VARCHAR(100),
                    quotation_ref VARCHAR(100),
                    selling_total NUMERIC(15,2) DEFAULT 0,
                    buying_total NUMERIC(15,2) DEFAULT 0,
                    profit NUMERIC(15,2) DEFAULT 0,
                    currency VARCHAR(10) DEFAULT 'USD',
                    charges JSONB DEFAULT '[]'::jsonb,
                    notes TEXT,
                    assigned_to VARCHAR(200),
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(org_id, job_no)
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS idx_job_orders_org ON job_orders(org_id)"
            ))
            # ── Freight Forwarding: Quotations ─────────────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS quotations (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                    quote_no VARCHAR(50) NOT NULL,
                    customer_name VARCHAR(200) NOT NULL,
                    origin VARCHAR(100),
                    destination VARCHAR(100),
                    mode VARCHAR(20),
                    carrier VARCHAR(200),
                    incoterms VARCHAR(20),
                    valid_until TIMESTAMPTZ,
                    status VARCHAR(30) DEFAULT 'draft',
                    rate_lines JSONB DEFAULT '[]'::jsonb,
                    total_selling NUMERIC(15,2) DEFAULT 0,
                    currency VARCHAR(10) DEFAULT 'USD',
                    notes TEXT,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(org_id, quote_no)
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS idx_quotations_org ON quotations(org_id)"
            ))
            # ── Freight Forwarding: Rate Cards ─────────────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS rate_cards (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                    name VARCHAR(200) NOT NULL,
                    origin VARCHAR(100),
                    destination VARCHAR(100),
                    mode VARCHAR(20),
                    carrier VARCHAR(200),
                    incoterms VARCHAR(20),
                    effective_from TIMESTAMPTZ,
                    effective_to TIMESTAMPTZ,
                    is_active BOOLEAN DEFAULT TRUE,
                    rate_lines JSONB DEFAULT '[]'::jsonb,
                    notes TEXT,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW()
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS idx_rate_cards_org ON rate_cards(org_id)"
            ))
            # ── Freight Forwarding: Freight Invoices ───────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS freight_invoices (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                    invoice_no VARCHAR(50) NOT NULL,
                    invoice_type VARCHAR(30) DEFAULT 'invoice',
                    customer_name VARCHAR(200) NOT NULL,
                    job_ref VARCHAR(100),
                    issue_date TIMESTAMPTZ,
                    due_date TIMESTAMPTZ,
                    paid_date TIMESTAMPTZ,
                    status VARCHAR(30) DEFAULT 'draft',
                    line_items JSONB DEFAULT '[]'::jsonb,
                    subtotal NUMERIC(15,2) DEFAULT 0,
                    tax_rate NUMERIC(5,2) DEFAULT 0,
                    tax_amount NUMERIC(15,2) DEFAULT 0,
                    total_amount NUMERIC(15,2) DEFAULT 0,
                    paid_amount NUMERIC(15,2) DEFAULT 0,
                    balance_due NUMERIC(15,2) DEFAULT 0,
                    currency VARCHAR(10) DEFAULT 'USD',
                    notes TEXT,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(org_id, invoice_no)
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS idx_freight_invoices_org ON freight_invoices(org_id)"
            ))
            # ── Freight Forwarding: Containers ─────────────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS containers (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                    container_no VARCHAR(20) NOT NULL,
                    seal_no VARCHAR(50),
                    container_type VARCHAR(10) DEFAULT '20GP',
                    status VARCHAR(30) DEFAULT 'empty',
                    job_ref VARCHAR(100),
                    shipping_line VARCHAR(200),
                    vessel VARCHAR(200),
                    voyage VARCHAR(100),
                    port_of_loading VARCHAR(100),
                    port_of_discharge VARCHAR(100),
                    gate_in_date TIMESTAMPTZ,
                    loading_date TIMESTAMPTZ,
                    eta TIMESTAMPTZ,
                    discharge_date TIMESTAMPTZ,
                    gate_out_date TIMESTAMPTZ,
                    free_days INTEGER DEFAULT 5,
                    demurrage_per_day NUMERIC(10,2) DEFAULT 0,
                    weight_kg NUMERIC(10,2),
                    volume_cbm NUMERIC(10,3),
                    commodity VARCHAR(200),
                    notes TEXT,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(org_id, container_no)
                )
            """))
            await conn.execute(text(
                "CREATE INDEX IF NOT EXISTS idx_containers_org ON containers(org_id)"
            ))
            # ── HS Codes ───────────────────────────────────────────────────
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS hs_codes (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
                    hs_code VARCHAR(20) NOT NULL,
                    description TEXT NOT NULL,
                    duty_rate NUMERIC(5,2) DEFAULT 0,
                    unit VARCHAR(50),
                    is_global BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(hs_code, org_id)
                )
            """))
            # Seed global HS codes
            await conn.execute(text("""
                INSERT INTO hs_codes (hs_code, description, duty_rate, unit, is_global) VALUES
                ('8471.30','Portable automatic data-processing machines',0,'pcs',TRUE),
                ('8517.12','Telephones for cellular networks (smartphones)',0,'pcs',TRUE),
                ('8703.23','Motor cars with engine 1000-1500cc',50,'units',TRUE),
                ('6110.20','Jerseys, pullovers of cotton',20,'kg',TRUE),
                ('1006.30','Semi-milled or wholly milled rice',10,'tons',TRUE),
                ('2709.00','Petroleum oils, crude',0,'barrels',TRUE),
                ('7208.51','Flat-rolled iron/steel, not clad',5,'mt',TRUE),
                ('8544.42','Electric conductors for voltage <= 1000V',10,'kg',TRUE),
                ('3004.90','Medicaments for therapeutic use',0,'kg',TRUE),
                ('0901.11','Coffee, not roasted, not decaffeinated',5,'kg',TRUE)
                ON CONFLICT DO NOTHING
            """))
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
