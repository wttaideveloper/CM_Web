import type {
  EventApprovalReview,
  HistoricalEventFormConfigurationVersion,
  HistoricalEventFormField,
} from "./event-approval-review.types";

export type ApprovalConfiguredField = HistoricalEventFormField & { value: unknown };

export type ApprovalConfiguredSection = {
  id: string;
  label: string;
  description: string | null;
  position: number;
  fields: ApprovalConfiguredField[];
};

/** Resolves enabled form sections and fields in the saved form's display order. */
export function getApprovalConfiguredSections(
  version: HistoricalEventFormConfigurationVersion,
  event: EventApprovalReview,
): ApprovalConfiguredSection[] {
  return version.sections
    .map((section, sectionIndex) => ({ section, sectionIndex }))
    .filter(({ section }) => section.is_enabled)
    .sort((left, right) => left.section.position - right.section.position || left.sectionIndex - right.sectionIndex)
    .map(({ section, sectionIndex }) => ({
      id: section.id ?? section.stable_key ?? `section-${sectionIndex + 1}`,
      label: section.label?.trim() || section.title?.trim() || section.name?.trim() || section.stable_key?.trim() || "",
      description: section.description ?? null,
      position: section.position,
      fields: section.fields
        .map((field, fieldIndex) => ({ field, fieldIndex }))
        .filter(({ field }) => field.is_enabled)
        .sort((left, right) => left.field.position - right.field.position || left.fieldIndex - right.fieldIndex)
        .map(({ field }) => ({ ...field, value: resolveFieldValue(event, field) })),
    }));
}

function resolveFieldValue(event: EventApprovalReview, field: HistoricalEventFormField): unknown {
  const fieldKeys = [field.id, field.stable_key, field.core_key].filter(
    (key): key is string => Boolean(key),
  );
  const customValue = event.custom_values?.find((item) => fieldKeys.includes(item.field_id));
  if (field.source === "custom") return customValue?.value;

  const aliases: Record<string, string> = {
    event_name: "title",
    organizer_name: "organiser_name",
    organizer_contact: "organiser_contact",
    start_datetime: "start_date",
    end_datetime: "end_date",
    timezone: "time_zone",
    venue_name: "venue",
    location: "venue",
  };
  for (const key of [field.core_key, field.stable_key, field.id]) {
    if (!key) continue;
    const snakeCaseKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    const eventKey = aliases[snakeCaseKey] ?? snakeCaseKey;
    if (Object.prototype.hasOwnProperty.call(event, eventKey)) return event[eventKey];
  }
  return customValue?.value;
}
