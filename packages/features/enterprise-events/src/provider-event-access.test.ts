import assert from "node:assert/strict";
import test from "node:test";

import {
  getEventSessionId,
  getProviderAssignedSessions,
  getProviderFocusedSessionId,
  isProviderEventReadOnlyRole,
} from "./provider-event-access.ts";

const providerUserId = "550e8400-e29b-41d4-a716-446655440020";

const sessions = [
  { id: "session-assigned", session_date: "2026-09-02", title: "Assigned", speaker: "Provider One", speaker_user_id: providerUserId, start_time: "10:00", end_time: "11:00", location: "Room 1", meeting_link: null },
  { id: "session-other", session_date: "2026-09-02", title: "Other", speaker: "Provider Two", speaker_user_id: "550e8400-e29b-41d4-a716-446655440021", start_time: "12:00", end_time: "13:00", location: "Room 2", meeting_link: null },
  { session_date: "2026-09-02", title: "Legacy name-only", speaker: "Provider One", start_time: "14:00", end_time: "15:00", location: "Room 3", meeting_link: null },
] as const;

test("Provider Event access recognizes only the existing internal_user role", () => {
  assert.equal(isProviderEventReadOnlyRole("internal_user"), true);
  assert.equal(isProviderEventReadOnlyRole("tenant_owner"), false);
  assert.equal(isProviderEventReadOnlyRole("tenant_admin"), false);
});

test("Provider sessions are filtered by global speaker_user_id, not display name", () => {
  const assigned = getProviderAssignedSessions(sessions, providerUserId);

  assert.deepEqual(assigned.map((session) => session.title), ["Assigned"]);
  assert.equal(getEventSessionId(assigned[0]), "session-assigned");
});

test("missing Provider identity and legacy name-only sessions expose no assigned sessions", () => {
  assert.deepEqual(getProviderAssignedSessions(sessions, null), []);
  assert.deepEqual(getProviderAssignedSessions(sessions, "Provider One"), []);
});

test("Calendar focus accepts only an assigned session and safely rejects invalid IDs", () => {
  const assigned = getProviderAssignedSessions(sessions, providerUserId);

  assert.equal(getProviderFocusedSessionId("session-assigned", assigned), "session-assigned");
  assert.equal(getProviderFocusedSessionId("session-other", assigned), null);
  assert.equal(getProviderFocusedSessionId("not-a-session", assigned), null);
  assert.equal(getProviderFocusedSessionId(null, assigned), null);
});
