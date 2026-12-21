import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  buildEventMeetingUrl,
  buildEventSessionMeetingUrl,
  buildTrainingSessionMeetingUrl,
  deleteGeneratedEventMeeting,
  deleteGeneratedEventSessionMeeting,
  deleteGeneratedTrainingSessionMeeting,
  generateEventMeeting,
  generateEventSessionMeeting,
  generateTrainingSessionMeeting,
  getCustomerEventMeeting,
  getCustomerTrainingMeetings,
  getEventMeeting,
  getEventSessionMeeting,
  getEventSessionMeetings,
  getTrainingSessionMeeting,
  getTrainingSessionMeetings,
  updateEventMeeting,
  updateEventSessionMeeting,
  updateTrainingSessionMeeting,
} from "./meeting-resource.service.ts";
import {
  normalizeCustomerEventMeeting,
  normalizeCustomerTrainingMeetings,
  normalizeEventMeeting,
  normalizeMeetingResourceUpdate,
  normalizeSessionMeeting,
  normalizeSessionMeetingList,
  normalizeTrainingSessionMeeting,
  normalizeTrainingSessionMeetingList,
} from "./meeting-resource.models.ts";
import { MeetingIntegrationApiError } from "./meeting-integration.service.ts";
import { meetingIntegrationQueryKeys } from "./meeting-integration.query-keys.ts";

const originalFetch = globalThis.fetch;

const eventMeeting = {
  event_id: "event-1",
  virtual: true,
  provider: "zoom",
  provider_label: "Zoom",
  auto_generate: true,
  connection_status: "connected",
  manual_link: null,
  status: "created",
  meeting_link: "https://zoom.example/event-1",
  link_source: "generated",
  passcode: null,
  dial_in: null,
  last_error: null,
  attempts: 1,
  needs_attention: false,
  generated_at: "2026-12-17T10:00:00Z",
} as const;

const sessionMeeting = {
  kind: "event_session",
  resource_id: "event-1",
  session_id: "session-1",
  title: "Opening session",
  virtual: true,
  provider: "google_meet",
  provider_label: "Google Meet",
  auto_generate: false,
  connection_status: "connected",
  manual_link: "https://meet.example/session-1",
  status: "manual",
  meeting_link: "https://meet.example/session-1",
  link_source: "manual",
  passcode: null,
  dial_in: null,
  last_error: null,
  attempts: 0,
  needs_attention: false,
  generated_at: null,
} as const;

const customerSession = {
  session_id: "session-1",
  title: "Opening session",
  link_ready: true,
  meeting_link: "https://meet.example/session-1",
  provider: "google_meet",
  provider_label: "Google Meet",
  passcode: null,
  dial_in: null,
  starts_at: "2026-12-17T10:00:00Z",
  ends_at: "2026-12-17T11:00:00Z",
  join_opens_at: "2026-12-17T09:45:00Z",
  can_join_now: false,
} as const;

afterEach(() => { globalThis.fetch = originalFetch; });

test("builds resource URLs with encoded identifiers", () => {
  assert.equal(buildEventMeetingUrl("event/1"), "/api/v1/meetings/events/event%2F1");
  assert.equal(buildEventSessionMeetingUrl("event/1", "session/1"), "/api/v1/meetings/events/event%2F1/sessions/session%2F1");
  assert.equal(buildTrainingSessionMeetingUrl("training/1", "session/1"), "/api/v1/meetings/trainings/training%2F1/sessions/session%2F1");
  assert.throws(() => buildEventMeetingUrl("  "), /Event id is required/);
});

test("preserves omitted, false, null and empty manual-link update values", () => {
  assert.deepEqual(normalizeMeetingResourceUpdate({ auto_generate: false, provider: null, manual_link: "" }), { auto_generate: false, provider: null, manual_link: "" });
  assert.deepEqual(normalizeMeetingResourceUpdate({ provider: "zoom" }), { provider: "zoom" });
  assert.throws(() => normalizeMeetingResourceUpdate({}), /at least one/i);
  assert.throws(() => normalizeMeetingResourceUpdate({ provider: "skype" as never }), /provider is invalid/i);
  assert.throws(() => normalizeMeetingResourceUpdate({ manual_link: "x".repeat(2001) }), /2000/);
});

test("normalizes failed generated meetings without requiring a link", () => {
  const normalized = normalizeEventMeeting({
    event_id: "event-1",
    virtual: true,
    auto_generate: true,
    connection_status: "reconnect_needed",
    status: "failed",
    link_source: "none",
    meeting_link: null,
    last_error: "Provider rejected the request.",
    attempts: 2,
    needs_attention: true,
  });
  assert.equal(normalized.status, "failed");
  assert.equal(normalized.connection_status, "reconnect_needed");
  assert.equal(normalized.meeting_link, null);
  assert.equal(normalized.last_error, "Provider rejected the request.");
});

test("normalizes independent Event and Training Session responses and customer readiness", () => {
  const session = normalizeSessionMeeting(sessionMeeting);
  assert.equal(session.kind, "event_session");
  assert.equal(session.manual_link, "https://meet.example/session-1");
  assert.equal(session.link_source, "manual");
  assert.deepEqual(normalizeSessionMeetingList({ items: [sessionMeeting] }).items, [session]);

  const eventCustomer = normalizeCustomerEventMeeting({
    event_id: "event-1",
    title: "Event",
    link_ready: true,
    meeting_link: "https://zoom.example/event-1",
    provider: "zoom",
    can_join_now: true,
    sessions: [customerSession],
  });
  assert.equal(eventCustomer.can_join_now, true);
  assert.equal(eventCustomer.sessions?.[0]?.link_ready, true);

  const trainingCustomer = normalizeCustomerTrainingMeetings({ training_id: "training-1", sessions: [customerSession] });
  assert.equal(trainingCustomer.sessions[0]?.can_join_now, false);
});

test("normalizes deployed Training lesson no-meeting and manual-link responses without accepting that kind for Event sessions", () => {
  const trainingId = "7d547b34-94c5-4e71-8556-abeb3e760d83";
  const noMeeting = {
    kind: "training_lesson",
    resource_id: trainingId,
    session_id: "d742c99a-b660-4c6b-ae85-0a3adec76967",
    title: "lesson 1 - exist",
    virtual: true,
    provider: "google_meet",
    provider_label: "Google Meet",
    auto_generate: true,
    connection_status: "connected",
    manual_link: null,
    status: "none",
    meeting_link: null,
    link_source: "none",
    passcode: null,
    dial_in: null,
    last_error: null,
    attempts: 0,
    needs_attention: false,
    generated_at: null,
  };
  const manualMeeting = {
    ...noMeeting,
    session_id: "8c1a5579-b6f5-42ce-ab03-404a2a5c0326",
    title: "lesson 2- indep",
    status: "manual",
    meeting_link: "https://meet.google.com/abc-defg-hij",
    link_source: "manual",
  };
  assert.deepEqual(normalizeTrainingSessionMeeting(noMeeting), noMeeting);
  assert.deepEqual(normalizeTrainingSessionMeeting(manualMeeting), manualMeeting);
  assert.deepEqual(normalizeTrainingSessionMeetingList({ items: [noMeeting, manualMeeting] }).items, [noMeeting, manualMeeting]);
  assert.throws(() => normalizeSessionMeeting(noMeeting), /kind is malformed/);
  assert.throws(() => normalizeTrainingSessionMeeting({ ...noMeeting, kind: "training_module" }), /kind is malformed/);
});

test("rejects malformed meeting and customer responses", () => {
  assert.throws(() => normalizeEventMeeting({ ...eventMeeting, provider: "skype" }), /provider/);
  assert.throws(() => normalizeEventMeeting({ ...eventMeeting, status: "pending" }), /status/);
  assert.throws(() => normalizeSessionMeetingList({ items: [null] }), /Session meeting response/);
  assert.throws(() => normalizeCustomerEventMeeting({ event_id: "event-1", link_ready: true, can_join_now: false, sessions: {} }), /sessions/);
  assert.throws(() => normalizeCustomerTrainingMeetings({ training_id: "training-1" }), /Training meeting response/);
  assert.throws(() => normalizeCustomerEventMeeting({ event_id: "event-1", link_ready: true, can_join_now: false, sessions: [{ link_ready: true, can_join_now: "no" }] }), /can_join_now/);
});

test("uses authenticated Event, Session, Training and customer endpoints", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const responseBodies: unknown[] = [
    eventMeeting,
    eventMeeting,
    eventMeeting,
    eventMeeting,
    { items: [sessionMeeting] },
    sessionMeeting,
    sessionMeeting,
    sessionMeeting,
    sessionMeeting,
    { items: [{ ...sessionMeeting, kind: "training_session", resource_id: "training-1" }] },
    { ...sessionMeeting, kind: "training_session", resource_id: "training-1" },
    { ...sessionMeeting, kind: "training_session", resource_id: "training-1" },
    { ...sessionMeeting, kind: "training_session", resource_id: "training-1" },
    { ...sessionMeeting, kind: "training_session", resource_id: "training-1" },
    { event_id: "event-1", link_ready: true, can_join_now: false, sessions: [customerSession] },
    { training_id: "training-1", sessions: [customerSession] },
  ];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return new Response(JSON.stringify(responseBodies[requests.length - 1]), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  await getEventMeeting("event-1");
  await updateEventMeeting("event-1", { auto_generate: false, manual_link: "" });
  await generateEventMeeting("event-1");
  await deleteGeneratedEventMeeting("event-1");
  await getEventSessionMeetings("event-1");
  await getEventSessionMeeting("event-1", "session-1");
  await updateEventSessionMeeting("event-1", "session-1", { provider: null });
  await generateEventSessionMeeting("event-1", "session-1");
  await deleteGeneratedEventSessionMeeting("event-1", "session-1");
  await getTrainingSessionMeetings("training-1");
  await getTrainingSessionMeeting("training-1", "session-1");
  await updateTrainingSessionMeeting("training-1", "session-1", { auto_generate: true });
  await generateTrainingSessionMeeting("training-1", "session-1");
  await deleteGeneratedTrainingSessionMeeting("training-1", "session-1");
  await getCustomerEventMeeting("event-1");
  await getCustomerTrainingMeetings("training-1");

  assert.deepEqual(requests.map((request) => [request.url, request.init?.method]), [
    ["/api/v1/meetings/events/event-1", "GET"],
    ["/api/v1/meetings/events/event-1", "PUT"],
    ["/api/v1/meetings/events/event-1/generate", "POST"],
    ["/api/v1/meetings/events/event-1/generated", "DELETE"],
    ["/api/v1/meetings/events/event-1/sessions", "GET"],
    ["/api/v1/meetings/events/event-1/sessions/session-1", "GET"],
    ["/api/v1/meetings/events/event-1/sessions/session-1", "PUT"],
    ["/api/v1/meetings/events/event-1/sessions/session-1/generate", "POST"],
    ["/api/v1/meetings/events/event-1/sessions/session-1/generated", "DELETE"],
    ["/api/v1/meetings/trainings/training-1/sessions", "GET"],
    ["/api/v1/meetings/trainings/training-1/sessions/session-1", "GET"],
    ["/api/v1/meetings/trainings/training-1/sessions/session-1", "PUT"],
    ["/api/v1/meetings/trainings/training-1/sessions/session-1/generate", "POST"],
    ["/api/v1/meetings/trainings/training-1/sessions/session-1/generated", "DELETE"],
    ["/api/v1/meetings/my/events/event-1", "GET"],
    ["/api/v1/meetings/my/trainings/training-1", "GET"],
  ]);
  assert.equal(requests[1]?.init?.credentials, "include");
  assert.equal(requests[1]?.init?.body, JSON.stringify({ auto_generate: false, manual_link: "" }));
  assert.equal(requests[6]?.init?.body, JSON.stringify({ provider: null }));
  assert.equal(requests[11]?.init?.body, JSON.stringify({ auto_generate: true }));
});

test("surfaces documented plain 409 and validation 422 errors", async () => {
  globalThis.fetch = (async () => new Response("Provider is not connected", { status: 409 })) as typeof fetch;
  await assert.rejects(
    () => generateEventMeeting("event-1"),
    (error: unknown) => error instanceof MeetingIntegrationApiError && error.status === 409 && error.message === "Provider is not connected",
  );

  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: [{ loc: ["body", "auto_generate"], msg: "Input should be a valid boolean", type: "bool_type" }] }), { status: 422 })) as typeof fetch;
  await assert.rejects(
    () => updateEventMeeting("event-1", { auto_generate: false }),
    (error: unknown) => error instanceof MeetingIntegrationApiError && error.status === 422 && error.message.includes("valid boolean"),
  );
});

test("exposes isolated query keys for future Event, Training and customer hooks", () => {
  assert.deepEqual(meetingIntegrationQueryKeys.event("event-1"), ["meeting-integrations", "events", "event-1"]);
  assert.deepEqual(meetingIntegrationQueryKeys.eventSession("event-1", "session-1"), ["meeting-integrations", "events", "event-1", "sessions", "session-1"]);
  assert.deepEqual(meetingIntegrationQueryKeys.trainingSessions("training-1"), ["meeting-integrations", "trainings", "training-1", "sessions"]);
  assert.deepEqual(meetingIntegrationQueryKeys.customerTraining("training-1"), ["meeting-integrations", "customer", "trainings", "training-1"]);
});
