export default class PatientUtils {
    static triagePatientsOnRiskFactors(patients: Patient[]): RiskTriage {
        const triage: RiskTriage = {
            high_risk_patients: [],
            fever_patients: [],
            data_quality_issues: [],
        };

        patients.forEach(patient => {
            let riskScore = 0;

            // Check blood pressure

            // Check temperature
            // Check age
        });

        return triage;
    }

    // Return risk score for blood pressure
    static checkBloodPressure(patient: Patient): number {
        const [systolic, diastolic] = patient.blood_pressure.split('/').map(Number);

        let score = 0;

        if (systolic >= 140 || diastolic >= 90) {
            score = 3;
        } else if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
            score = 2;
        } else if ((systolic >= 120 && systolic <= 129) && diastolic < 80) {
            score = 1;
        } 

        return score;
    }
}