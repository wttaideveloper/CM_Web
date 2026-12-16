import type { AddEventSessionPayload, UpdateEventSessionPayload } from "./events.service";

/** Editable values used by the dedicated Event Session dialog. */
export interface EventSessionEditorValues {
  session_date: string;
  title: string;
  description: string;
  speaker: string;
  speaker_user_id?: string | null;
  speaker_bio: string;
  start_time: string;
  end_time: string;
  location: string;
  meeting_link?: string | null;
}

/** Session fields that can be enabled by Event form configuration. */
export type EventSessionPayloadField = Exclude<keyof EventSessionEditorValues, "speaker_user_id">;

/** Builds the dedicated-session create body while preserving optional speaker identity semantics. */
export function buildEventSessionCreatePayload(
  values: EventSessionEditorValues,
  isFieldEnabled: (field: EventSessionPayloadField) => boolean,
): AddEventSessionPayload {
  const payload: Partial<AddEventSessionPayload> = {};
  const normalized: Record<EventSessionPayloadField, string | null> = {
    session_date: values.session_date,
    title: values.title.trim(),
    description: values.description.trim() || null,
    speaker: values.speaker.trim() || null,
    speaker_bio: values.speaker_bio.trim() || null,
    start_time: values.start_time || null,
    end_time: values.end_time || null,
    location: values.location.trim() || null,
    meeting_link: values.meeting_link?.trim() || null,
  };

  for (const field of Object.keys(normalized) as EventSessionPayloadField[]) {
    if (isFieldEnabled(field)) Object.assign(payload, { [field]: normalized[field] });
  }

  if (isFieldEnabled("speaker") && values.speaker_user_id !== undefined) {
    payload.speaker_user_id = values.speaker_user_id;
  }

  return payload as AddEventSessionPayload;
}

/** Builds a dedicated-session update body, omitting unchanged fields so account links survive unrelated edits. */
export function buildEventSessionUpdatePayload(
  values: EventSessionEditorValues,
  initialValues: EventSessionEditorValues,
  isFieldEnabled: (field: EventSessionPayloadField) => boolean,
): UpdateEventSessionPayload {
  const next = buildEventSessionCreatePayload(values, isFieldEnabled);
  const initial = buildEventSessionCreatePayload(initialValues, isFieldEnabled);
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => value !== initial[key as keyof typeof initial]),
  ) as UpdateEventSessionPayload;
}
