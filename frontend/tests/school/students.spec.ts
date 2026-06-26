/**
 * School module — Students, classes, and fee collection.
 */

import { test, expect } from "../fixtures";
import { apiPost, apiGet } from "../helpers/api.helper";

async function seedClass(token: string, slug: string) {
  return apiPost("/school/classes", token, {
    name: `QA Class ${Date.now()}`,
    section: "A",
    academic_year: "2026",
    max_students: 30,
  }, slug);
}

async function seedStudent(token: string, slug: string, classId: string) {
  return apiPost("/school/students", token, {
    name: `QA Student ${Date.now()}`,
    class_id: classId,
    roll_number: `QA-${Date.now()}`,
    dob: "2010-01-01",
    gender: "male",
    phone: "03001234567",
    guardian_name: "QA Guardian",
    fee_amount: "5000.00",
  }, slug);
}

test.describe("School — Students & Fees", () => {
  test("create a class", async ({ orgAToken, orgASlug }) => {
    const cls = await seedClass(orgAToken, orgASlug);
    expect(cls.id).toBeTruthy();
    expect(cls.name).toContain("QA Class");
  });

  test("enroll a student", async ({ orgAToken, orgASlug }) => {
    const cls     = await seedClass(orgAToken, orgASlug);
    const student = await seedStudent(orgAToken, orgASlug, cls.id);
    expect(student.id).toBeTruthy();
    expect(student.class_id).toBe(cls.id);
  });

  test("collect student fee", async ({ orgAToken, orgASlug }) => {
    const cls     = await seedClass(orgAToken, orgASlug);
    const student = await seedStudent(orgAToken, orgASlug, cls.id);

    const fee = await apiPost("/school/fees", orgAToken, {
      student_id: student.id,
      month: "2026-01",
      amount: "5000.00",
      paid_amount: "5000.00",
      payment_date: new Date().toISOString().split("T")[0],
      payment_method: "cash",
    }, orgASlug);

    expect(fee.id).toBeTruthy();
    expect(parseFloat(fee.balance)).toBeCloseTo(0, 1);
  });

  test("school page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/school");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
