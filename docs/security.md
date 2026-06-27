# FlowERP — Security Guide

## Security architecture

### Transport
- All traffic over HTTPS (TLS 1.2+), enforced by Render + Cloudflare
- HSTS: `max-age=31536000; includeSubDomains` on every response
- No mixed content

### HTTP security headers (every response)

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `X-Content-Type-Options` | `nosniff` | Prevent MIME sniffing |
| `X-XSS-Protection` | `1; mode=block` | Legacy XSS protection |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Force HTTPS |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limit referrer leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Restrict browser APIs |
| `Content-Security-Policy` | `default-src 'none'` | API-only, no HTML served |
| `Server` | `FlowERP` | Obscure server fingerprint |

### CORS
- CORS is validated at FastAPI `CORSMiddleware` level
- Allowed origins: explicit list in `ALLOWED_HOSTS` env var (no wildcard in production)
- Credentialed requests: `allow_credentials=True` — only works with specific origins

### Authentication
- JWT (HS256) with 60-minute access tokens and 30-day refresh tokens
- `SECRET_KEY` must be 64+ random hex chars (`openssl rand -hex 32`)
- bcrypt password hashing (passlib, cost factor 12)
- Tokens validated on every authenticated request against the database (`user_sessions` table)
- Expired or revoked sessions return 401

### Rate limiting
- Login: 5 attempts per minute per IP (Redis sliding window)
- Registration: 2 attempts per hour per IP
- Forgot-password: 3 attempts per hour per IP
- Implemented in `RateLimitMiddleware` — fails open if Redis is unavailable

### Multi-tenancy isolation
- All tenant data rows include `organization_id` (UUID foreign key)
- JWT token embeds `org_id` — extracted by `TenantMiddleware`
- All ORM queries are scoped by `organization_id` in the service layer
- Cross-tenant access tested in Playwright multi-tenancy test suite

### SQL injection
- SQLAlchemy ORM with parameterized queries throughout
- No raw SQL string interpolation
- The few raw `text()` statements use bound parameters or are DDL-only (schema changes at startup)

### XSS
- The backend serves only JSON — no HTML rendered server-side
- CSP `default-src 'none'` prevents any script execution in the browser context of the API
- Frontend (Next.js) uses React's built-in escaping

### CSRF
- The API is stateless JWT (no cookies) — CSRF is not applicable to the JSON API
- If cookies are ever added for session management, add `SameSite=Strict` or a CSRF token

### File uploads
- Uploaded to Supabase Storage (S3-compatible) — not served from the API server
- File type validated before upload
- File size limits enforced in the upload handler

### Secret management
- No secrets in git history (`.gitignore` excludes `.env.*`)
- **Exception:** commit `54f2296` contains an old Supabase password (since rotated). `git filter-repo` not yet run — must be done before repo becomes public.
- All production secrets live in Render environment variables

### Dependency vulnerabilities
- Trivy scans run in CI on every push to `main`
- Critical and High CVEs fail the build
- Dependencies should be updated monthly

---

## Known security gaps (v1.0.0-rc1)

| Issue | Severity | Fix ETA |
|-------|----------|---------|
| `PUT /inventory/products` returns 405 — not a security issue but incomplete API | Low | v1.1.0 |
| `403` returned instead of `401` for unauthenticated requests | Low | v1.1.0 |
| Git history contains old rotated credentials (commit 54f2296) | Medium | Before public repo |
| Redis rotation skipped (old token key still valid until expiry) | Low | On next maintenance window |
| CORS: non-preflight responses return `Access-Control-Allow-Origin: *` in some paths | Medium | v1.0.1 |

---

## Security checklist for new deployments

- [ ] `SECRET_KEY` is 64+ chars, generated with `openssl rand -hex 32`
- [ ] `DEBUG=false` in all production env vars
- [ ] `ALLOWED_HOSTS` lists only real frontend origins (no `*`)
- [ ] `SUPABASE_SERVICE_KEY` is in Render env vars only — not in git
- [ ] Sentry DSN configured for error visibility
- [ ] Render IP allow-listing enabled (if available on plan)
- [ ] PostgreSQL database has a strong password (rotate quarterly)
- [ ] `git log --all -S "password"` — verify no secrets in history

---

## Reporting a vulnerability

Email: security@flowerp.com (or open a private GitHub security advisory)
