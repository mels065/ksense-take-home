import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type HealthcareAPIType = typeof import("./HealthcareAPI").default;

const patientResponse = ({
  page = 1,
  hasNext = false,
  limit = 5,
}: {
  page?: number;
  hasNext?: boolean;
  limit?: number;
} = {}): PatientResponse => ({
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
    limit,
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
        new Response(JSON.stringify(patientResponse({ page: 1, hasNext: true })), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse({ page: 2, limit: 10 })), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const controller = new AbortController();
    const firstPage = await HealthcareAPI.loadPatients();
    const secondPage = await HealthcareAPI.loadPatients({
      page: 2,
      limit: 10,
      signal: controller.signal,
    });

    expect(firstPage.pagination).toMatchObject({
      page: 1,
      hasNext: true,
      hasPrevious: false,
    });
    expect(secondPage.pagination).toMatchObject({
      page: 2,
      limit: 10,
      hasNext: false,
      hasPrevious: true,
    });
    expect(firstPage.pagination.limit).toBe(5);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstUrl = new URL(fetchMock.mock.calls[0][0].toString());
    const secondUrl = new URL(fetchMock.mock.calls[1][0].toString());
    expect(firstUrl.searchParams.get("page")).toBe("1");
    expect(firstUrl.searchParams.get("limit")).toBe("5");
    expect(secondUrl.searchParams.get("page")).toBe("2");
    expect(secondUrl.searchParams.get("limit")).toBe("10");
    expect(fetchMock.mock.calls[1][1]?.signal).toBe(controller.signal);
  });

  it("preserves the requested page size when retrying", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, { status: 429, statusText: "Too Many Requests" }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse({ page: 3, limit: 20 })), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients({ page: 3, limit: 20 });
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.pagination).toMatchObject({ page: 3, limit: 20 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [input] of fetchMock.mock.calls) {
      const url = new URL(input.toString());
      expect(url.searchParams.get("page")).toBe("3");
      expect(url.searchParams.get("limit")).toBe("20");
    }
  });

  it("retries a 429 response and succeeds within the retry limit", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, { status: 429, statusText: "Too Many Requests" }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients();
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.pagination.page).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries a transient network failure", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients();
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.data).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries an empty page when pagination reports patient records", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...patientResponse(), data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients();
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.data).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns an empty page when pagination reports no patient records", async () => {
    const emptyResponse: PatientResponse = {
      ...patientResponse({ page: 1 }),
      data: [],
      pagination: {
        ...patientResponse({ page: 1 }).pagination,
        total: 0,
        totalPages: 0,
      },
    };
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(emptyResponse), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await HealthcareAPI.loadPatients();

    expect(result.data).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries an invalid response and succeeds when a valid response arrives", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ pagination: { total: 0 } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(patientResponse({ page: 1 })), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients();
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.data).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports an invalid response after exhausting retries", async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ pagination: { total: 0 } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const loadPromise = HealthcareAPI.loadPatients();
    const rejection = expect(loadPromise).rejects.toThrow(
      "Invalid patient response after 10 attempts",
    );
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetch).toHaveBeenCalledTimes(10);
  });

  it("reports an empty response after exhausting retries", async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ...patientResponse({ page: 1 }), data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const loadPromise = HealthcareAPI.loadPatients();
    const rejection = expect(loadPromise).rejects.toThrow(
      "No patient data returned after 10 attempts",
    );
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetch).toHaveBeenCalledTimes(10);
  });

  it("throws a 429 error after exhausting the retry limit", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(null, { status: 429, statusText: "Too Many Requests" }),
    );

    const loadPromise = HealthcareAPI.loadPatients();
    const rejection = expect(loadPromise).rejects.toThrow(
      "Request failed (429 Too Many Requests)",
    );
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(10);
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
        new Response(JSON.stringify(patientResponse()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const loadPromise = HealthcareAPI.loadPatients();
    await vi.runAllTimersAsync();
    const result = await loadPromise;

    expect(result.data[0].patient_id).toBe("DEMO1");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("throws a server error after exhausting the retry limit", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(null, { status: 500, statusText: "Internal Server Error" }),
    );

    const loadPromise = HealthcareAPI.loadPatients();
    const rejection = expect(loadPromise).rejects.toThrow(
      "Request failed (500 Internal Server Error)",
    );
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(10);
  });
});