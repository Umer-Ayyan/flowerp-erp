/**
 * HR module — Employees, attendance, and payroll.
 */

import { test, expect } from "../fixtures";
import { seedEmployee } from "../helpers/seed.helper";
import { apiGet, apiPost } from "../helpers/api.helper";

test.describe("HR — Employees", () => {
  test("create an employee", async ({ orgAToken, orgASlug }) => {
    const emp = await seedEmployee(orgAToken, orgASlug);
    expect(emp.id).toBeTruthy();
    expect(emp.first_name).toBe("QA");
    expect(parseFloat(emp.basic_salary)).toBeCloseTo(50000, 1);
  });

  test("employee list returns created employee", async ({ orgAToken, orgASlug }) => {
    const emp  = await seedEmployee(orgAToken, orgASlug);
    const list = await apiGet("/hr/employees", orgAToken, orgASlug);
    const items = list.items || list;
    const found = items.some((e: any) => e.id === emp.id);
    expect(found).toBe(true);
  });

  test("record attendance for employee", async ({ orgAToken, orgASlug }) => {
    const emp = await seedEmployee(orgAToken, orgASlug);
    const record = await apiPost("/hr/attendance", orgAToken, {
      employee_id:     emp.id,
      // Backend schema requires "attendance_date", not "date"
      attendance_date: new Date().toISOString().split("T")[0],
      check_in:        "09:00",
      check_out:       "17:00",
      status:          "present",
    }, orgASlug);
    expect(record.id).toBeTruthy();
    expect(record.employee_id).toBe(emp.id);
  });

  test("employees page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/hr/employees");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("attendance page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/hr/attendance");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("payroll page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/hr/payroll");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
