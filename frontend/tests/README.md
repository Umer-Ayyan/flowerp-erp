# FlowERP Playwright Test Suite

## Quick Start

```bash
cd frontend

# First time only — install Playwright browsers
npx playwright install chromium

# Run all tests (starts Next.js dev server automatically)
npm test

# Run a specific module
npm run test:auth
npm run test:tenancy
npm run test:sales
npm run test:inventory
npm run test:finance
npm run test:hr
npm run test:crm
npm run test:manufacturing
npm run test:restaurant
npm run test:hospital
npm run test:school

# Open interactive UI
npm run test:ui

# View HTML report after a run
npm run test:report
```

## Requirements

Both backend and frontend must be reachable:

| Service  | Default URL              |
|----------|--------------------------|
| Frontend | http://localhost:3000     |
| Backend  | http://localhost:8000     |

Override via `.env.test` (copy `.env.test` and adjust).

## How it works

1. **Global setup** (`tests/global.setup.ts`) creates two isolated test orgs via API before any test runs.
2. **Fixtures** (`tests/fixtures/index.ts`) provide `orgAPage` / `orgBPage` — browser contexts pre-authenticated for each org.
3. **API helpers** (`tests/helpers/api.helper.ts`) hit the backend directly for seed data and assertions, bypassing the UI where possible.
4. **Page Objects** (`tests/pages/`) wrap UI interactions so test specs stay readable.

## Test categories

| Folder             | What's tested                                    |
|--------------------|--------------------------------------------------|
| `auth/`            | Login, logout, register, cookie hygiene          |
| `multi-tenancy/`   | Cross-tenant data isolation, invalid tokens      |
| `sales/`           | Invoice CRUD, payment recording, status flow     |
| `inventory/`       | Products, warehouses, stock levels               |
| `finance/`         | Journal entries, chart of accounts               |
| `hr/`              | Employees, attendance, payroll pages             |
| `crm/`             | Lead pipeline stage transitions                  |
| `manufacturing/`   | BOM creation, work order lifecycle               |
| `restaurant/`      | Menu items, tables, order creation               |
| `hospital/`        | Patient registration, OPD visits                 |
| `school/`          | Students, classes, fee collection                |

## CI integration

Set environment variables in CI:

```
PLAYWRIGHT_BASE_URL=https://staging.flowerp.com
PLAYWRIGHT_API_URL=https://api-staging.flowerp.com/api/v1
TEST_ORG_A_EMAIL=...
TEST_ORG_A_PASSWORD=...
TEST_ORG_A_SLUG=...
TEST_ORG_B_EMAIL=...
TEST_ORG_B_PASSWORD=...
TEST_ORG_B_SLUG=...
CI=true
```

JUnit XML output lands at `test-results/junit.xml` for CI parsing.
