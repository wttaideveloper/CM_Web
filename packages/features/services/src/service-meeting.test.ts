import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  buildServiceMeetingSettingsUrl,
  getServiceMeetingSettings,
  updateServiceMeetingSettings,
  ServiceMeetingApiError,
} from "./service-meeting.service.ts";
import { normalizeServiceMeetingSettings } from "./service-meeting.models.ts";

const originalFetch = globalThis.fetch;

const settings = {
  service_id: "service-1",
  virtual: true,
  provider: "google_meet",
  provider_label: "Google Meet",
  auto_generate: true,
  connection_status: "connected",
  manual_link: null,
  manual_passcode: null,
  manual_instructions: "Join from the booking details page.",
  shared_per_slot: false,
  failed_upcoming: 0,
};

afterEach(() => { globalThis.fetch = originalFetch; });

test("builds the service-scoped meeting settings URL safely", () => {
  assert.equal(buildServiceMeetingSettingsUrl("service/1"), "/api/v1/meetings/services/service%2F1");
});
test("normalizes nullable manual values and verified service meeting fields", () => {
  const normalized = normalizeServiceMeetingSettings({ ...settings, provider: null, provider_label: null, manual_link: null, manual_passcode: null });
  assert.equal(normalized.provider, null);
  assert.equal(normalized.manual_link, null);
  assert.equal(normalized.shared_per_slot, false);
});

test("rejects malformed provider, booleans and counts", () => {
  assert.throws(() => normalizeServiceMeetingSettings({ ...settings, provider: "skype" }));
  assert.throws(() => normalizeServiceMeetingSettings({ ...settings, auto_generate: "true" }));
  assert.throws(() => normalizeServiceMeetingSettings({ ...settings, failed_upcoming: -1 }));
});

test("uses the authenticated GET pattern", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return new Response(JSON.stringify(settings), { status: 200 });
  }) as typeof fetch;

  await getServiceMeetingSettings("service-1");
  assert.equal(requests[0]?.url, "/api/v1/meetings/services/service-1");
  assert.equal(requests[0]?.init?.method, "GET");
  assert.equal(requests[0]?.init?.credentials, "include");
});

test("sends only changed, allowlisted PUT fields", async () => {
  let body = "";
  globalThis.fetch = (async (_input, init) => {
    body = String(init?.body);
    return new Response(JSON.stringify({ ...settings, manual_link: "https://example.test/meeting" }), { status: 200 });
  }) as typeof fetch;

  await updateServiceMeetingSettings("service-1", { manual_link: "https://example.test/meeting" });
  assert.deepEqual(JSON.parse(body), { manual_link: "https://example.test/meeting" });
});

test("supports automatic generation with a manual fallback without inventing fields", async () => {
  let body = "";
  globalThis.fetch = (async (_input, init) => {
    body = String(init?.body);
    return new Response(JSON.stringify({ ...settings, auto_generate: true, manual_link: "https://example.test/fallback" }), { status: 200 });
  }) as typeof fetch;

  await updateServiceMeetingSettings("service-1", {
    provider: "google_meet",
    auto_generate: true,
    manual_link: "https://example.test/fallback",
    manual_passcode: "fallback-passcode",
    manual_instructions: "Use the fallback only if generation is unavailable.",
  });

  assert.deepEqual(JSON.parse(body), {
    provider: "google_meet",
    auto_generate: true,
    manual_link: "https://example.test/fallback",
    manual_passcode: "fallback-passcode",
    manual_instructions: "Use the fallback only if generation is unavailable.",
  });
});

test("surfaces authorization errors and rejects empty updates", async () => {
  await assert.rejects(() => updateServiceMeetingSettings("service-1", {}), /at least one/i);

  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: "Enterprise Admin only" }), { status: 403 })) as typeof fetch;
  await assert.rejects(
    () => updateServiceMeetingSettings("service-1", { auto_generate: false }),
    (error: unknown) => error instanceof ServiceMeetingApiError && error.status === 403,
  );
});
