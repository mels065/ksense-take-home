import { describe, expect, it } from "vitest";
import PatientUtils from "./PatientUtils";

function createPatient(bloodPressure: string): Patient {
  return {
    patient_id: "patient-1",
    name: "Test Patient",
    age: 40,
    gender: "Other",
    blood_pressure: bloodPressure,
    temperature: 98.6,
    visit_date: "2025-01-01",
    diagnosis: "",
    medications: "",
  };
}

describe("PatientUtils", () => {
  describe("checkBloodPressure", () => {
    it.each([
      ["below the elevated systolic boundary", "119/79", 0],
      ["at the lower elevated systolic boundary", "120/79", 1],
      ["at the upper elevated systolic boundary", "129/79", 1],
      ["at the lower stage 2 systolic boundary", "130/79", 2],
      ["at the upper stage 2 systolic boundary", "139/79", 2],
      ["at the stage 3 systolic boundary", "140/79", 3],
      ["at the lower stage 2 diastolic boundary", "119/80", 2],
      ["at the upper stage 2 diastolic boundary", "119/89", 2],
      ["at the stage 3 diastolic boundary", "119/90", 3],
    ])("scores %s (%s) as %i", (_description, bloodPressure, expectedScore) => {
      expect(PatientUtils.checkBloodPressure(createPatient(bloodPressure))).toBe(
        expectedScore,
      );
    });

    it.each([
      ["elevated systolic with stage 1 diastolic", "129/80", 2],
      ["stage 1 systolic with stage 2 diastolic", "130/90", 3],
      ["stage 2 systolic with normal diastolic", "140/79", 3],
      ["normal systolic with stage 1 diastolic", "119/89", 2],
    ])("scores %s (%s) as %i", (_description, bloodPressure, expectedScore) => {
      expect(PatientUtils.checkBloodPressure(createPatient(bloodPressure))).toBe(
        expectedScore,
      );
    });
  });
});
