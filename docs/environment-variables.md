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

## Security notes

- `SECRET_KEY` rotation invalidates all active JWT sessions. Coordinate with a maintenance window.
- `SUPABASE_SERVICE_KEY` must only live in Render env vars. It has full DB access.
- Never set `DEBUG=true` in production. It exposes stack traces in API responses.
- `ALLOWED_HOSTS` must list exact frontend origins. Wildcard `*` is rejected by browsers for credentialed requests.
