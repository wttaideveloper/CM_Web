import assert from "node:assert/strict";
import test from "node:test";

import {
  buildUpdateEventPayload,
  createEmptyEventForm,
  mapSessionForPayload,
  type EventSessionFormValue,
} from "./create-event-form";
import {
  buildEventSessionCreatePayload,
  buildEventSessionUpdatePayload,
  type EventSessionEditorValues,
} from "./event-session-payload";

const speakerUserId = "550e8400-e29b-41d4-a716-446655440020";

function session(overrides: Partial<EventSessionFormValue> = {}): EventSessionFormValue {
  return {
    session_date: "2026-09-02",
    title: "Opening session",
    description: "Agenda",
    speaker: "Provider One",
    speaker_bio: "Bio",
    start_time: "10:00",
    end_time: "11:00",
    location: "Room 1",
    meeting_link: null,
    ...overrides,
  };
}

function dedicatedSession(overrides: Partial<EventSessionEditorValues> = {}): EventSessionEditorValues {
  return {
    session_date: "2026-09-02",
    title: "Opening session",
    description: "Agenda",
    speaker: "Provider One",
    speaker_bio: "Bio",
    start_time: "10:00",
    end_time: "11:00",
    location: "Room 1",
    meeting_link: "",
    ...overrides,
  };
}

const allFields = () => true;

test("POST Event session mapping sends speaker_user_id from the global tenant-member userId", () => {
  const payload = mapSessionForPayload(session({ speaker_user_id: speakerUserId }), undefined, "in_person");

  assert.equal(payload.speaker, "Provider One");
  assert.equal(payload.speaker_user_id, speakerUserId);
});

test("PUT Event preserves a speaker assignment during unrelated Event edits", () => {
  const initial = createEmptyEventForm();
  initial.sessions = [session({ id: "session-1", speaker_user_id: speakerUserId })];
  const values = { ...initial, title: "Updated Event title" };

  const payload = buildUpdateEventPayload(values, initial, "", "");

  assert.equal(payload.title, "Updated Event title");
  assert.equal(payload.sessions, undefined);
});

test("PUT Event session mapping retains an unchanged account and sends null for explicit removal", () => {
  const initial = createEmptyEventForm();
  initial.sessions = [session({ id: "session-1", speaker_user_id: speakerUserId })];

  const unrelatedSessionEdit = buildUpdateEventPayload(
    { ...initial, sessions: [session({ id: "session-1", title: "Updated session", speaker_user_id: speakerUserId })] },
    initial,
    "",
    "",
  );
  assert.equal(unrelatedSessionEdit.sessions?.[0]?.speaker_user_id, speakerUserId);

  const removedAssignment = buildUpdateEventPayload(
    { ...initial, sessions: [session({ id: "session-1", speaker_user_id: null })] },
    initial,
    "",
    "",
  );
  assert.equal(removedAssignment.sessions?.[0]?.speaker_user_id, null);

  const renamedSpeaker = buildUpdateEventPayload(
    { ...initial, sessions: [session({ id: "session-1", speaker: "Different name", speaker_user_id: speakerUserId })] },
    initial,
    "",
    "",
  );
  assert.equal(renamedSpeaker.sessions?.[0]?.speaker_user_id, null);
});

test("POST dedicated Event Session includes the optional speaker account assignment", () => {
  const payload = buildEventSessionCreatePayload(dedicatedSession({ speaker_user_id: speakerUserId }), allFields);

  assert.equal(payload.speaker, "Provider One");
  assert.equal(payload.speaker_user_id, speakerUserId);
});

test("PUT dedicated Event Session omits unchanged assignment and sends null on removal", () => {
  const initial = dedicatedSession({ speaker_user_id: speakerUserId });
  const unrelatedEdit = buildEventSessionUpdatePayload(
    { ...initial, title: "Updated session" },
    initial,
    allFields,
  );
  assert.deepEqual(unrelatedEdit, { title: "Updated session" });

  const removedAssignment = buildEventSessionUpdatePayload(
    { ...initial, speaker_user_id: null },
    initial,
    allFields,
  );
  assert.equal(removedAssignment.speaker_user_id, null);
});

test("legacy name-only speakers remain name-only until an account is selected", () => {
  const eventPayload = mapSessionForPayload(session(), undefined, "in_person");
  const dedicatedPayload = buildEventSessionCreatePayload(dedicatedSession(), allFields);

  assert.equal("speaker_user_id" in eventPayload, false);
  assert.equal("speaker_user_id" in dedicatedPayload, false);
  assert.equal(eventPayload.speaker, "Provider One");
  assert.equal(dedicatedPayload.speaker, "Provider One");
});
