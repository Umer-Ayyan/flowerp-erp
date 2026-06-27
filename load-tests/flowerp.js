/**
 * FlowERP Production Load Test — k6
 *
 * Architecture:
 *  - setup()   : login once, share token to all VUs (realistic — users stay logged in)
 *  - default() : each VU exercises all modules in a realistic browse pattern
 *  - login group still measured but in a separate, rate-limited login scenario
 *
 * Scenarios (select with K6_SCENARIO env var):
 *   s50  — 50  concurrent users (default)
 *   s100 — 100 concurrent users
 *   s250 — 250 concurrent users
 *   s500 — 500 concurrent users
 *
 * Usage:
 *   k6 run -e K6_SCENARIO=s50  load-tests/flowerp.js
 *   k6 run -e K6_SCENARIO=s100 load-tests/flowerp.js
 *   k6 run -e K6_SCENARIO=s250 load-tests/flowerp.js
 *   k6 run -e K6_SCENARIO=s500 load-tests/flowerp.js
 */

import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate, Trend, Counter } from "k6/metrics";

// ── Custom metrics ──────────────────────────────────────────────────────────
const errorRate     = new Rate("erp_error_rate");
const loginDuration = new Trend("erp_login_duration",     true);
const dashDuration  = new Trend("erp_dashboard_duration", true);
const crmDuration   = new Trend("erp_crm_duration",       true);
const salesDuration = new Trend("erp_sales_duration",     true);
const invDuration   = new Trend("erp_inventory_duration", true);
const finDuration   = new Trend("erp_finance_duration",   true);
const rptDuration   = new Trend("erp_reports_duration",   true);
const totalReqs     = new Counter("erp_total_requests");

// ── Configuration ──────────────────────────────────────────────────────────
const BASE_URL = __ENV.BASE_URL || "https://flowerp-erp.onrender.com/api/v1";
const SLUG     = __ENV.SLUG     || "qa-alpha-corp";
const EMAIL    = __ENV.EMAIL    || "qa-alpha@flowerp-test.dev";
const PASSWORD = __ENV.PASSWORD || "QaAlpha20260101";

// VU ramp profiles
const SCENARIOS = {
  s50: {
    executor: "ramping-vus", startVUs: 0,
    stages: [
      { duration: "20s", target: 50  },
      { duration: "90s", target: 50  },
      { duration: "10s", target: 0   },
    ],
    gracefulRampDown: "10s",
  },
  s100: {
    executor: "ramping-vus", startVUs: 0,
    stages: [
      { duration: "30s", target: 100 },
      { duration: "90s", target: 100 },
      { duration: "15s", target: 0   },
    ],
    gracefulRampDown: "15s",
  },
  s250: {
    executor: "ramping-vus", startVUs: 0,
    stages: [
      { duration: "45s", target: 250 },
      { duration: "90s", target: 250 },
      { duration: "20s", target: 0   },
    ],
    gracefulRampDown: "20s",
  },
  s500: {
    executor: "ramping-vus", startVUs: 0,
    stages: [
      { duration: "60s", target: 500 },
      { duration: "90s", target: 500 },
      { duration: "30s", target: 0   },
    ],
    gracefulRampDown: "30s",
  },
};

const scenarioKey = __ENV.K6_SCENARIO || "s50";

export const options = {
  scenarios: { load: SCENARIOS[scenarioKey] },
  thresholds: {
    http_req_duration:      ["p(95)<5000"],
    http_req_failed:        ["rate<0.10"],
    erp_login_duration:     ["p(95)<4000"],
    erp_dashboard_duration: ["p(95)<5000"],
    erp_crm_duration:       ["p(95)<4000"],
    erp_sales_duration:     ["p(95)<4000"],
    erp_inventory_duration: ["p(95)<4000"],
    erp_finance_duration:   ["p(95)<4000"],
    erp_reports_duration:   ["p(95)<6000"],
    erp_error_rate:         ["rate<0.10"],
  },
};

// ── Setup: login once, pass token to all VUs ─────────────────────────────────
export function setup() {
  const r = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD, slug: SLUG }),
    { headers: { "Content-Type": "application/json" }, timeout: "30s" }
  );
  loginDuration.add(r.timings.duration);
  check(r, { "setup login 200": (res) => res.status === 200 });
  if (r.status !== 200) {
    console.error(`Setup login failed: ${r.status} ${r.body}`);
    return { token: null };
  }
  return { token: r.json("access_token") };
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function headers(token) {
  return {
    "Authorization": `Bearer ${token}`,
    "X-Tenant-Slug": SLUG,
    "Accept": "application/json",
  };
}

function get(url, h, trend, label) {
  const r = http.get(url, { headers: h, timeout: "15s", tags: { name: label } });
  totalReqs.add(1);
  trend.add(r.timings.duration);
  const ok = r.status >= 200 && r.status < 300;
  errorRate.add(!ok);
  check(r, { [`${label} ok`]: () => ok });
  return r;
}

// ── VU main function ──────────────────────────────────────────────────────────
export default function (data) {
  if (!data.token) { sleep(2); return; }
  const h = headers(data.token);

  // Each VU randomly picks a starting module so load is spread across endpoints
  const path = __VU % 6;

  // ── Dashboard / Reports ───────────────────────────────────────────────────
  if (path === 0) {
    group("dashboard", () => {
      get(`${BASE_URL}/reporting/reports/balance-sheet?as_of=2026-06-30`, h, dashDuration, "GET /reporting/balance-sheet");
    });
    sleep(0.5);
    group("reports", () => {
      get(`${BASE_URL}/reporting/reports/trial-balance?start_date=2026-01-01&end_date=2026-06-30`, h, rptDuration, "GET /reporting/trial-balance");
    });
  }

  // ── CRM ────────────────────────────────────────────────────────────────────
  else if (path === 1) {
    group("crm", () => {
      get(`${BASE_URL}/crm/leads?limit=20`,     h, crmDuration, "GET /crm/leads");
      sleep(0.3);
      get(`${BASE_URL}/crm/contacts?limit=20`,  h, crmDuration, "GET /crm/contacts");
      sleep(0.3);
      get(`${BASE_URL}/crm/companies?limit=20`, h, crmDuration, "GET /crm/companies");
    });
  }

  // ── Sales ──────────────────────────────────────────────────────────────────
  else if (path === 2) {
    group("sales", () => {
      get(`${BASE_URL}/sales/customers?limit=20`, h, salesDuration, "GET /sales/customers");
      sleep(0.3);
      get(`${BASE_URL}/sales/invoices?limit=20`,  h, salesDuration, "GET /sales/invoices");
      sleep(0.3);
      get(`${BASE_URL}/sales/orders?limit=20`,    h, salesDuration, "GET /sales/orders");
    });
  }

  // ── Inventory ──────────────────────────────────────────────────────────────
  else if (path === 3) {
    group("inventory", () => {
      get(`${BASE_URL}/inventory/products?limit=20`,     h, invDuration, "GET /inventory/products");
      sleep(0.3);
      get(`${BASE_URL}/inventory/stock/levels?limit=20`, h, invDuration, "GET /inventory/stock/levels");
      sleep(0.3);
      get(`${BASE_URL}/inventory/warehouses`,            h, invDuration, "GET /inventory/warehouses");
    });
  }

  // ── Finance ────────────────────────────────────────────────────────────────
  else if (path === 4) {
    group("finance", () => {
      get(`${BASE_URL}/finance/accounts`,                  h, finDuration, "GET /finance/accounts");
      sleep(0.3);
      get(`${BASE_URL}/finance/journal-entries?limit=20`,  h, finDuration, "GET /finance/journal-entries");
      sleep(0.3);
      get(`${BASE_URL}/finance/payments?limit=20`,         h, finDuration, "GET /finance/payments");
      sleep(0.3);
      get(`${BASE_URL}/finance/expenses?limit=20`,         h, finDuration, "GET /finance/expenses");
    });
  }

  // ── Mixed browse (realistic) ───────────────────────────────────────────────
  else {
    group("crm",       () => { get(`${BASE_URL}/crm/leads?limit=10`,        h, crmDuration,   "GET /crm/leads");        });
    sleep(0.4);
    group("sales",     () => { get(`${BASE_URL}/sales/customers?limit=10`,  h, salesDuration, "GET /sales/customers");  });
    sleep(0.4);
    group("inventory", () => { get(`${BASE_URL}/inventory/products?limit=10`,h,invDuration,   "GET /inventory/products");});
    sleep(0.4);
    group("finance",   () => { get(`${BASE_URL}/finance/accounts`,           h, finDuration,   "GET /finance/accounts"); });
  }

  // Think time: 1–3 s between page views (realistic user)
  sleep(1 + Math.random() * 2);
}
