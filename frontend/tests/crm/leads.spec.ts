/**
 * CRM module — Leads pipeline.
 */

import { test, expect } from "../fixtures";
import { seedLead } from "../helpers/seed.helper";
import { apiGet, apiPut } from "../helpers/api.helper";

test.describe("CRM — Leads", () => {
  test("create a lead", async ({ orgAToken, orgASlug }) => {
    const lead = await seedLead(orgAToken, orgASlug);
    expect(lead.id).toBeTruthy();
    expect(lead.status).toBe("new");
    expect(parseFloat(lead.value)).toBeCloseTo(10000, 1);
  });

  test("leads list returns created lead", async ({ orgAToken, orgASlug }) => {
    const lead = await seedLead(orgAToken, orgASlug);
    const list = await apiGet("/crm/leads", orgAToken, orgASlug);
    const items = list.items || list;
    const found = items.some((l: any) => l.id === lead.id);
    expect(found).toBe(true);
  });

  test("advance lead through pipeline stages", async ({ orgAToken, orgASlug }) => {
    const lead = await seedLead(orgAToken, orgASlug);

    const contacted = await apiPut(`/crm/leads/${lead.id}`, orgAToken, {
      status: "contacted",
    }, orgASlug);
    expect(contacted.status).toBe("contacted");

    const qualified = await apiPut(`/crm/leads/${lead.id}`, orgAToken, {
      status: "qualified",
    }, orgASlug);
    expect(qualified.status).toBe("qualified");

    const won = await apiPut(`/crm/leads/${lead.id}`, orgAToken, {
      status: "won",
    }, orgASlug);
    expect(won.status).toBe("won");
  });

  test("CRM dashboard page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/crm");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
