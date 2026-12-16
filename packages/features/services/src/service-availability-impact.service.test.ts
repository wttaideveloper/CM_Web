import assert from "node:assert/strict";
import { afterEach, describe, it } from "vitest";

import {
  buildServiceAvailabilityImpactChange,
  buildServiceAvailabilityImpactUrl,
  getServiceAvailabilityImpact,
  normalizeServiceAvailabilityImpactResponse,
  serviceAvailabilityImpactChangeKey,
  serviceAvailabilityImpactErrorMessage,
} from "./service-availability-impact.service.ts";

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Bad Request",
    json: async () => body,
  } as Response;
}

const persistedAvailability = [
  { day: "monday", is_available: true, start_time: "09:00", end_time: "18:00", slot_length: "60" },
  { day: "friday", is_available: true, start_time: "10:00", end_time: "16:00", slot_length: "30" },
];

describe("Service availability impact", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

it("detects schedule, duration and capacity changes and sends only changed fields", () => {
  assert.deepEqual(
    buildServiceAvailabilityImpactChange({
      initialAvailability: persistedAvailability,
      currentAvailability: [{ ...persistedAvailability[0], slot_length: "45" }],
      initialMaxParticipants: 2,
      currentMaxParticipants: 4,
      initialDurationMinutes: 60,
      currentDurationMinutes: 45,
    }),
    {
      availability: [{ ...persistedAvailability[0], slot_length: "45" }],
      max_participants: 4,
      duration_minutes: 45,
    },
  );

  assert.deepEqual(
    buildServiceAvailabilityImpactChange({
      initialAvailability: persistedAvailability,
      currentAvailability: persistedAvailability,
      initialMaxParticipants: 2,
      currentMaxParticipants: 2,
      initialDurationMinutes: 60,
      currentDurationMinutes: 60,
    }),
    {},
  );
  assert.equal(serviceAvailabilityImpactChangeKey({}), null);
});

it("maps an empty edited schedule without changing the existing save payload shape", () => {
  assert.deepEqual(
    buildServiceAvailabilityImpactChange({
      initialAvailability: persistedAvailability,
      currentAvailability: [],
      initialMaxParticipants: null,
      currentMaxParticipants: null,
      initialDurationMinutes: 30,
      currentDurationMinutes: 30,
    }),
    { availability: [] },
  );
});

it("invalidates a prior preview when relevant values change", () => {
  const firstKey = serviceAvailabilityImpactChangeKey({ duration_minutes: 45 });
  const secondKey = serviceAvailabilityImpactChangeKey({ duration_minutes: 60 });

  assert.notEqual(firstKey, secondKey);
  assert.equal(firstKey === secondKey, false);
});

it("includes blocked-period changes and does not invent an impact for unchanged periods", () => {
  const initialBlockedPeriods = [{
    start_date: "2026-11-29",
    end_date: "2026-11-29",
    start_time: "09:00",
    end_time: "17:00",
    reason: null,
  }];

  assert.deepEqual(
    buildServiceAvailabilityImpactChange({
      initialAvailability: persistedAvailability,
      currentAvailability: persistedAvailability,
      initialMaxParticipants: null,
      currentMaxParticipants: null,
      initialDurationMinutes: 60,
      currentDurationMinutes: 60,
      initialBlockedPeriods,
      currentBlockedPeriods: [{ ...initialBlockedPeriods[0], start_time: "10:00" }],
    }),
    { blocked_periods: [{ ...initialBlockedPeriods[0], start_time: "10:00" }] },
  );

  assert.deepEqual(
    buildServiceAvailabilityImpactChange({
      initialAvailability: persistedAvailability,
      currentAvailability: persistedAvailability,
      initialMaxParticipants: null,
      currentMaxParticipants: null,
      initialDurationMinutes: 60,
      currentDurationMinutes: 60,
      initialBlockedPeriods,
      currentBlockedPeriods: initialBlockedPeriods,
    }),
    {},
  );
});

it("does not create a preview request for unrelated Service edits", () => {
  const change = buildServiceAvailabilityImpactChange({
    initialAvailability: persistedAvailability,
    currentAvailability: persistedAvailability,
    initialMaxParticipants: 2,
    currentMaxParticipants: 2,
    initialDurationMinutes: 60,
    currentDurationMinutes: 60,
  });

  assert.deepEqual(change, {});
  assert.equal(serviceAvailabilityImpactChangeKey(change), null);
});

it("normalizes zero-impact and affected bookings with multiple reasons", () => {
  const zero = normalizeServiceAvailabilityImpactResponse({ affected_count: 0, bookings: [], note: "No existing bookings are affected." });
  assert.deepEqual(zero, { affected_count: 0, bookings: [], note: "No existing bookings are affected." });

  const affected = normalizeServiceAvailabilityImpactResponse({
    affected_count: 1,
    bookings: [{
      id: "booking-1",
      reference: "BK-0001",
      status: "confirmed",
      stage: "confirmed",
      starts_at: "2026-11-26T10:00:00Z",
      customer_name: "Customer One",
      participants: 2,
      payment_status: "paid",
      reasons: ["blocked", "over_capacity"],
    }],
    note: "Review this booking before saving.",
  });

  assert.deepEqual(affected.bookings[0]?.reasons, ["blocked", "over_capacity"]);
  assert.equal(affected.bookings[0]?.reference, "BK-0001");
});

it("rejects malformed impact envelopes and booking records", () => {
  assert.throws(
    () => normalizeServiceAvailabilityImpactResponse({ affected_count: -1, bookings: [], note: "" }),
    /impact response is malformed/,
  );
  assert.throws(
    () => normalizeServiceAvailabilityImpactResponse({ affected_count: 1, bookings: [{ id: "booking-1" }], note: "" }),
    /malformed booking/,
  );
});

it("posts the documented changed-field body through the authenticated API path", async () => {
  let requestedUrl = "";
  let requestedInit: RequestInit | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestedInit = init;
    return jsonResponse({ affected_count: 0, bookings: [], note: "No impact." });
  }) as typeof fetch;

  const result = await getServiceAvailabilityImpact("service/1", { duration_minutes: 45 });

  assert.equal(result.affected_count, 0);
  assert.equal(requestedUrl, "/api/v1/services/service%2F1/availability-impact");
  assert.equal(requestedInit?.method, "POST");
  assert.equal(requestedInit?.credentials, "include");
  assert.deepEqual(JSON.parse(String(requestedInit?.body)), { duration_minutes: 45 });
});

it("reports preview validation failures without fabricating zero impact", async () => {
  globalThis.fetch = (async () => jsonResponse({ detail: "The schedule is invalid." }, 422)) as typeof fetch;

  await assert.rejects(
    () => getServiceAvailabilityImpact("service-1", { availability: [] }),
    /schedule is invalid/,
  );
  assert.match(serviceAvailabilityImpactErrorMessage(new Error("preview unavailable")), /preview unavailable/);
});

it("keeps the impact URL scoped to a supplied Service API base", () => {
  assert.equal(
    buildServiceAvailabilityImpactUrl("service-1", "/api/platform-super-admin/services/"),
    "/api/platform-super-admin/services/service-1/availability-impact",
  );
});
});
