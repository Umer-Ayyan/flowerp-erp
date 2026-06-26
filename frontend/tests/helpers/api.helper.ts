/**
 * Direct API helper for test setup/teardown.
 * Bypasses the browser — used in fixtures and global setup.
 */

import * as dotenv from "dotenv";
import * as path from "path";
import * as fs from "fs";

dotenv.config({ path: ".env.test" });

const API_URL = process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1";

// Path where global setup persists registration tokens for use by fixtures.
const TOKEN_CACHE_PATH = path.resolve(".pw-tokens.json");

export interface TokenPair {
  access_token: string;
  refresh_token: string;
}

export interface OrgCredentials {
  email: string;
  password: string;
  slug: string;
  orgId?: string;
}

// ── Token cache (written by global setup, read by fixtures) ───────────────────

export function saveToken(key: string, token: string) {
  let cache: Record<string, string> = {};
  try { cache = JSON.parse(fs.readFileSync(TOKEN_CACHE_PATH, "utf8")); } catch {}
  cache[key] = token;
  fs.writeFileSync(TOKEN_CACHE_PATH, JSON.stringify(cache));
}

export function loadToken(key: string): string | null {
  try {
    const cache = JSON.parse(fs.readFileSync(TOKEN_CACHE_PATH, "utf8"));
    return cache[key] || null;
  } catch {
    return null;
  }
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function apiLogin(email: string, password: string): Promise<TokenPair & { user: any }> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Login failed for ${email}: ${res.status} ${body}`);
  }
  return res.json();
}

/**
 * Get a token for a test org. Uses the cached registration token when the
 * /auth/login endpoint returns 500 (known production issue: login crashes for
 * accounts with unverified email).
 */
export async function getTestToken(email: string, password: string, cacheKey: string): Promise<string> {
  // Try login first — works if the backend is healthy
  try {
    const data = await apiLogin(email, password);
    if (data.access_token) return data.access_token;
  } catch {}

  // Fall back to cached registration token
  const cached = loadToken(cacheKey);
  if (cached) return cached;

  throw new Error(
    `Cannot get token for ${email}: login endpoint returned 500 and no cached registration token found.\n` +
    `Run the full test suite once from scratch (fresh org) so global.setup saves the token.`
  );
}

export async function apiRegisterOrg(payload: {
  company_name: string;
  slug: string;
  industry: string;
  country: string;
  currency: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}): Promise<{ access_token: string; user: any }> {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text();
    // Org may already exist from a previous run — treat as non-fatal
    if (res.status === 409 || body.includes("already exists") || body.includes("duplicate")) {
      return { access_token: "", user: null };
    }
    throw new Error(`Register failed: ${res.status} ${body}`);
  }
  return res.json();
}

export async function apiGet(path: string, token: string, slug?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
  if (slug) headers["X-Tenant-Slug"] = slug;
  const res = await fetch(`${API_URL}${path}`, { headers });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return res.json();
}

export async function apiPost(path: string, token: string, body: object, slug?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
  if (slug) headers["X-Tenant-Slug"] = slug;
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`POST ${path} → ${res.status}: ${err}`);
  }
  return res.json();
}

export async function apiPut(path: string, token: string, body: object, slug?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
  if (slug) headers["X-Tenant-Slug"] = slug;
  const res = await fetch(`${API_URL}${path}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PUT ${path} → ${res.status}: ${err}`);
  }
  return res.json();
}

export async function apiDelete(path: string, token: string, slug?: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (slug) headers["X-Tenant-Slug"] = slug;
  const res = await fetch(`${API_URL}${path}`, { method: "DELETE", headers });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`DELETE ${path} → ${res.status}: ${err}`);
  }
  return res.status === 204 ? null : res.json();
}
