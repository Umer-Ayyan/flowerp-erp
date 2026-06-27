# FlowERP — Admin Guide

## Platform super-admin

The platform super-admin bypasses all tenant restrictions and can access `/api/v1/admin/*` endpoints.

Super-admin credentials are set via three environment variables that must all match:
```
SUPER_ADMIN_EMAIL=admin@flowerp.com
SUPER_ADMIN_PASSWORD=<strong-password>
SUPER_ADMIN_KEY=<secret-key>
```

The super-admin account is not stored in the database — it is verified at runtime from env vars.

---

## Organization management

### Create a new organization (via API)

```bash
curl -X POST https://flowerp-erp.onrender.com/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@company.com",
    "password": "StrongPassword123!",
    "first_name": "Admin",
    "last_name": "User",
    "company_name": "Company Name",
    "slug": "company-slug"
  }'
```

### Organization plans

| Plan | Max users | Max warehouses | Features |
|------|-----------|----------------|----------|
| `trial` | 5 | 2 | All modules, 30-day limit |
| `starter` | 10 | 3 | Core modules |
| `professional` | 50 | 10 | All modules |
| `enterprise` | Unlimited | Unlimited | All modules + priority support |

### Upgrade an organization (via psql)

```sql
UPDATE organizations
SET plan = 'professional', trial_ends_at = NULL
WHERE slug = 'company-slug';
```

---

## User management

### Lock a user account

```sql
UPDATE users SET status = 'locked' WHERE email = 'user@example.com';
```

### Unlock a user account

```sql
UPDATE users SET status = 'active', failed_login_attempts = 0
WHERE email = 'user@example.com';
```

### Force password reset

```sql
UPDATE users SET password_changed_at = NULL WHERE email = 'user@example.com';
```

---

## Audit logs

All significant actions are logged to the `audit_logs` table:

```sql
SELECT action, resource, resource_id, user_email, ip_address, created_at
FROM audit_logs
WHERE org_id = '<org-uuid>'
ORDER BY created_at DESC
LIMIT 50;
```

Fields: `action`, `resource`, `resource_id`, `user_email`, `ip_address`, `user_agent`, `success`, `created_at`

---

## Celery task monitoring

Check active tasks:
```bash
celery -A app.core.queue.celery_app inspect active
```

Purge all pending tasks (emergency only):
```bash
celery -A app.core.queue.celery_app purge
```

---

## Database maintenance

### Check table sizes

```sql
SELECT
  relname AS table,
  pg_size_pretty(pg_total_relation_size(relid)) AS size,
  n_live_tup AS rows
FROM pg_stat_user_tables
ORDER BY pg_total_relation_size(relid) DESC
LIMIT 20;
```

### Slow query log

```sql
SELECT query, calls, total_exec_time/calls AS avg_ms, rows
FROM pg_stat_statements
ORDER BY avg_ms DESC
LIMIT 20;
```

---

## Render service management

| Action | Location |
|--------|----------|
| View logs | Render dashboard → Service → Logs |
| Restart service | Render dashboard → Service → Manual Deploy |
| Scale up | Render dashboard → Service → Settings → Instance Type |
| Environment variables | Render dashboard → Service → Environment |
| Shell access | Render dashboard → Service → Shell |
