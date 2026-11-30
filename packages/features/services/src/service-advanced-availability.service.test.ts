import { afterEach, describe, expect, it } from "vitest";

import { createService, updateService } from "./services/service.service.ts";

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => body,
  } as Response;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Service advanced availability payloads", () => {
  it("serializes default nulls and explicit values through Service POST", async () => {
    let requestUrl = "";
    let requestBody: unknown;
    globalThis.fetch = (async (input, init) => {
      requestUrl = String(input);
      requestBody = JSON.parse(String(init?.body));
      return jsonResponse({ id: "service-1" });
    }) as typeof fetch;

    await createService({
      enterprise_id: "enterprise-1",
      service_name: "Holiday consultation",
      service_description: "A service",
      service_category: "Wellness",
      service_price: 10,
      duration: 30,
      availability_status: true,
      service_status: true,
      min_notice_minutes: null,
      max_advance_days: 30,
      blocked_periods: [{ start_date: "2026-12-25", end_date: "2026-12-25", start_time: "09:00", end_time: "17:00", reason: "Holiday" }],
    });

    expect(requestUrl).toBe("/api/v1/services/");
    expect(requestBody).toMatchObject({ min_notice_minutes: null, max_advance_days: 30 });
    expect((requestBody as { blocked_periods: unknown[] }).blocked_periods).toEqual([
      { start_date: "2026-12-25", end_date: "2026-12-25", start_time: "09:00", end_time: "17:00", reason: "Holiday" },
    ]);
  });

  it("keeps the existing Service PUT route for advanced availability edits", async () => {
    let requestUrl = "";
    globalThis.fetch = (async (input) => {
      requestUrl = String(input);
      return jsonResponse({ id: "service-1" });
    }) as typeof fetch;

    await updateService("service-1", { min_notice_minutes: 0, max_advance_days: null, blocked_periods: [] });

    expect(requestUrl).toBe("/api/v1/services/service-1");
  });
});
