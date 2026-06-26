/**
 * Hospital module — Patients, OPD, and billing.
 */

import { test, expect } from "../fixtures";
import { apiPost, apiGet } from "../helpers/api.helper";

async function seedDoctor(token: string, slug: string) {
  return apiPost("/hospital/doctors", token, {
    name: `Dr. QA ${Date.now()}`,
    specialization: "General",
    consultation_fee: "500.00",
    phone: "03001234567",
    is_active: true,
  }, slug);
}

async function seedPatient(token: string, slug: string) {
  return apiPost("/hospital/patients", token, {
    name: `QA Patient ${Date.now()}`,
    dob: "1990-01-01",
    gender: "male",
    phone: "03001234567",
    blood_group: "O+",
    address: "123 Test Lane",
  }, slug);
}

test.describe("Hospital — Patients & OPD", () => {
  test("register a patient", async ({ orgAToken, orgASlug }) => {
    const patient = await seedPatient(orgAToken, orgASlug);
    expect(patient.id).toBeTruthy();
    expect(patient.name).toContain("QA Patient");
  });

  test("register a doctor", async ({ orgAToken, orgASlug }) => {
    const doctor = await seedDoctor(orgAToken, orgASlug);
    expect(doctor.id).toBeTruthy();
    expect(parseFloat(doctor.consultation_fee)).toBeCloseTo(500, 1);
  });

  test("create an OPD visit", async ({ orgAToken, orgASlug }) => {
    const patient = await seedPatient(orgAToken, orgASlug);
    const doctor  = await seedDoctor(orgAToken, orgASlug);

    const visit = await apiPost("/hospital/opd", orgAToken, {
      patient_id: patient.id,
      doctor_id: doctor.id,
      visit_date: new Date().toISOString().split("T")[0],
      chief_complaint: "QA test visit",
      fee_amount: "500.00",
    }, orgASlug);

    expect(visit.id).toBeTruthy();
    expect(visit.patient_id).toBe(patient.id);
  });

  test("hospital patients list returns registered patients", async ({
    orgAToken,
    orgASlug,
  }) => {
    const patient = await seedPatient(orgAToken, orgASlug);
    const list    = await apiGet("/hospital/patients", orgAToken, orgASlug);
    const items   = list.items || list;
    const found   = items.some((p: any) => p.id === patient.id);
    expect(found).toBe(true);
  });

  test("hospital page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/hospital");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("hospital patients page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/hospital/patients");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
