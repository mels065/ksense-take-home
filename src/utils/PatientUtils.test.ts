import { describe, expect, it } from "vitest";
import PatientUtils from "./PatientUtils";

function createPatient({
  bloodPressure = "120/80",
  temperature = 98.6,
  age = 40,
}: {
  bloodPressure?: string;
  temperature?: number;
  age?: number;
} = {}): Patient {
  return {
    patient_id: "patient-1",
    name: "Test Patient",
    age,
    gender: "Other",
    blood_pressure: bloodPressure,
    temperature,
    visit_date: "2025-01-01",
    diagnosis: "",
    medications: "",
  };
}

describe("PatientUtils", () => {
  describe("scoreBloodPressure", () => {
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
      expect(
        PatientUtils.scoreBloodPressure(createPatient({ bloodPressure })),
      ).toBe(expectedScore);
    });

    it.each([
      ["elevated systolic with stage 1 diastolic", "129/80", 2],
      ["stage 1 systolic with stage 2 diastolic", "130/90", 3],
      ["stage 2 systolic with normal diastolic", "140/79", 3],
      ["normal systolic with stage 1 diastolic", "119/89", 2],
    ])("scores %s (%s) as %i", (_description, bloodPressure, expectedScore) => {
      expect(
        PatientUtils.scoreBloodPressure(createPatient({ bloodPressure })),
      ).toBe(expectedScore);
    });

    it("uses the default blood pressure", () => {
      expect(PatientUtils.scoreBloodPressure(createPatient())).toBe(2);
    });
  });

  describe("scoreTemperature", () => {
    it.each([
      ["below the fever threshold", 99.4, 0],
      ["at the upper boundary of score 0", 99.5, 0],
      ["at the lower boundary of score 1", 99.6, 1],
      ["within the score 1 range", 100.0, 1],
      ["at the upper boundary of score 1", 100.9, 1],
      ["at the lower boundary of score 2", 101.0, 2],
      ["above the score 2 threshold", 101.1, 2],
    ])("scores %s (%s) as %i", (_description, temperature, expectedScore) => {
      expect(
        PatientUtils.scoreTemperature(createPatient({ temperature })),
      ).toBe(expectedScore);
    });
  });

  describe("scoreAge", () => {
    it.each([
      ["below 40", 39, 0],
      ["at the lower boundary of score 1", 40, 1],
      ["within the score 1 range", 50, 1],
      ["at the upper boundary of score 1", 65, 1],
      ["at the lower boundary of score 2", 66, 2],
    ])("scores %s (%i) as %i", (_description, age, expectedScore) => {
      expect(
        PatientUtils.scoreAge(createPatient({ age })),
      ).toBe(expectedScore);
    });
  });
});
