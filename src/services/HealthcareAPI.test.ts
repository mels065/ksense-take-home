import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type HealthcareAPIType = typeof import("./HealthcareAPI").default;

const patientResponse = (
  page: number,
  hasNext = false,
): PatientResponse => ({
  data: [
    {
      patient_id: `DEMO${page}`,
      name: "Test Patient",
      age: 40,
      gender: "Other",
      blood_pressure: "120/80",
      temperature: 98.6,
      visit_date: "2025-01-01",
      diagnosis: "",
      medications: "",
    },
  ],
  pagination: {
    page,
    limit: 5,
    total: hasNext ? 10 : 5,
    totalPages: hasNext ? 2 : 1,
    hasNext,
    hasPrevious: page > 1,
  },
});

describe("HealthcareAPI", () => {
  let HealthcareAPI: HealthcareAPIType;

  beforeEach(async () => {
    vi.stubEnv("VITE_API_KEY", "test-api-key");
    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn());
    HealthcareAPI = (await import("./HealthcareAPI")).default;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("loads separate pages and includes the requested page in the URL", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse(1, true)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse(2)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const firstPage = await HealthcareAPI.loadPatients(1);
    const secondPage = await HealthcareAPI.loadPatients(2);

    expect(firstPage.pagination).toMatchObject({
      page: 1,
      hasNext: true,
      hasPrevious: false,
    });
    expect(secondPage.pagination).toMatchObject({
      page: 2,
      hasNext: false,
      hasPrevious: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0].toString()).toContain("page=1");
    expect(fetchMock.mock.calls[1][0].toString()).toContain("page=2");
  });

  it("retries a 429 response and succeeds within the retry limit", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, { status: 429, statusText: "Too Many Requests" }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse(1)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients(1);
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.pagination.page).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws a 429 error after three attempts", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(null, { status: 429, statusText: "Too Many Requests" }),
    );

    const loadPromise = HealthcareAPI.loadPatients(1);
    const rejection = expect(loadPromise).rejects.toThrow(
      "Request failed (429 Too Many Requests)",
    );
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("retries server errors and returns the successful response", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, { status: 500, statusText: "Internal Server Error" }),
      )
      .mockResolvedValueOnce(
        new Response(null, { status: 503, statusText: "Service Unavailable" }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse(1)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients(1);
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.data[0].patient_id).toBe("DEMO1");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("throws a server error after three attempts", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(null, { status: 500, statusText: "Internal Server Error" }),
    );

    const loadPromise = HealthcareAPI.loadPatients(1);
    const rejection = expect(loadPromise).rejects.toThrow(
      "Request failed (500 Internal Server Error)",
    );
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});