# Changelog

All notable changes to FlowERP are documented here.  
Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)  
Versioning: [Semantic Versioning](https://semver.org/)

---

## [1.0.0-rc1] — 2026-06-27

### Added
- Complete multi-tenant ERP platform with 16 business modules
- GitHub Actions CI/CD pipeline (lint → test → build → Playwright → security scan → deploy)
- Deep health check endpoint (`/health`) — probes PostgreSQL and Redis with latency metrics
- `X-Request-ID` header on every response for distributed tracing
- Structured access logging with request ID, method, path, status, duration
- Comprehensive operational documentation: architecture, deployment, security, DR, troubleshooting, admin guide
- Disaster recovery playbook with RTO/RPO targets per service tier
- Trivy dependency security scan in CI (CRITICAL/HIGH CVEs fail the build)

### Fixed (Sprint 8 — DB connectivity & timezone audit)
- `TypeError: connect() got an unexpected keyword argument 'prepare_threshold'` — asyncpg 0.29 removed this parameter; replaced with `statement_cache_size=0`
- `DataError: can't subtract offset-naive and offset-aware datetimes` on `users.last_login_at` — SQLAlchemy model was missing explicit `DateTime(timezone=True)`
- `DuplicatePreparedStatementError` — switched DATABASE_URL from pgbouncer transaction mode (port 6543) to session mode (port 5432)
- `UserSession.expires_at` ORM type mismatch — added `DateTime(timezone=True)`
- Full datetime audit: 15 columns across 4 models (`auth/user.py`, `manufacturing.py`, `restaurant.py`, `hospital.py`) — all now have explicit `DateTime(timezone=True/False)` matching actual PostgreSQL column types
- Replaced all `datetime.utcnow()` usages (deprecated) with `datetime.now(timezone.utc)`

### Changed
- Sentry integration: added `environment`, `release`, and `send_default_pii=False`
- CORS middleware: explicit `allow_methods` and `allow_headers` instead of wildcards; added `expose_headers` for `X-Request-ID` and `X-Process-Time`
- Security headers middleware: adds `Server: FlowERP` to remove technology fingerprint

### Security
- Rate limiting: 5/min login, 2/hr registration, 3/hr forgot-password (Redis)
- HTTP security headers: HSTS, X-Frame-Options: DENY, CSP: default-src 'none', X-Content-Type-Options, X-XSS-Protection, Referrer-Policy, Permissions-Policy
- All secrets in Render environment variables — not in git
- Multi-tenancy: all queries scoped by `organization_id` from JWT

### Known issues (tracked for v1.0.1)
- `PUT /inventory/products/{id}` returns 405 — route not yet implemented
- Unauthenticated requests return 403 instead of 401 (HTTPBearer behavior)
- CORS simple requests may return `Access-Control-Allow-Origin: *` from Cloudflare layer on non-preflight paths
- Git history commit `54f2296` contains old rotated Supabase credentials — credentials are rotated; history scrub (`git filter-repo`) deferred

---

## [0.9.0] — 2026-06-21

### Added
- Initial platform release with 10 core modules
- Supabase PostgreSQL integration
- Upstash Redis rate limiting
- Render deployment configuration
- Playwright E2E test suite (70 tests)
- k6 load testing framework

---

[1.0.0-rc1]: https://github.com/flowerp/erp-system/compare/v0.9.0...v1.0.0-rc1
[0.9.0]: https://github.com/flowerp/erp-system/releases/tag/v0.9.0
