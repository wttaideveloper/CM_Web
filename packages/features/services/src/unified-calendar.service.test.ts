import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { buildUnifiedCalendarUrl, getUnifiedCalendar, UnifiedCalendarApiError } from "./unified-calendar.service.ts";

const originalFetch = globalThis.fetch;

afterEach(() => { globalThis.fetch = originalFetch; });

test("serializes Enterprise filters and does not add a status-only backend parameter", () => {
  const url = buildUnifiedCalendarUrl({ role: "enterprise", enterpriseId: "enterprise-1", dateFrom: "2026-12-01", dateTo: "2026-12-07", modules: ["service", "training"], providerId: "provider-1", serviceId: "service-1", includeCancelled: true });
  assert.equal(url, "/api/v1/calendar?date_from=2026-12-01&date_to=2026-12-07&modules=service%2Ctraining&enterprise_id=enterprise-1&provider_id=provider-1&service_id=service-1&include_cancelled=true");
  assert.equal(url.includes("status="), false);
});

test("serializes Provider filters without enterprise or provider identity injection", () => {
  const url = buildUnifiedCalendarUrl({ role: "provider", enterpriseId: "enterprise-1", providerId: "provider-1", dateFrom: "2026-12-01", dateTo: "2026-12-01", modules: ["service"] });
  assert.equal(url, "/api/v1/calendar?date_from=2026-12-01&date_to=2026-12-01&modules=service");
});

test("serializes the Provider Event module without client-supplied provider identity", () => {
  const url = buildUnifiedCalendarUrl({ role: "provider", providerId: "provider-1", dateFrom: "2026-12-01", dateTo: "2026-12-07", modules: ["event"] });
  assert.equal(url, "/api/v1/calendar?date_from=2026-12-01&date_to=2026-12-07&modules=event");
  assert.equal(url.includes("provider_id"), false);
});

test("rejects an unexpected response scope and maps documented backend errors", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ code: "RANGE_TOO_LONG", detail: "Too long" }), { status: 422 });
  await assert.rejects(() => getUnifiedCalendar({ role: "enterprise", enterpriseId: "enterprise-1", dateFrom: "2026-12-01", dateTo: "2026-12-07" }), (error: unknown) => error instanceof UnifiedCalendarApiError && error.code === "RANGE_TOO_LONG");
});

test("distinguishes a successful HTTP response with malformed calendar data", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ items: [], total: 1 }), { status: 200 });
  await assert.rejects(() => getUnifiedCalendar({ role: "enterprise", enterpriseId: "enterprise-1", dateFrom: "2026-12-01", dateTo: "2026-12-07" }), (error: unknown) => error instanceof UnifiedCalendarApiError && error.status === 502 && error.code === "INVALID_RESPONSE");
});
