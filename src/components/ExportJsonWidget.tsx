import { useState } from "react";

import HealthcareAPI from "../services/HealthcareAPI";
import PatientUtils from "../utils/PatientUtils";

function ExportJsonWidget() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function clickHandler() {
        const MAX_EXEC_TIME = 90000;
        const LIMIT = 20;

        let res: PatientResponse;
        let patients: Patient[] = [];

        try {
            setError(null);
            setLoading(true);

            // Gather all patient data
            res = await HealthcareAPI.loadPatients({ limit: LIMIT });
            patients = res.data;

            const beginTime = Date.now();
            while (res.pagination.hasNext) {
                res = await HealthcareAPI.loadPatients({
                    page: res.pagination.page + 1,
                    limit: LIMIT,
                });
                patients = [...patients, ...res.data];

                if (Date.now() - beginTime > MAX_EXEC_TIME) {
                    throw new Error("Gathering all patient data took too long");
                }

                
            }

            if (patients.length === 0) {
                throw new Error("No patient data to export");
            }

            // Triage patients based on their risk conditions
            const triage = PatientUtils.triagePatientsOnRiskFactors(patients);

            // Export data as JSON file
            const jsonData = JSON.stringify(triage, null, 2);
            const blob = new Blob([jsonData], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "triage.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch(err) {
            setError(
                err instanceof Error
            ? err.message
            : "Unable to export data",
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="export-widget" aria-label="Export patient data">
            <button
                className="export-button"
                type="button"
                onClick={clickHandler}
                disabled={loading}
            >
                {loading ? "Preparing export…" : "Export JSON"}
            </button>
            {error && (
                <p className="export-error" role="alert">
                    {error}
                </p>
            )}
        </section>
    )
}

export default ExportJsonWidget;
