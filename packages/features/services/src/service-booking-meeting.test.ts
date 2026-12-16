import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  buildServiceBookingMeetingGenerateUrl,
  buildServiceBookingMeetingUrl,
  generateServiceBookingMeeting,
  getServiceBookingMeeting,
  ServiceBookingApiError,
} from "./service-booking.service.ts";
import { getServiceBookingMeetingGenerationAction, normalizeServiceBookingMeetingResponse } from "./service-booking-meeting.models.ts";

const originalFetch = globalThis.fetch;

const meeting = {
  booking_id: "booking-1",
  virtual: true,
  status: "created",
  link_source: "generated",
  meeting_link: "https://meet.example.test/booking-1",
  provider: "google_meet",
  provider_label: "Google Meet",
  passcode: null,
  dial_in: [{ phone: "+1 555 0100" }],
  instructions: null,
  auto_generate: true,
  shared_with_slot: false,
  connection_status: "connected",
  last_error: null,
  attempts: 0,
  needs_attention: false,
  generated_at: "2026-12-03T07:41:34.578Z",
  manual_fallback: null,
};

afterEach(() => { globalThis.fetch = originalFetch; });

test("builds the booking-level meeting path without changing the existing detail path", () => {
  assert.equal(buildServiceBookingMeetingUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/meeting");
  assert.equal(buildServiceBookingMeetingGenerateUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/meeting/generate");
});

test("selects Generate or Retry without replacing generated links or manual fallback", () => {
  assert.equal(getServiceBookingMeetingGenerationAction({ status: "none", link_source: "none" }), "generate");
  assert.equal(getServiceBookingMeetingGenerationAction({ status: "failed", link_source: "none", needs_attention: true, manual_fallback: "https://fallback.example.test" }), "retry");
  assert.equal(getServiceBookingMeetingGenerationAction({ status: "created", link_source: "generated", meeting_link: "https://meet.example.test" }), null);
  assert.equal(getServiceBookingMeetingGenerationAction({ status: "manual", link_source: "manual", meeting_link: "https://manual.example.test" }), null);
});

test("normalizes generated, manual and nullable meeting fields without restricting unknown enum values", () => {
  const normalized = normalizeServiceBookingMeetingResponse(meeting);
  assert.deepEqual(normalized.dial_in, [{ phone: "+1 555 0100" }]);
  assert.equal(normalized.status, "created");
  assert.equal(normalized.link_source, "generated");
  assert.deepEqual(normalizeServiceBookingMeetingResponse({ ...meeting, status: "future_status", link_source: "manual", meeting_link: null, provider: null, provider_label: null, dial_in: null, manual_fallback: "https://fallback.example" }).manual_fallback, "https://fallback.example");
});

test("rejects malformed and negative booking meeting data", () => {
  assert.throws(() => normalizeServiceBookingMeetingResponse({ ...meeting, attempts: -1 }));
  assert.throws(() => normalizeServiceBookingMeetingResponse({ ...meeting, needs_attention: "yes" }));
  assert.throws(() => normalizeServiceBookingMeetingResponse({ ...meeting, generated_at: "not-a-date" }));
  assert.throws(() => normalizeServiceBookingMeetingResponse({ ...meeting, meeting_link: 42 }));
});

test("loads the privileged GET endpoint with the existing authenticated Service Booking pattern", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return new Response(JSON.stringify(meeting), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;

  const result = await getServiceBookingMeeting("booking-1");
  assert.equal(result.booking_id, "booking-1");
  assert.equal(requests[0]?.url, "/api/v1/service-bookings/booking-1/meeting");
  assert.equal(requests[0]?.init?.method, "GET");
  assert.equal(requests[0]?.init?.credentials, "include");
});

test("submits generation explicitly and returns the Backend result", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return new Response(JSON.stringify(meeting), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;

  const result = await generateServiceBookingMeeting("booking-1");

  assert.equal(result.meeting_link, meeting.meeting_link);
  assert.equal(requests[0]?.url, "/api/v1/service-bookings/booking-1/meeting/generate");
  assert.equal(requests[0]?.init?.method, "POST");
  assert.equal(requests[0]?.init?.credentials, "include");
  assert.equal(requests[0]?.init?.body, undefined);
});

test("supports an explicit second call for Retry without automatic duplicate submission", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify(meeting), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;

  await generateServiceBookingMeeting("booking-1");
  await generateServiceBookingMeeting("booking-1");

  assert.equal(calls, 2);
});

test("surfaces authorization and malformed-response errors without mutations", async () => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403 })) as typeof fetch;
  await assert.rejects(() => getServiceBookingMeeting("booking-1"), (error: unknown) => error instanceof ServiceBookingApiError && error.status === 403);

  globalThis.fetch = (async () => new Response(JSON.stringify({ booking_id: "booking-1" }), { status: 200 })) as typeof fetch;
  await assert.rejects(() => getServiceBookingMeeting("booking-1"), (error: unknown) => error instanceof Error && /malformed/.test(error.message));
});
