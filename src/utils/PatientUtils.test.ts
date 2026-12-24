import { describe, expect, it } from "vitest";
import PatientUtils from "./PatientUtils";

function createPatient({
  patientId = "DEMO001",
  bloodPressure = "120/80",
  temperature = 98.6,
  age = 40,
}: {
  patientId?: string;
  bloodPressure?: string;
  temperature?: number;
  age?: number;
} = {}): Patient {
  return {
    patient_id: patientId,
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

function createPatientWithInvalidData(
  overrides: Partial<Record<keyof Patient, unknown>>,
): Patient {
  return { ...createPatient(), ...overrides } as Patient;
}

describe("PatientUtils", () => {
  describe("validateData", () => {
    it("accepts valid patient data", () => {
      expect(PatientUtils.validateData(createPatient())).toBe(true);
    });

    it.each([
      ["missing systolic pressure", "/90"],
      ["missing diastolic pressure", "150/"],
      ["non-numeric systolic pressure", "INVALID/90"],
      ["non-numeric diastolic pressure", "150/NA"],
      ["null blood pressure", null],
      ["undefined blood pressure", undefined],
      ["empty blood pressure", ""],
    ])("rejects blood pressure with %s", (_description, bloodPressure) => {
      expect(
        PatientUtils.validateData(
          createPatientWithInvalidData({ blood_pressure: bloodPressure }),
        ),
      ).toBe(false);
    });

    it.each(["120/80 mmHg", "120/80/70", "x120/80y"])(
      "rejects malformed blood pressure %s",
      (bloodPressure) => {
        expect(
          PatientUtils.validateData(createPatient({ bloodPressure })),
        ).toBe(false);
      },
    );

    it.each([
      ["non-numeric text", "TEMP_ERROR"],
      ["invalid text", "invalid"],
      ["null", null],
      ["undefined", undefined],
      ["an empty value", ""],
    ])("rejects temperature with %s", (_description, temperature) => {
      expect(
        PatientUtils.validateData(
          createPatientWithInvalidData({ temperature }),
        ),
      ).toBe(false);
    });

    it.each([
      ["null", null],
      ["undefined", undefined],
      ["an empty value", ""],
      ["a non-numeric number word", "fifty-three"],
      ["an unknown value", "unknown"],
    ])("rejects age with %s", (_description, age) => {
      expect(
        PatientUtils.validateData(createPatientWithInvalidData({ age })),
      ).toBe(false);
    });
  });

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

    it("scores temperatures between 100.9 and 101 as low fever", () => {
      expect(
        PatientUtils.scoreTemperature(createPatient({ temperature: 100.95 })),
      ).toBe(1);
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

  describe("triagePatientsOnRiskFactors", () => {
    it("adds patients to high_risk_patients at a risk score of 4 or above", () => {
      const boundaryPatient = createPatient({
        patientId: "DEMO002",
        bloodPressure: "130/79",
        temperature: 99.6,
        age: 40,
      });
      const higherRiskPatient = createPatient({
        patientId: "DEMO004",
        bloodPressure: "140/90",
        temperature: 101,
        age: 66,
      });

      expect(
        PatientUtils.triagePatientsOnRiskFactors([
          boundaryPatient,
          higherRiskPatient,
        ]).high_risk_patients,
      ).toEqual(["DEMO002", "DEMO004"]);
    });

    it("does not add a patient below a risk score of 4 to high_risk_patients", () => {
      const patient = createPatient({
        patientId: "DEMO003",
        bloodPressure: "130/79",
        temperature: 99.5,
        age: 40,
      });

      expect(
        PatientUtils.triagePatientsOnRiskFactors([patient]).high_risk_patients,
      ).toEqual([]);
    });

    it("adds patients with a temperature at or above 99.6 to fever_patients", () => {
      const boundaryPatient = createPatient({
        patientId: "DEMO031",
        temperature: 99.6,
      });
      const highFeverPatient = createPatient({
        patientId: "DEMO032",
        temperature: 102,
      });

      expect(
        PatientUtils.triagePatientsOnRiskFactors([
          boundaryPatient,
          highFeverPatient,
        ]).fever_patients,
      ).toEqual(["DEMO031", "DEMO032"]);
    });

    it("does not add a patient below 99.6 to fever_patients", () => {
      const patient = createPatient({
        patientId: "DEMO033",
        temperature: 99.5,
      });

      expect(
        PatientUtils.triagePatientsOnRiskFactors([patient]).fever_patients,
      ).toEqual([]);
    });

    it.each([
      ["missing blood pressure", { blood_pressure: undefined }],
      ["invalid blood pressure", { blood_pressure: "INVALID/90" }],
      ["missing temperature", { temperature: undefined }],
      ["invalid temperature", { temperature: "invalid" }],
      ["missing age", { age: undefined }],
      ["invalid age", { age: "unknown" }],
    ])("adds a patient with %s to data_quality_issues", (_description, override) => {
      const patient = createPatientWithInvalidData({
        patient_id: "DEMO999",
        ...override,
      });

      const triage = PatientUtils.triagePatientsOnRiskFactors([patient]);

      expect(triage.data_quality_issues).toEqual(["DEMO999"]);
      expect(triage.high_risk_patients).not.toContain("DEMO999");
      expect(triage.fever_patients).not.toContain("DEMO999");
    });

    it.each([
      [
        "malformed blood pressure",
        { blood_pressure: "INVALID/90", temperature: 101, age: 66 },
      ],
      [
        "malformed temperature",
        { blood_pressure: "150/95", temperature: "TEMP_ERROR", age: 41 },
      ],
      [
        "malformed age",
        { blood_pressure: "150/95", temperature: 101, age: "fifty-three" },
      ],
    ])(
      "scores valid risk factors when %s is present",
      (_description, overrides) => {
        const patient = createPatientWithInvalidData({
          patient_id: "DEMO999",
          ...overrides,
        });

        const triage = PatientUtils.triagePatientsOnRiskFactors([patient]);

        expect(triage.data_quality_issues).toContain("DEMO999");
        expect(triage.high_risk_patients).toContain("DEMO999");
      },
    );

    it.each([
      [
        "malformed blood pressure",
        { blood_pressure: "150/", temperature: 101, age: 40 },
      ],
      [
        "malformed temperature",
        { blood_pressure: "150/95", temperature: "101", age: 39 },
      ],
      [
        "malformed age",
        { blood_pressure: "150/95", temperature: 98.6, age: "66" },
      ],
    ])(
      "does not award points for %s",
      (_description, overrides) => {
        const patient = createPatientWithInvalidData({
          patient_id: "DEMO998",
          ...overrides,
        });

        const triage = PatientUtils.triagePatientsOnRiskFactors([patient]);

        expect(triage.data_quality_issues).toContain("DEMO998");
        expect(triage.high_risk_patients).not.toContain("DEMO998");
      },
    );

    it("collects each category", () => {
      const firstHighRiskPatient = createPatient({
        patientId: "DEMO010",
        bloodPressure: "140/90",
        temperature: 98.6,
        age: 40,
      });
      const secondHighRiskPatient = createPatient({
        patientId: "DEMO011",
        bloodPressure: "130/90",
        temperature: 101,
        age: 66,
      });
      const firstFeverPatient = createPatient({
        patientId: "DEMO020",
        bloodPressure: "120/79",
        temperature: 99.6,
        age: 39,
      });
      const secondFeverPatient = createPatient({
        patientId: "DEMO021",
        bloodPressure: "119/79",
        temperature: 102,
        age: 39,
      });
      const firstInvalidPatient = createPatientWithInvalidData({
        patient_id: "DEMO030",
        age: null,
      });
      const secondInvalidPatient = createPatientWithInvalidData({
        patient_id: "DEMO040",
        temperature: "invalid",
      });

      expect(
        PatientUtils.triagePatientsOnRiskFactors([
          firstHighRiskPatient,
          firstFeverPatient,
          firstInvalidPatient,
          secondHighRiskPatient,
          secondFeverPatient,
          secondInvalidPatient,
        ]),
      ).toEqual({
        high_risk_patients: ["DEMO010", "DEMO011"],
        fever_patients: ["DEMO020", "DEMO011", "DEMO021"],
        data_quality_issues: ["DEMO030", "DEMO040"],
      });
    });

    it("counts a temperature of 100.95 toward the high-risk threshold", () => {
      const patient = createPatient({
        patientId: "EDGE001",
        bloodPressure: "130/79", // 2 points
        age: 40,                 // 1 point
        temperature: 100.95,     // expected 1 point
      });

      expect(
        PatientUtils.triagePatientsOnRiskFactors([patient]).high_risk_patients,
      ).toContain("EDGE001");
    });

    it("reports a valid fever temperature even when another field is invalid", () => {
      const patient = createPatientWithInvalidData({
        patient_id: "EDGE002",
        temperature: 101,
        age: null,
      });

      const triage = PatientUtils.triagePatientsOnRiskFactors([patient]);

      expect(triage.data_quality_issues).toContain("EDGE002");
      expect(triage.fever_patients).toContain("EDGE002");
    });
  });
});
