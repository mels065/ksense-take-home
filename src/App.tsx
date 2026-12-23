import { useEffect, useState } from "react";
import HealthcareAPI from "./services/HealthcareAPI";
import ExportJsonWidget from "./components/ExportJsonWidget";

function App() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [pagination, setPagination] =
    useState<PatientResponse["pagination"] | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPatients() {
      setLoading(true);
      setError(null);

      try {
        const result = await HealthcareAPI.loadPatients({
          page,
          signal: controller.signal,
        });

        if (!result.data) {
          throw new Error("Unable to load data");
        }

        setPatients(result.data);
        setPagination(result.pagination);
      } catch (requestError) {
        if (requestError instanceof Error && requestError.name === "AbortError") {
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load patient data.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadPatients();
    return () => controller.abort();
  }, [page]);

  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="brand-mark" aria-hidden="true">+</div>
        <div>
          <p className="eyebrow">CARE OVERVIEW</p>
          <h1>Patient dashboard</h1>
        </div>
        <span className="secure-label"><span /> Secure connection</span>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">PATIENT RECORDS</p>
          <h2>Recent patients</h2>
          <p className="subtitle">Review patient details and visit information.</p>
        </div>
        {pagination && (
          <div className="total-count">
            <strong>{pagination.total}</strong>
            <span>Total patients</span>
          </div>
        )}
      </section>

      <section className="panel" aria-label="Patient records">
        {error ? (
          <div className="message error" role="alert">
            <strong>Could not load patient records</strong>
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div className="message" role="status">Loading patient records…</div>
        ) : patients.length === 0 ? (
          <div className="message">No patient records found.</div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Age / gender</th>
                    <th>Blood pressure</th>
                    <th>Temperature</th>
                    <th>Visit date</th>
                    <th>Diagnosis</th>
                    <th>Medications</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((patient) => (
                    <tr key={patient.patient_id}>
                      <td>
                        <strong className="patient-name">{patient.name}</strong>
                        <span className="patient-id">{patient.patient_id}</span>
                      </td>
                      <td>{patient.age} <span className="muted">/ {patient.gender}</span></td>
                      <td>{patient.blood_pressure}</td>
                      <td>{patient.temperature}°F</td>
                      <td>{patient.visit_date}</td>
                      <td><span className="diagnosis">{patient.diagnosis}</span></td>
                      <td className="medications">{patient.medications}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination && (
              <footer className="pagination">
                <span>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="page-actions">
                  <button
                    type="button"
                    onClick={() => setPage((current) => current - 1)}
                    disabled={!pagination.hasPrevious || loading}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((current) => current + 1)}
                    disabled={!pagination.hasNext || loading}
                  >
                    Next
                  </button>
                </div>
              </footer>
            )}
          </>
        )}
      </section>

      <ExportJsonWidget />

      <p className="footnote">Patient information is confidential. Handle records according to your organization’s policies.</p>
    </main>
  );
}

export default App;
