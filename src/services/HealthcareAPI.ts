const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "https://assessment.ksensetech.com/api"
).replace(/\/+$/, "");
const API_KEY = import.meta.env.VITE_API_KEY;

interface PatientRequestOptions {
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}

function isPatientResponse(value: unknown): value is PatientResponse {
  if (typeof value !== "object" || value === null || !("data" in value) ||
      !("pagination" in value)) {
    return false;
  }

  const { data, pagination } = value;
  return Array.isArray(data) &&
    typeof pagination === "object" &&
    pagination !== null &&
    "total" in pagination &&
    typeof pagination.total === "number";
}

export default class HealthcareAPI {
  private static readonly minRequestIntervalMs = 3000;
  private static requestQueue: Promise<void> = Promise.resolve();
  private static nextRequestAt = 0;

  private static waitForPacing(
    delay: number,
    signal?: AbortSignal,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout>;

      const onAbort = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        reject(new DOMException("The operation was aborted.", "AbortError"));
      };

      timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, delay);

      signal?.addEventListener("abort", onAbort, { once: true });

      if (signal?.aborted) {
        onAbort();
      }
    });
  }

  private static fetchPatientPage(
    opt: PatientRequestOptions = {},
  ): Promise<Response> {
    const { page = 1, limit = 5, signal } = opt;

    if (!API_KEY) {
      throw new Error(
        "API key not configured. Add VITE_API_KEY to your .env.local file.",
      );
    }

    const request = HealthcareAPI.requestQueue.then(async () => {
      if (signal?.aborted) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }

      const delay = Math.max(
        0,
        HealthcareAPI.nextRequestAt - Date.now(),
      );

      if (delay > 0) {
        await HealthcareAPI.waitForPacing(delay, signal);
      }

      if (signal?.aborted) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }

      HealthcareAPI.nextRequestAt =
        Date.now() + HealthcareAPI.minRequestIntervalMs;

      const url = new URL(`${API_BASE_URL}/patients`);
      url.searchParams.set("page", String(page));
      url.searchParams.set("limit", String(limit));

      return fetch(url, {
        headers: { "x-api-key": API_KEY },
        signal,
      });
    });

    // Keep a failed request from blocking requests queued behind it.
    HealthcareAPI.requestQueue = request.then(
      () => undefined,
      () => undefined,
    );

    return request;
  }

  static async loadPatients(
    opt: PatientRequestOptions = {},
  ): Promise<PatientResponse> {
    const { page = 1, limit = 5, signal } = opt;

    if (!API_KEY) {
      throw new Error(
        "API key not configured. Add VITE_API_KEY to your .env.local file.",
      );
    }

    const maxAttempts = 10;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      let response: Response | undefined;
      try {
        response = await HealthcareAPI.fetchPatientPage({ page, limit, signal });
      } catch (requestError) {
        if (
          signal?.aborted ||
          (requestError instanceof Error && requestError.name === "AbortError") ||
          attempt === maxAttempts
        ) {
          throw requestError;
        }
      }

      if (response?.ok) {
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          if (attempt === maxAttempts) {
            throw new Error(
              `Invalid JSON patient response after ${maxAttempts} attempts`,
            );
          }
        }

        if (isPatientResponse(body)) {
          if (body.data.length > 0 || body.pagination.total === 0) {
            return body;
          }

          if (attempt === maxAttempts) {
            throw new Error(
              `No patient data returned after ${maxAttempts} attempts`,
            );
          }
        } else if (attempt === maxAttempts) {
          throw new Error(
            `Invalid patient response after ${maxAttempts} attempts: expected a data array and pagination total.`,
          );
        }
      } else if (response) {
        const isRetryable =
          response.status === 429 ||
          (response.status >= 500 && response.status <= 599);

        if (!isRetryable || attempt === maxAttempts) {
          throw new Error(
            `Request failed (${response.status} ${response.statusText})`,
          );
        }
      }

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 1000 * 2 ** (attempt - 1));
      });
    }

    throw new Error("Request failed");
  }
}