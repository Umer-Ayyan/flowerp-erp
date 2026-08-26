# FlowERP — Deployment Guide

## Production infrastructure

| Service | Provider | Plan |
|---------|----------|------|
| Backend API (FastAPI) | Render | Free → Starter recommended |
| Celery worker | Render | Free → Starter recommended |
| Database | Supabase | Free → Pro recommended |
| Redis | Upstash | Free → Pay-as-you-go |
| Frontend (Next.js) | Vercel / Render | Free |
| Error tracking | Sentry | Free |
| Email | Resend | Free (3000/mo) |

---

## First-time deployment

### 1. Database (Supabase)

1. Create project at supabase.com
2. Go to Project Settings → Database → Connection string
3. Copy the **Session mode (port 5432)** string — required for SQLAlchemy asyncpg
4. Run initial migrations from local machine:
   ```bash
   cd backend
   DATABASE_URL="postgresql://..." alembic upgrade head
   ```

### 2. Redis (Upstash)

1. Create database at upstash.com
2. Copy the `rediss://` connection string
3. Create three logical databases by appending `/0`, `/1`, `/2` to the URL

### 3. Backend (Render)

1. Create new Web Service pointing to `backend/` directory
2. Build command: `pip install -r requirements.txt`
3. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set all required environment variables (see [environment-variables.md](environment-variables.md))
5. Add a second Worker service for Celery:
   - Start command: `celery -A app.core.queue.celery_app worker --loglevel=info --concurrency=2`
   - Same env vars as backend

Alternatively, use `render.yaml` in the repo root:
```bash
# Render will detect render.yaml and offer to deploy both services
```

### 4. Frontend (Vercel)

1. Import repo at vercel.com
2. Set framework: Next.js
3. Root directory: `frontend`
4. Environment variables:
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1`
5. Deploy

---

## CI/CD pipeline

Pushes to `main` trigger `.github/workflows/ci.yml`:

1. Backend lint (ruff) — ~1 min
2. Backend unit tests + coverage — ~3 min
3. Frontend lint + type-check — ~2 min
4. Frontend production build — ~3 min
5. Docker build verification — ~3 min
6. Playwright E2E against production — ~12 min
7. Trivy security scan — ~2 min
8. **Deploy to Render** (only if all checks pass) — ~5 min

Total: ~25 min end-to-end

### Required GitHub Secrets

```
RENDER_API_KEY                  Render → Account Settings → API Keys
RENDER_SERVICE_ID_BACKEND       Render → Service → Settings → Service ID
RENDER_SERVICE_ID_CELERY        Render → Celery service ID
PLAYWRIGHT_BASE_URL             https://your-frontend.vercel.app
PLAYWRIGHT_API_URL              https://api.yourdomain.com/api/v1
TEST_ORG_A_EMAIL                qa test user email
TEST_ORG_A_PASSWORD             qa test user password
TEST_ORG_A_SLUG                 qa test org slug
TEST_ORG_B_EMAIL                qa test org B email
TEST_ORG_B_PASSWORD             qa test org B password
TEST_ORG_B_SLUG                 qa test org B slug
```

---

## Rollback procedure

```bash
# Via Render CLI / API
# Find the previous successful deploy ID
# Roll back:
curl -X POST "https://api.render.com/v1/services/$SERVICE_ID/deploys/$PREVIOUS_DEPLOY_ID/rollback" \
  -H "Authorization: Bearer $RENDER_API_KEY"

# Or trigger a manual redeploy of the previous commit via git
git revert HEAD --no-edit
git push origin main
```

### Emergency database rollback

```bash
# Roll back 1 migration
alembic downgrade -1

# Roll back to specific migration
alembic downgrade <migration_id>

# WARNING: Only run if the migration did NOT drop columns/tables
# If data was dropped, restore from Supabase PITR backup instead
```

### Manual trigger (skip CI)

```bash
# Only for critical production incidents
curl -X POST "https://api.render.com/v1/services/$SERVICE_ID/deploys" \
  -H "Authorization: Bearer $RENDER_API_KEY" \
  -d '{"clearCache": false}'
```

---

## Post-deploy verification

```bash
# 1. Health check
curl https://api.yourdomain.com/health

# 2. Auth smoke test
curl -X POST https://api.yourdomain.com/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email":"smoke@test.com"}'
# Expected: {"message": "If this email is registered..."}

# 3. Core modules reachable (needs auth token)
curl -H "Authorization: Bearer $TOKEN" \
  https://api.yourdomain.com/api/v1/inventory/products

# 4. No 500s in last 15 min
# Check Sentry dashboard or Render logs
```
