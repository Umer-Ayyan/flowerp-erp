# FlowERP — Architecture

## System overview

```
                    ┌─────────────────┐
    Browser ────────▶   Cloudflare    │  (CDN + DDoS protection)
                    └────────┬────────┘
                             │
          ┌──────────────────┼──────────────────┐
          │                  │                  │
          ▼                  ▼                  ▼
   ┌────────────┐    ┌──────────────┐    ┌────────────┐
   │  Vercel    │    │  Render      │    │  Render    │
   │  Next.js   │    │  FastAPI     │    │  Celery    │
   │  Frontend  │    │  Backend     │    │  Worker    │
   └────────────┘    └──────┬───────┘    └─────┬──────┘
                            │                  │
                    ┌───────┴──────────────────┘
                    │
          ┌─────────┼─────────┐
          ▼         ▼         ▼
   ┌──────────┐ ┌────────┐ ┌──────────┐
   │ Supabase │ │Upstash │ │  Sentry  │
   │ Postgres │ │ Redis  │ │ (errors) │
   └──────────┘ └────────┘ └──────────┘
```

## Backend — FastAPI

### Request lifecycle

```
Request
  │
  ├─ SecurityHeadersMiddleware   (X-Frame-Options, HSTS, CSP, …)
  ├─ CORSMiddleware              (origin validation)
  ├─ RateLimitMiddleware         (Redis sliding window — 5/min login)
  ├─ RequestLoggingMiddleware    (structured log + X-Request-ID header)
  ├─ TenantMiddleware            (resolves org from JWT or X-Tenant-Slug)
  │
  ├─ Router (api/v1/...)
  │    └─ Dependency injection
  │         ├─ get_current_user  (JWT decode + DB lookup)
  │         ├─ get_current_org   (tenant isolation)
  │         └─ require_permission (RBAC check)
  │
  ├─ Service layer (business logic — no direct DB in routers)
  ├─ SQLAlchemy async session
  └─ PostgreSQL (Supabase, port 5432 session mode)
```

### Multi-tenancy

Every database table that holds tenant data has an `organization_id` column. The `TenantMiddleware` extracts the org from the JWT claim and injects it into the request state. All service-layer queries filter by `organization_id` — cross-tenant data leakage is prevented at the ORM layer.

### Database connection

- Driver: `asyncpg` via SQLAlchemy async
- Pool: `NullPool` (one connection per request, compatible with pgbouncer)
- Prepared statements: disabled (`statement_cache_size=0`) for pgbouncer session mode
- Port: 5432 (Supabase session mode — not 6543 pgbouncer transaction mode)

### Auth

- JWT (HS256), access token 60 min, refresh token 30 days
- Tokens stored in `user_sessions` table
- Password hashing: bcrypt (passlib)
- Rate limiting: 5 login attempts/min per IP (Redis)

## Frontend — Next.js 14

- App router
- Zustand for client state
- Playwright for E2E tests (API-level auth setup, no UI login in test suite)
- Deployed to Vercel

## Async tasks — Celery

- Broker: Upstash Redis (db=1)
- Result backend: Upstash Redis (db=2)
- Workers: 2 concurrency on Render free tier
- Current tasks: email delivery (forgot-password, notifications)

## Monitoring

| Signal | Tool | Location |
|--------|------|----------|
| Errors | Sentry | sentry.io |
| Logs | Render log stream | Render dashboard |
| Health | /health endpoint | deep probe (DB + Redis) |
| Uptime | Render health checks | auto-restart on failure |
| Performance | X-Process-Time header | per-request ms |
| Request tracing | X-Request-ID header | UUID per request |
