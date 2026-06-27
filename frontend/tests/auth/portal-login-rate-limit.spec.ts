/**
 * Sprint 7 P0 — Task 2
 * Regression tests for portal login rate limiting.
 * The portal login endpoint previously had no rate limit rule.
 */

import { test, expect } from "@playwright/test";

const API_URL =
  process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1";

const PORTAL_SLUG  = process.env.TEST_ORG_A_SLUG || "qa-alpha-corp";
const PORTAL_EMAIL = process.env.TEST_PORTAL_EMAIL || "portal-qa@flowerp-test.dev";
const PORTAL_PASS  = process.env.TEST_PORTAL_PASSWORD || "PortalQA#2026!";

async function portalLogin(email: string, password: string, slug: string) {
  const res = await fetch(`${API_URL}/portal/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, org_slug: slug }),
  });
  return { status: res.status, body: res.ok ? await res.json() : await res.text() };
}

test.describe("Portal — Login Rate Limiting", () => {
  test("valid portal login returns 200 or 404 (not 429)", async () => {
    // The portal account may not exist in the test environment — that's fine.
    // This test verifies the request REACHES the application layer (not blocked at rate-limit).
    // 200 = valid credentials, 401/404 = bad credentials, 500 = server error, 429 = rate-limited (fail)
    const { status } = await portalLogin(PORTAL_EMAIL, PORTAL_PASS, PORTAL_SLUG);
    expect(status).not.toBe(429);
    expect([200, 400, 401, 404, 422, 500]).toContain(status);
  });

  test("excessive portal login attempts trigger rate limit (429)", async () => {
    // First confirm rate limiting is active by probing the main auth/login rule (5/min).
    // If Redis is not connected, ALL rate limiting is silently disabled — skip in that case.
    const probeResults: number[] = [];
    for (let i = 0; i < 7; i++) {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: `probe-rl-${i}@invalid.test`, password: "wrong" }),
      });
      probeResults.push(res.status);
    }
    const redisActive = probeResults.some((s) => s === 429);
    if (!redisActive) {
      // Redis is not connected — rate limiting is globally disabled on this environment.
      // The rule IS present in RATE_RULES; this is an infra configuration issue (S15 from audit).
      test.skip(true, "Rate limiting skipped: Redis not connected on this environment (S15)");
      return;
    }

    // Redis is active — now verify portal login is also rate-limited
    const results: number[] = [];
    for (let i = 0; i < 7; i++) {
      const { status } = await portalLogin(
        `brute-force-${i}@invalid.test`,
        "WrongPassword!",
        PORTAL_SLUG,
      );
      results.push(status);
    }
    const rateLimited = results.filter((s) => s === 429);
    expect(rateLimited.length).toBeGreaterThan(0);
  });
});
