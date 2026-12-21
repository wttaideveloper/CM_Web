import { describe, expect, it } from "vitest";
import { buildTrainingLessonMeetingPayload, requiresGeneratedMeetingReplacementConfirmation, trainingLessonMeetingConflictMessage } from "./training-lesson-meeting-payload";

describe("Training Live lesson meeting payload", () => {
  it("sends the selected automatic provider and preserves a manual link if one is present", () => {
    expect(buildTrainingLessonMeetingPayload({ mode: "automatic", provider: "zoom", manualLink: "https://manual.example" })).toEqual({
      meeting_provider: "zoom", auto_generate: true, meeting_link: "https://manual.example",
    });
  });

  it("uses nullable provider for Enterprise default automatic settings", () => {
    expect(buildTrainingLessonMeetingPayload({ mode: "automatic", provider: null })).toEqual({ meeting_provider: null, auto_generate: true });
  });

  it("keeps the inherited Training meeting and uses the backend default-provider semantics", () => {
    expect(buildTrainingLessonMeetingPayload({ mode: "existing", provider: "zoom", inheritedLink: "https://training.example", inheritedJoinInstructions: "Dial in" })).toEqual({
      meeting_provider: null, auto_generate: false, meeting_link: "https://training.example", join_meta: "Dial in",
    });
  });

  it("saves manual link and provider fields with automatic generation disabled", () => {
    expect(buildTrainingLessonMeetingPayload({ mode: "manual", provider: "other", manualLink: "https://manual.example" })).toEqual({
      meeting_provider: "other", auto_generate: false, meeting_link: "https://manual.example",
    });
  });

  it("never submits protected placeholder text as a meeting URL", () => {
    expect(buildTrainingLessonMeetingPayload({ mode: "automatic", provider: null, manualLink: "protected" })).toEqual({ meeting_provider: null, auto_generate: true });
  });

  it("requires confirmation only when a generated meeting provider changes", () => {
    expect(requiresGeneratedMeetingReplacementConfirmation({ generated: true, currentProvider: "google_meet", nextProvider: "zoom" })).toBe(true);
    expect(requiresGeneratedMeetingReplacementConfirmation({ generated: true, currentProvider: "zoom", nextProvider: "zoom" })).toBe(false);
    expect(requiresGeneratedMeetingReplacementConfirmation({ generated: false, currentProvider: "google_meet", nextProvider: "zoom" })).toBe(false);
  });

  it("explains provider HTTP 409 conflicts and preserves existing settings", () => {
    expect(trainingLessonMeetingConflictMessage({ status: 409 })).toContain("existing lesson and meeting configuration were not changed");
    expect(trainingLessonMeetingConflictMessage({ status: 422 })).toBeNull();
  });
});
