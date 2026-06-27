# FlowERP — Release Checklist

## v1.0.0-rc1 — Release Candidate 1

### Pre-release (dev environment)
- [x] All CI jobs green on `main` branch
- [x] No open P0/P1 bugs
- [x] CHANGELOG.md updated
- [x] Version bumped in `settings.py` → `APP_VERSION = "1.0.0"`
- [x] Alembic migrations up to date (`alembic current` = `head`)
- [x] Security audit completed (see docs/security.md)
- [x] Disaster recovery playbook reviewed

### Deployment
- [ ] Create git tag: `git tag v1.0.0-rc1 && git push origin v1.0.0-rc1`
- [ ] Verify CI pipeline triggers on tag
- [ ] Monitor Render deploy logs for errors
- [ ] Wait for health check: `curl https://flowerp-erp.onrender.com/health`
- [ ] Verify response: `{"status": "healthy", "checks": {"database": {"status": "ok"}, "redis": {"status": "ok"}}}`

### Post-deploy smoke tests
- [ ] Login with qa-beta: `POST /api/v1/auth/login` → 200
- [ ] Verify `last_login_at` is timezone-aware in response
- [ ] `GET /api/v1/inventory/products` → 200
- [ ] `GET /api/v1/finance/accounts` → 200
- [ ] `GET /api/v1/crm/leads` → 200
- [ ] `POST /api/v1/auth/forgot-password` → 200 (Celery healthy)
- [ ] Sentry → check 0 new issues in last 5 min

### Performance verification
- [ ] Check X-Process-Time headers on core endpoints (< 2000ms target)
- [ ] Run k6 10VU smoke: `k6 run -e K6_SCENARIO=smoke load-tests/flowerp.js`

### Rollback readiness
- [ ] Previous deploy ID noted: ________________
- [ ] Rollback tested in staging (or rollback path documented)
- [ ] Team alerted to rollback procedure (see docs/deployment.md)

---

## Rollback checklist

If a critical issue is discovered post-deploy:

1. [ ] Notify on-call engineer
2. [ ] Go to Render → flowerp-backend → Deploys → select previous deploy → "Rollback"
3. [ ] Repeat for flowerp-celery
4. [ ] Verify health check after rollback
5. [ ] Post incident report within 24 hours

---

## Smoke test script

```bash
#!/bin/bash
set -e
API=https://flowerp-erp.onrender.com/api/v1

echo "=== Health ==="
curl -sf "$API/../health" | python3 -m json.tool

echo "=== Auth ==="
TOKEN=$(curl -sf -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"qa-beta@flowerp-test.dev","password":"QaBeta20260101","slug":"qa-beta-corp"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
echo "Login: OK"

echo "=== Core modules ==="
for path in inventory/products sales/orders finance/accounts crm/leads hr/employees; do
  STATUS=$(curl -sf -o /dev/null -w "%{http_code}" \
    -H "Authorization: Bearer $TOKEN" "$API/$path")
  echo "$path: $STATUS"
  [ "$STATUS" = "200" ] || { echo "FAILED: $path returned $STATUS"; exit 1; }
done

echo "=== All smoke tests passed ==="
```
