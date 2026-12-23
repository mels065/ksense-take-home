const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "https://assessment.ksensetech.com/api"
).replace(/\/+$/, "");
const API_KEY = import.meta.env.VITE_API_KEY;

export default class HealthcareAPI {
  static async loadPatients(
    page: number,
    signal?: AbortSignal,
  ): Promise<PatientResponse> {
    if (!API_KEY) {
      throw new Error(
        "API key not configured. Add VITE_API_KEY to your .env.local file.",
      );
    }

    const url = new URL(`${API_BASE_URL}/patients`);
    url.searchParams.set("page", String(page));
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const response = await fetch(url, {
        headers: { "x-api-key": API_KEY },
        signal,
      });

      if (response.ok) {
        return await response.json();
      }

      const isRetryable =
        response.status === 429 ||
        (response.status >= 500 && response.status <= 599);

      if (!isRetryable || attempt === maxAttempts) {
        throw new Error(
          `Request failed (${response.status} ${response.statusText})`,
        );
      }

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 1000 * 2 ** (attempt - 1));
      });
    }

    throw new Error("Request failed");
  }
}
