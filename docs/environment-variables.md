# FlowERP — Environment Variables Reference

All variables are set in the Render dashboard (never committed to git).

## Required

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection (sync, session mode port 5432) | `postgresql://postgres.xxx:password@aws-1.pooler.supabase.com:5432/postgres` |
| `DATABASE_URL_ASYNC` | Same with asyncpg driver | `postgresql+asyncpg://postgres.xxx:password@aws-1.pooler.supabase.com:5432/postgres` |
| `SECRET_KEY` | JWT signing key — 64+ random hex chars | `openssl rand -hex 32` |
| `REDIS_URL` | Upstash Redis (db=0, cache + rate limiting) | `rediss://default:xxx@xxx.upstash.io:6379` |
| `CELERY_BROKER_URL` | Celery task broker (db=1) | same host, `/1` |
| `CELERY_RESULT_BACKEND` | Celery result store (db=2) | same host, `/2` |

## Strongly recommended

| Variable | Description |
|----------|-------------|
| `SENTRY_DSN` | Sentry error tracking DSN |
| `RESEND_API_KEY` | Email delivery via Resend |
| `SUPABASE_URL` | Supabase project URL (for storage) |
| `SUPABASE_SERVICE_KEY` | Supabase service-role key — NEVER commit to git |

## Optional

| Variable | Default | Description |
|----------|---------|-------------|
| `DEBUG` | `false` | Enable debug mode (never true in production) |
| `ALLOWED_HOSTS` | see settings.py | JSON array of allowed CORS origins |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | JWT access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `30` | JWT refresh token lifetime |
| `ELASTICSEARCH_URL` | `` (disabled) | Elasticsearch for full-text search |
| `AWS_ACCESS_KEY_ID` | — | S3 file uploads |
| `AWS_SECRET_ACCESS_KEY` | — | S3 file uploads |
| `AWS_REGION` | `ap-south-1` | S3 region |
| `S3_BUCKET_NAME` | — | S3 bucket for file uploads |
| `SMTP_HOST` | — | Legacy SMTP fallback (use Resend instead) |
| `EMAILS_FROM` | `noreply@flowerp.com` | Sender address |

## Frontend environment variables

These are set on the **flowerp-frontend** Render service (not the backend).

| Variable | Where set | Description |
|----------|-----------|-------------|
| `NEXT_PUBLIC_API_URL` | Render frontend env | Backend API base URL — bundled into browser JS |
| `NEXT_PUBLIC_SENTRY_DSN` | Render frontend env | Sentry DSN for frontend error tracking |
| `FLOWERP_API_KEY` | Render frontend env | Suvora CRM integration key — **server-side only, never NEXT_PUBLIC_** |

### `FLOWERP_API_KEY` details

| Property | Value |
|----------|-------|
| Used by | `frontend/src/app/api/business-audit/route.ts` |
| Calls | `POST https://crm.suvora.tech/api/v1/integrations/flowerp/lead` |
| Header sent | `Authorization: Bearer <FLOWERP_API_KEY>` |
| Exposure | Server-side Next.js API route only — never reaches the browser |
| Local dev | Add to `frontend/.env.local` (gitignored) |
| Production | Render → flowerp-frontend → Environment |
| Rotation | Generate new key with `openssl rand -hex 40`, update Render, redeploy |

---

## Security notes

- `SECRET_KEY` rotation invalidates all active JWT sessions. Coordinate with a maintenance window.
- `SUPABASE_SERVICE_KEY` must only live in Render env vars. It has full DB access.
- `FLOWERP_API_KEY` must NOT be prefixed with `NEXT_PUBLIC_` — doing so would expose it in browser JS bundles.
- Never set `DEBUG=true` in production. It exposes stack traces in API responses.
- `ALLOWED_HOSTS` must list exact frontend origins. Wildcard `*` is rejected by browsers for credentialed requests.
