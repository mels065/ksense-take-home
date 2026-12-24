interface Patient {
  patient_id: string;
  name: string;
  age: any;
  gender: string;
  blood_pressure: any;
  temperature: any;
  visit_date: string;
  diagnosis: string;
  medications: string;
}

interface PatientResponse {
  data: Patient[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}

interface RiskTriage {
    high_risk_patients: string[];
    fever_patients: string[];
    data_quality_issues: string[];
}

interface PatientRequestOptions {
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}