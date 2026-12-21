import type { MeetingProvider } from "@ihp/enterprise-settings";

export type TrainingLessonMeetingMode = "automatic" | "existing" | "manual";
export type TrainingLessonProvider = MeetingProvider | "other" | null;

export type TrainingLessonMeetingPayload = {
  meeting_provider: TrainingLessonProvider;
  auto_generate: boolean;
  meeting_link?: string;
  join_meta?: string;
};

/** Builds the documented Live lesson meeting fields without dropping inherited or manual links. */
export function buildTrainingLessonMeetingPayload(input: {
  mode: TrainingLessonMeetingMode;
  provider: TrainingLessonProvider;
  manualLink?: string | null;
  joinInstructions?: string | null;
  inheritedLink?: string | null;
  inheritedJoinInstructions?: string | null;
}): TrainingLessonMeetingPayload {
  if (input.mode === "existing") {
    return {
      meeting_provider: null,
      auto_generate: false,
      ...(input.inheritedLink?.trim() ? { meeting_link: input.inheritedLink.trim() } : {}),
      ...(input.inheritedJoinInstructions?.trim() ? { join_meta: input.inheritedJoinInstructions.trim() } : {}),
    };
  }
  if (input.mode === "manual") {
    return {
      meeting_provider: input.provider,
      auto_generate: false,
      ...(input.manualLink?.trim() ? { meeting_link: input.manualLink.trim() } : {}),
      ...(input.joinInstructions?.trim() ? { join_meta: input.joinInstructions.trim() } : {}),
    };
  }
  return {
    meeting_provider: input.provider,
    auto_generate: true,
    ...(input.manualLink?.trim() && !/^(protected|redacted|hidden)$/i.test(input.manualLink.trim()) ? { meeting_link: input.manualLink.trim() } : {}),
  };
}

/** Indicates when changing an existing generated meeting provider requires clear user confirmation. */
export function requiresGeneratedMeetingReplacementConfirmation(input: {
  generated: boolean;
  currentProvider: TrainingLessonProvider;
  nextProvider: TrainingLessonProvider;
}): boolean {
  return input.generated && input.currentProvider !== input.nextProvider;
}

/** Provides safe guidance for the documented provider-configuration conflict response. */
export function trainingLessonMeetingConflictMessage(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("status" in error) || error.status !== 409) return null;
  return "The selected meeting provider is not connected. The existing lesson and meeting configuration were not changed. Connect the provider or choose another provider, then try again.";
}
