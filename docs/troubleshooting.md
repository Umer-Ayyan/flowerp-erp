# FlowERP — Troubleshooting Guide

## Authentication issues

### Login returns 401 "Invalid email or password"
- Verify the org slug is included in the request body: `{"email":"...", "password":"...", "slug":"..."}`
- Check if the account is locked (`status = locked` in `users` table after 5 failed attempts)
- Check if the org exists in the `organizations` table

### Login returns 429 "Too Many Requests"
- Rate limit: 5 attempts per minute per IP
- Wait 60 seconds, or flush the Redis key: `redis-cli DEL "rate:login:<ip>"`

### "can't subtract offset-naive and offset-aware datetimes" (SQLAlchemy error)
- A `DateTime` column is missing `timezone=True` in the SQLAlchemy model
- The DB column must be `TIMESTAMPTZ`, not `TIMESTAMP WITHOUT TIME ZONE`
- Fix: `mapped_column(DateTime(timezone=True))`; run `alembic upgrade head`

### DuplicatePreparedStatementError
- asyncpg is connected via pgbouncer **transaction mode** (port 6543)
- Fix: switch `DATABASE_URL` to session mode (port **5432**)
- Ensure `connect_args={"statement_cache_size": 0}` in engine config

---

## Database issues

### "connection refused" / "could not connect to server"
1. Check Supabase project status: status.supabase.com
2. Verify the password in `DATABASE_URL` matches the current Supabase password
3. Verify port is 5432 (not 6543)
4. Try: `psql "postgresql://..."` from local machine

### Alembic migration fails
```bash
# Check current revision
alembic current
# Check migration history
alembic history --verbose
# Try downgrading one step
alembic downgrade -1
```

### Slow queries / timeouts
- Render free tier has a single shared CPU — complex joins (balance-sheet, BOM) can take 10–30s
- Upgrade to Render Starter plan for dedicated resources
- Add indexes if a table has grown: check `pg_stat_user_tables` for `seq_scan` vs `idx_scan`

---

## Redis issues

### Rate limiting not working
- Redis must be connected: check `/health` response for `"redis": {"status": "ok"}`
- If Redis is down, rate limiting is bypassed (fail-open by design)
- Verify `REDIS_URL` uses the `rediss://` (TLS) scheme for Upstash

### Celery tasks not running
1. Check Render → flowerp-celery service logs
2. Verify `CELERY_BROKER_URL` is correct
3. Manually trigger: `celery -A app.core.queue.celery_app inspect active`

---

## API issues

### CORS error in browser
- Add the frontend origin to `ALLOWED_HOSTS` in Render env vars
- Format: `["https://app.flowerp.com","http://localhost:3000"]`
- Redeploy after changing

### 403 on unauthenticated request (should be 401)
- Known issue: FastAPI HTTPBearer dependency returns 403 when the Authorization header is absent
- Workaround in clients: treat 403 on auth endpoints as "not logged in"
- Fix scheduled for v1.1.0: custom `HTTPBearer(auto_error=False)` + explicit 401

### PUT /inventory/products returns 405
- The `PUT /{id}` route for inventory products is not yet implemented
- Use `PATCH /{id}` for partial updates, or create a new record

### Health check returns 503
- One or more dependencies (DB or Redis) are unreachable
- Check the `checks` object in the response body for the specific failure

---

## Deployment issues

### Render build fails
- Check `requirements.txt` for version conflicts: `pip install -r requirements.txt` locally
- Check Node version: must be 20 (set in frontend/package.json `engines` field)

### Render service crashes on startup
1. Check Render logs for the startup error
2. Most common: missing required env var — look for `pydantic_settings.SecretsSettingsError`
3. Second most common: database unreachable during `lifespan()` startup

### Playwright tests failing in CI
- Ensure all 6 `TEST_ORG_*` secrets are set in GitHub repository settings
- If rate-limited: wait 60s and re-run the workflow
- Check `playwright-report/` artifact for screenshots and traces
