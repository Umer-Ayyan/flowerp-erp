# FlowERP — Disaster Recovery Playbook

**Version:** 1.0.0  
**Classification:** Internal — Ops  
**Last updated:** 2026-06-27

---

## RTO / RPO Targets

| Tier | RTO | RPO | Applies to |
|------|-----|-----|-----------|
| Tier 1 — Auth / Finance | 30 min | 5 min | login, invoices, journal entries |
| Tier 2 — Core modules | 2 hrs | 1 hr | inventory, sales, HR, CRM |
| Tier 3 — Optional modules | 8 hrs | 24 hrs | restaurant, hospital, school |

---

## PostgreSQL (Supabase Managed)

### Backup schedule
- **Continuous WAL archiving** — Supabase performs WAL-level streaming; point-in-time recovery (PITR) available for paid plans.
- **Daily logical backups** — Supabase takes automatic daily pg_dump snapshots; retained for 7 days (free tier) or 30 days (Pro+).

### Manual backup procedure
```bash
# Run from any machine with psql / pg_dump access
export PGPASSWORD="<supabase-db-password>"
pg_dump \
  -h aws-1-ap-southeast-2.pooler.supabase.com \
  -p 5432 \
  -U postgres.bcepzguhwgaybmninayg \
  -d postgres \
  --no-owner \
  --no-acl \
  --format=custom \
  -f "flowerp-$(date +%Y%m%d-%H%M%S).pgdump"
```

### Restore procedure
```bash
# 1. Create a fresh Supabase project (or use PITR dashboard)
# 2. Restore
pg_restore \
  -h <new-host> -p 5432 \
  -U postgres.<new-project-ref> \
  -d postgres \
  --no-owner --no-acl \
  flowerp-YYYYMMDD-HHMMSS.pgdump

# 3. Update DATABASE_URL and DATABASE_URL_ASYNC in Render
# 4. Run alembic to verify schema is current
cd backend && alembic current
```

### PITR (Supabase dashboard)
1. Supabase dashboard → Project → Database → Backups
2. Select "Point in Time Recovery" (Pro plan required)
3. Choose timestamp
4. Supabase spins up a clone — switch DNS/env vars

---

## Redis (Upstash)

### Persistence
- Upstash Redis uses **RDB + AOF** persistence by default on paid tiers.
- On the free tier, data persists across restarts but is **not guaranteed** across infrastructure events.
- Contents: rate-limit counters (stateless, self-healing), Celery task queues, cache entries.

### Recovery
Rate-limit counters are ephemeral and reset safely. Celery tasks in-flight at the time of failure are retried automatically (Celery acks after task success). No manual restore needed.

If Redis is completely unavailable:
1. The backend degrades gracefully — rate limiting is bypassed (see `rate_limit.py` except clause).
2. Celery tasks queue up until Redis recovers.
3. Restart Celery worker after Redis is back: Render dashboard → flowerp-celery → Manual deploy.

---

## Celery Worker

### Recovery steps
1. Redis must be healthy first.
2. Re-deploy flowerp-celery service on Render (auto-redeploys on push to main).
3. In-flight tasks that were lost: email sending (forgot-password) — users can retry via UI. No financial data loss risk.

---

## Environment Variables

### Backup location
All production env vars are stored in **Render dashboard** (Settings → Environment). They are not in git.

### Recovery checklist
If a new Render service is created, re-enter these from your secure vault (1Password / Bitwarden):

| Variable | Source |
|----------|--------|
| `DATABASE_URL` | Supabase → Connect → Session mode (port 5432) |
| `DATABASE_URL_ASYNC` | Same but `postgresql+asyncpg://` prefix |
| `REDIS_URL` | Upstash → Database → Connection string |
| `CELERY_BROKER_URL` | Upstash → redis://... (db=1) |
| `CELERY_RESULT_BACKEND` | Upstash → redis://... (db=2) |
| `SECRET_KEY` | Generate: `openssl rand -hex 32` |
| `SENTRY_DSN` | Sentry → Project → Settings → Client Keys |
| `RESEND_API_KEY` | Resend dashboard → API Keys |
| `SUPABASE_URL` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_KEY` | Supabase → Project Settings → API (service role) |

---

## Disaster Recovery Checklist

### Scenario A — Database unreachable

- [ ] Verify Supabase project status at status.supabase.com
- [ ] Check connection string: host, port (must be 5432 session mode), password
- [ ] Try direct connection: `psql "postgresql://..."` 
- [ ] If credentials expired: rotate password in Supabase → update Render env vars → redeploy
- [ ] If project down: initiate PITR from Supabase dashboard
- [ ] Verify health endpoint returns `database: ok` after recovery

### Scenario B — Redis unreachable

- [ ] Verify Upstash status at upstash.com/status
- [ ] Backend remains functional (rate limiting bypassed)
- [ ] Monitor for abuse during Redis outage (no rate limiting)
- [ ] After Redis recovery: restart Celery worker

### Scenario C — Full Render service loss

- [ ] Go to Render dashboard → flowerp-backend → Manual Deploy
- [ ] If service deleted: create new Render service from render.yaml in repo
- [ ] Re-enter all env vars from secure vault
- [ ] Run: `alembic upgrade head` (via Render shell or one-off job)
- [ ] Verify health: `curl https://flowerp-erp.onrender.com/health`
- [ ] Run smoke tests: `npm run test:auth` against production

### Scenario D — Secret compromise

- [ ] Rotate Supabase database password immediately
- [ ] Rotate `SECRET_KEY` (invalidates all existing JWT tokens — all users logged out)
- [ ] Rotate `SUPABASE_SERVICE_KEY`
- [ ] Rotate `RESEND_API_KEY`
- [ ] Update all rotated values in Render env vars
- [ ] Redeploy all Render services
- [ ] Review audit_logs table for suspicious activity

---

## Estimated Recovery Times

| Scenario | Estimated time |
|----------|---------------|
| Restart crashed Render dyno | 2–5 min (auto) |
| Redeploy from git push | 5–10 min |
| Restore from Supabase PITR | 15–30 min |
| Full rebuild from scratch | 45–90 min |
| Rotate all secrets | 20 min |
