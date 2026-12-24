export default class PatientUtils {
    static triagePatientsOnRiskFactors(patients: Patient[]): RiskTriage {
        const triage: RiskTriage = {
            high_risk_patients: [],
            fever_patients: [],
            data_quality_issues: [],
        };

        patients.forEach(patient => {
            const { patient_id } = patient;

            if (patient.temperature >= 99.6) {
                triage.fever_patients.push(patient_id);
            }

            if (!PatientUtils.validateData(patient)) {
                triage.data_quality_issues.push(patient_id);
            }
            let riskScore = 0;

            // Check blood pressure
            riskScore += PatientUtils.scoreBloodPressure(patient);
            // Check temperature
            riskScore += PatientUtils.scoreTemperature(patient);
            // Check age
            riskScore += PatientUtils.scoreAge(patient);

            if (riskScore >= 4) {
                triage.high_risk_patients.push(patient_id);
            }
        });

        return triage;
    }

    static validateData(patient: Patient) {
        const { blood_pressure, temperature, age } = patient;

        return PatientUtils.validateBloodPressure(blood_pressure) &&
                PatientUtils.validateTemperature(temperature) &&
                PatientUtils.validateAge(age);
    }

    private static validateBloodPressure(blood_pressure: any) {
        return typeof blood_pressure === 'string' &&  /^\d+\/\d+$/.test(blood_pressure);
    }

    private static validateTemperature(temperature: any) {
        return typeof temperature === 'number';
    }

    private static validateAge(age: any) {
        return typeof age === 'number';
    }

    // Return risk score for blood pressure
    static scoreBloodPressure(patient: Patient): number {
        let score = 0; // Normal or not valid

        // Should be scored 0 if not valid
        if (!PatientUtils.validateBloodPressure(patient.blood_pressure)) {
            return score;
        }
        
        const [systolic, diastolic] = patient.blood_pressure.split('/').map(Number);

        
        
        if (systolic >= 140 || diastolic >= 90) { // Stage 2
            score = 3;
        } else if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) { // Stage 1
            score = 2;
        } else if ((systolic >= 120 && systolic <= 129) && diastolic < 80) { // Elevated
            score = 1;
        } 

        return score;
    }

    static scoreTemperature(patient: Patient): number {
        const temp = patient.temperature;
        let score = 0; // Normal

        if (!PatientUtils.validateTemperature(temp)) {
            return score;
        }

        // High fever
        if (temp >= 101) { // High Fever
            score = 2;
        } else if (temp >= 99.6 && temp < 101) { // Low Fever
            score = 1;
        }

        return score;
    }

    static scoreAge(patient: Patient): number {
        const age = patient.age;
        let score = 0; // Under 40

        if (!PatientUtils.validateAge(age)) {
            return score;
        }

        if (age > 65) {
            score = 2;
        } else if (age >= 40 && age <= 65) {
            score = 1;
        }

        return score;
    }
}