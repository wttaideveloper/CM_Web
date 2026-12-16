/** Shared configured-order value projection for Training details and Review & Submit. */

import type { TrainingFormConfig, TrainingFormField, TrainingFormSection } from "./training-form-config.service";
import { getTrainingDeliveryCompositeValueKeys, isTrainingAccessInformationField } from "./training-delivery-fields";
import { TRAINING_OTHER_OPTION_VALUE } from "./training-form-field-settings";
import { getTrainingCustomOtherText, resolveTrainingCustomOptionLabel } from "./training-custom-values";

/** Value renderers supported by the read-only configured-field views. */
export type TrainingDisplayValueKind =
  | "text"
  | "date_time"
  | "rich_text"
  | "image"
  | "video"
  | "document"
  | "url"
  | "tags"
  | "boolean"
  | "faq";

/** A configured field paired with a stored or in-progress value. */
export interface TrainingConfiguredDisplayField {
  id: string;
  label: string;
  value: unknown;
  kind: TrainingDisplayValueKind;
  aliases: string[];
}

/** A configured section containing only fields with displayable values. */
export interface TrainingConfiguredDisplaySection {
  id: string;
  title: string;
  fields: TrainingConfiguredDisplayField[];
}

/** Resolves a configured field value from a record, editor state, or custom values. */
export type TrainingConfiguredValueResolver = (field: TrainingFormField, aliases: readonly string[]) => unknown;

/** Normalizes configured identifiers so UUIDs, snake_case, and camelCase aliases compare equally. */
export function normalizeTrainingConfiguredKey(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^(core|custom)_/, "")
    .replace(/^_+|_+$/g, "");
}

/** Lists every configured identifier that can carry a value for a field. */
export function getTrainingConfiguredFieldAliases(field: TrainingFormField): string[] {
  return [...new Set([
    field.key,
    field.apiKey ?? "",
    field.stable_key ?? "",
    field.id,
    field.label,
    ...getTrainingDeliveryCompositeValueKeys(field),
  ]
    .map((alias) => normalizeTrainingConfiguredKey(alias))
    .filter(Boolean))];
}

/** Value sources consulted in priority order when projecting a configured field. */
export interface TrainingConfiguredValueSources {
  /** In-progress editor values (Review & Submit). */
  formValues?: Record<string, unknown> | null;
  /** Stored Training record (details view). */
  record?: Record<string, unknown> | null;
  /** In-progress custom field values keyed by any configured alias. */
  customValues?: Record<string, unknown> | null;
  /** Stored custom values hydrated onto their configured aliases. */
  hydratedCustomValues?: Record<string, unknown> | null;
}

function toNormalizedSource(source: Record<string, unknown> | null | undefined): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  if (!source) return entries;
  for (const [key, value] of Object.entries(source)) {
    const normalized = normalizeTrainingConfiguredKey(key);
    if (normalized && !entries.has(normalized)) entries.set(normalized, value);
  }
  return entries;
}

function readConfiguredSource(
  sources: readonly Map<string, unknown>[],
  keys: readonly string[],
): unknown {
  for (const key of keys) {
    for (const source of sources) {
      const candidate = source.get(key);
      if (hasDisplayValue(candidate)) return candidate;
    }
  }
  return undefined;
}

/**
 * Resolves one configured field from record, editor, and custom-value sources.
 * Composite delivery fields return all populated sub-values; custom options resolve to labels.
 */
export function resolveTrainingConfiguredFieldValue(
  field: TrainingFormField,
  aliases: readonly string[],
  sources: TrainingConfiguredValueSources,
): unknown {
  const normalizedHydrated = toNormalizedSource(sources.hydratedCustomValues);
  const normalizedCustom = toNormalizedSource(sources.customValues);
  const normalizedForm = toNormalizedSource(sources.formValues);
  const normalizedRecord = toNormalizedSource(sources.record);
  const orderedSources = field.source === "custom"
    ? [normalizedHydrated, normalizedCustom, normalizedForm, normalizedRecord]
    : [normalizedForm, normalizedRecord, normalizedHydrated, normalizedCustom];
  const identifiers = [...new Set([
    field.id,
    field.key,
    field.apiKey ?? "",
    field.stable_key ?? "",
    field.label,
    ...aliases,
  ].map(normalizeTrainingConfiguredKey).filter(Boolean))];

  const compositeKeys = getTrainingDeliveryCompositeValueKeys(field).map(normalizeTrainingConfiguredKey);
  if (compositeKeys.length) {
    const composite: Record<string, unknown> = {};
    for (const key of compositeKeys) {
      const value = readConfiguredSource(orderedSources, [key]);
      if (hasDisplayValue(value)) composite[key] = value;
    }
    if (Object.keys(composite).length) return composite;
  }

  const raw = readConfiguredSource(orderedSources, identifiers);
  if (raw === undefined) return undefined;
  const otherText = getTrainingCustomOtherText(field, raw);
  if (otherText !== null) return otherText;
  return resolveTrainingCustomOptionLabel(raw, field.configuredOptions, field.options);
}

/** Stable-sorts sections by configured order, keeping source order for ties. */
export function sortTrainingFormSections<T extends { order: number }>(sections: readonly T[]): T[] {
  return sections
    .map((section, index) => ({ section, index }))
    .sort((left, right) => left.section.order - right.section.order || left.index - right.index)
    .map(({ section }) => section);
}

/** Stable-sorts fields by configured order, keeping source order for ties. */
export function sortTrainingFormFields(fields: readonly TrainingFormField[]): TrainingFormField[] {
  return sortTrainingFormSections(fields);
}

function hasDisplayValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (typeof value === "string") return value.trim().length > 0 && value.trim() !== TRAINING_OTHER_OPTION_VALUE;
  if (Array.isArray(value)) {
    return value.some((item) => hasDisplayValue(item));
  }
  if (typeof value === "object") return Object.keys(value as Record<string, unknown>).length > 0;
  return true;
}

const TRAINING_DATE_TIME_ALIASES = new Set([
  "start_date", "end_date", "start_time", "end_time",
  "start_datetime", "end_datetime", "start_date_time", "end_date_time",
  "starts_at", "ends_at", "starts_on", "ends_on",
  "enrolment_start", "enrolment_end", "enrollment_start", "enrollment_end",
  "scheduled_at", "schedule", "session_date", "lesson_date", "date", "time",
]);

function getDisplayKind(field: TrainingFormField, aliases: readonly string[], value: unknown): TrainingDisplayValueKind {
  const normalizedAliases = new Set([...aliases, field.label].map((alias) => normalizeTrainingConfiguredKey(alias)));
  const normalizedType = field.type.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["date", "datetime", "date_time", "time"].includes(normalizedType)) return "date_time";
  if ([...normalizedAliases].some((alias) => TRAINING_DATE_TIME_ALIASES.has(alias))) return "date_time";
  if (field.type === "rich_text") return "rich_text";
  if (field.type === "checkbox") return "boolean";
  if (normalizedAliases.has("faqs") || normalizedAliases.has("faq")) return "faq";
  if (normalizedAliases.has("primary_image") || normalizedAliases.has("gallery_images") || normalizedAliases.has("instructor_photo") || field.type === "media_upload") return "image";
  if (normalizedAliases.has("promotional_video") || field.type === "video") return "video";
  if (normalizedAliases.has("documents") || normalizedAliases.has("instructor_notes") || normalizedAliases.has("notes_pdf_url") || normalizedAliases.has("notes_documents") || field.type === "file_upload") return "document";
  if (field.type === "url" || normalizedAliases.has("meeting_link")) return "url";
  if (field.type === "tags" || field.type === "multiselect" || Array.isArray(value) || normalizedAliases.has("tags") || normalizedAliases.has("badges") || normalizedAliases.has("learning_objectives")) return "tags";
  return "text";
}

/**
 * Projects values into the exact section/field order of a form configuration.
 * Fields with no value are omitted so details and review never show empty rows.
 */
export function buildTrainingConfiguredDisplaySections(
  formConfig: TrainingFormConfig | null,
  resolveValue: TrainingConfiguredValueResolver,
): TrainingConfiguredDisplaySection[] {
  if (!formConfig) return [];
  const sections: TrainingConfiguredDisplaySection[] = [];

  for (const section of sortTrainingFormSections(formConfig.sections ?? [])) {
    if (section.enabled === false) continue;
    const fields: TrainingConfiguredDisplayField[] = [];
    for (const field of sortTrainingFormFields(section.fields ?? [])) {
      if (field.enabled === false || isTrainingAccessInformationField(field)) continue;
      const aliases = getTrainingConfiguredFieldAliases(field);
      const value = resolveValue(field, aliases);
      if (!hasDisplayValue(value)) continue;
      fields.push({
        id: field.id || `${section.id}-${aliases[0] ?? field.label}`,
        label: field.label,
        value,
        kind: getDisplayKind(field, aliases, value),
        aliases,
      });
    }
    if (fields.length) {
      sections.push({ id: section.id, title: section.title, fields });
    }
  }

  return sections;
}
