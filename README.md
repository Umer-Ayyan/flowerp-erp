# FlowERP

Multi-tenant ERP SaaS platform for FMCG, manufacturing, retail, restaurant, hospital, and school industries.

**Version:** 1.0.0-rc1  
**Stack:** FastAPI · Next.js 14 · PostgreSQL (Supabase) · Redis (Upstash) · Celery

---

## Quick links

| Resource | URL |
|----------|-----|
| Production API | https://flowerp-erp.onrender.com/api/v1 |
| API docs (Swagger) | https://flowerp-erp.onrender.com/api/docs |
| Health check | https://flowerp-erp.onrender.com/health |
| Sentry | https://sentry.io (project: flowerp) |

---

## Repository structure

```
erp-system/
├── backend/              # FastAPI application
│   ├── app/
│   │   ├── api/          # Router registry (all modules wired here)
│   │   ├── core/         # Database, cache, config, queue, security
│   │   ├── modules/      # Feature modules (auth, inventory, sales, …)
│   │   └── shared/       # Middleware, exceptions, base models
│   ├── migrations/       # Alembic migration files
│   ├── tests/            # pytest unit + integration tests
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/             # Next.js 14 application
│   ├── src/              # App router pages and components
│   ├── tests/            # Playwright E2E tests
│   ├── Dockerfile
│   └── package.json
├── mobile/               # React Native (Expo) — future
├── load-tests/           # k6 load test scripts
├── docs/                 # Operational documentation
├── infrastructure/       # nginx, postgres, redis configs
├── .github/workflows/    # GitHub Actions CI/CD
├── docker-compose.yml    # Local development stack
└── render.yaml           # Render deployment spec
```

---

## Modules

| Module | Description | Status |
|--------|-------------|--------|
| Auth | JWT auth, multi-tenancy, RBAC | ✅ Production |
| Inventory | Products, stock, warehouses | ✅ Production |
| Sales | Orders, invoices, customers | ✅ Production |
| Purchasing | POs, vendors, receipts | ✅ Production |
| Finance | Accounts, journals, P&L, balance sheet | ✅ Production |
| HR | Employees, payroll, attendance | ✅ Production |
| CRM | Leads, contacts, companies | ✅ Production |
| Manufacturing | BOM, work orders, machines | ✅ Production |
| Distribution | Routes, deliveries | ✅ Production |
| Reporting | Balance sheet, P&L, reports | ✅ Production |
| Restaurant | Menu, orders, kitchen | ✅ Production |
| Hospital | Patients, visits, lab | ✅ Production |
| School | Students, classes, fees | ✅ Production |
| Assets | Fixed asset management | ✅ Production |
| Freight | Shipments, fleet, customs | ✅ Production |
| POS | Point-of-sale | ✅ Production |

---

## Local development

### Prerequisites

- Python 3.12+
- Node.js 20+
- Docker + Docker Compose

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # fill in values
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local    # then fill in FLOWERP_API_KEY and other secrets
npm run dev                   # starts at http://localhost:3000
```

### Full stack (Docker Compose)

```bash
docker compose up             # starts postgres, redis, backend, frontend
```

---

## Running tests

```bash
# Backend unit tests
cd backend
pytest tests/ -v

# Frontend Playwright E2E
cd frontend
npx playwright install chromium
npm test
```

---

## Deployment

See [docs/deployment.md](docs/deployment.md) for the full guide.

Deployments are triggered automatically by pushing to `main` after all CI checks pass.

---

## Documentation index

| Doc | Link |
|-----|------|
| Deployment guide | [docs/deployment.md](docs/deployment.md) |
| Environment variables | [docs/environment-variables.md](docs/environment-variables.md) |
| Architecture | [docs/architecture.md](docs/architecture.md) |
| Security guide | [docs/security.md](docs/security.md) |
| Disaster recovery | [docs/disaster-recovery.md](docs/disaster-recovery.md) |
| Troubleshooting | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Admin guide | [docs/admin-guide.md](docs/admin-guide.md) |
| Changelog | [CHANGELOG.md](CHANGELOG.md) |
