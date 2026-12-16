/** Shared resolution of Training custom values against the configured form definition. */

import type { TrainingFormConfig, TrainingFormField, TrainingFormSection } from "./training-form-config.service";
import { TRAINING_OTHER_OPTION_VALUE } from "./training-form-field-settings";

/** A custom value read from `custom_values`, including its stable aliases and display metadata. */
interface TrainingCustomValueEntry {
  value: unknown;
  label?: string;
  displayValue?: unknown;
  type?: string;
  fieldId?: string;
}

/** A configured custom field with a value ready to display. */
export interface ResolvedTrainingCustomField {
  id: string;
  label: string;
  value: unknown;
  type?: string;
}

/** Configured form section containing the custom fields that have stored values. */
export interface ResolvedTrainingCustomSection {
  id: string;
  title: string;
  fields: ResolvedTrainingCustomField[];
}

/** Backend custom value entry using the immutable form field UUID. */
export interface TrainingCustomValuePayloadEntry {
  field_id: string;
  value: unknown;
}

/** Resolved configured field/value pair before backend serialization. */
export interface TrainingConfiguredCustomValue {
  field: TrainingFormField;
  value: unknown;
}

const TRAINING_CORE_VALUE_KEYS = [
  "title", "description", "category", "subcategory", "tags", "learning_objectives", "requirements",
  "start_date", "end_date", "start_time", "end_time", "enrolment_start", "enrolment_end", "time_zone",
  "duration", "access_duration_days", "delivery_mode", "course_type", "location_id", "venue", "address",
  "meeting_link", "meeting_provider", "delivery_instructions", "instructor_id", "instructor_name",
  "instructor_bio", "level", "language", "target_audience", "price", "currency",
  "promo_price", "coupon_code", "capacity", "requires_approval", "access_expiry_type", "access_expiry_days",
  "primary_image", "gallery_images", "documents", "promotional_video", "notes_pdf_url", "instructor_notes",
  "prerequisites", "subtitle", "faqs", "instructor_photo", "instructor_credentials", "badges",
] as const;

const NORMALIZED_CORE_VALUE_KEYS = new Set(TRAINING_CORE_VALUE_KEYS.map(normalizeTrainingCustomKey));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Case-insensitive alias matching keeps backend UUIDs and snake_case keys interchangeable. */
function normalizeTrainingCustomKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function hasCustomValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function firstString(value: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const candidate = value[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return undefined;
}

function addEntryAlias(
  entries: Map<string, TrainingCustomValueEntry>,
  alias: string | undefined,
  entry: TrainingCustomValueEntry,
): void {
  if (!alias) return;
  const normalized = normalizeTrainingCustomKey(alias);
  if (normalized && !entries.has(normalized)) entries.set(normalized, entry);
}

function readCustomValueEntries(training: unknown): Map<string, TrainingCustomValueEntry> {
  const entries = new Map<string, TrainingCustomValueEntry>();
  if (!isRecord(training)) return entries;

  const rawCustomValues = training.custom_values ?? training.customValues;
  if (Array.isArray(rawCustomValues)) {
    rawCustomValues.forEach((item, index) => {
      if (!isRecord(item)) return;
      const fieldId = firstString(item, "field_id", "id");
      const key = firstString(item, "key", "field_key", "stable_key", "api_key", "apiKey") ?? fieldId ?? `field_${index}`;
      const hasStoredShape = Boolean(fieldId) || "value" in item || "display_value" in item || "option_label" in item;
      if (!hasStoredShape) {
        for (const [entryKey, value] of Object.entries(item)) {
          if (!hasCustomValue(value)) continue;
          addEntryAlias(entries, entryKey, { value });
        }
        return;
      }

      const displayValue = item.display_value ?? item.option_label;
      const value = item.value !== undefined ? item.value : displayValue;
      const entry: TrainingCustomValueEntry = {
        value,
        displayValue,
        label: firstString(item, "label"),
        type: firstString(item, "type"),
        fieldId,
      };
      addEntryAlias(entries, key, entry);
      addEntryAlias(entries, fieldId, entry);
      addEntryAlias(entries, firstString(item, "field_key"), entry);
      addEntryAlias(entries, firstString(item, "stable_key"), entry);
      addEntryAlias(entries, firstString(item, "api_key", "apiKey"), entry);
      addEntryAlias(entries, firstString(item, "label"), entry);
    });
  } else if (isRecord(rawCustomValues)) {
    for (const [key, value] of Object.entries(rawCustomValues)) {
      if (!hasCustomValue(value)) continue;
      addEntryAlias(entries, key, { value, label: key });
    }
  }

  return entries;
}

function resolveCustomValueEntry(
  entries: Map<string, TrainingCustomValueEntry>,
  field: TrainingFormField,
): TrainingCustomValueEntry | undefined {
  for (const alias of [field.id, field.key, field.apiKey, field.stable_key, field.label, normalizeTrainingCustomKey(field.label ?? "")]) {
    if (!alias) continue;
    const entry = entries.get(normalizeTrainingCustomKey(alias));
    if (entry) return entry;
  }
  return undefined;
}

function getTrainingCustomValueAliases(field: TrainingFormField): string[] {
  return [field.id, field.key, field.apiKey, field.stable_key, field.label]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0);
}

/**
 * Hydrates editor state from stored custom values using the configured field id and every key alias.
 * The backend validates `field_id` first, so the id must be present even when a stable key is available.
 */
export function hydrateConfiguredCustomValues(
  training: unknown,
  formConfig: TrainingFormConfig | null,
): Record<string, unknown> {
  if (!formConfig) return {};
  const entries = readCustomValueEntries(training);
  const hydrated: Record<string, unknown> = {};
  for (const section of (Array.isArray(formConfig.sections) ? formConfig.sections : [])) {
    for (const field of (Array.isArray(section.fields) ? section.fields : [])) {
      const entry = resolveCustomValueEntry(entries, field);
      if (!entry || !hasCustomValue(entry.value)) continue;
      for (const alias of [field.key, field.id, field.apiKey, field.stable_key, field.label, normalizeTrainingCustomKey(field.label ?? "")]) {
        if (alias && typeof alias === "string") hydrated[alias] = entry.value;
      }
    }
  }
  return hydrated;
}

/** Maps a configured option value to its human-readable label for read-only detail views. */
export function resolveTrainingCustomOptionLabel(
  value: unknown,
  configuredOptions?: readonly unknown[],
  fallbackOptions?: readonly unknown[],
): unknown {
  if (value === null || value === undefined || value === "") return value;

  const optionsList: Array<{ value: string; label: string }> = [];
  const addOption = (item: unknown) => {
    if (typeof item === "string") {
      optionsList.push({ value: item, label: item });
      return;
    }
    if (!isRecord(item)) return;
    const optionValue = firstString(item, "value") ?? firstString(item, "label");
    if (!optionValue) return;
    optionsList.push({ value: optionValue, label: firstString(item, "label") ?? optionValue });
  };

  for (const option of configuredOptions ?? []) addOption(option);
  for (const option of fallbackOptions ?? []) addOption(option);
  if (!optionsList.length) return value;

  const resolveSingle = (candidate: unknown): unknown => {
    if (typeof candidate !== "string" && typeof candidate !== "number") return candidate;
    const normalized = String(candidate).trim();
    const match = optionsList.find((option) =>
      option.value === normalized || option.value.toLowerCase() === normalized.toLowerCase());
    return match ? match.label : candidate;
  };

  if (Array.isArray(value)) return value.map(resolveSingle);
  if (typeof value === "string" && value.includes(",")) {
    return value.split(",").map((part) => resolveSingle(part.trim())).join(", ");
  }
  return resolveSingle(value);
}

/**
 * Joins stored custom values to their configured section/field definitions for read-only detail views.
 * Unmatched values remain visible under `fallbackSectionTitle` so legacy data is never silently dropped.
 */
export function resolveTrainingCustomValueSections(
  training: unknown,
  formConfig: TrainingFormConfig | null,
  fallbackSectionTitle: string,
): ResolvedTrainingCustomSection[] {
  if (!formConfig) return [];
  const entries = readCustomValueEntries(training);
  const sections: ResolvedTrainingCustomSection[] = [];
  const sectionsByTitle = new Map<string, ResolvedTrainingCustomSection>();
  const matchedEntries = new Set<TrainingCustomValueEntry>();

  const appendField = (title: string, field: ResolvedTrainingCustomField) => {
    let section = sectionsByTitle.get(title);
    if (!section) {
      section = { id: `training-custom-${sections.length}`, title, fields: [] };
      sectionsByTitle.set(title, section);
      sections.push(section);
    }
    section.fields.push(field);
  };

  for (const section of (Array.isArray(formConfig.sections) ? formConfig.sections : [])) {
    const sectionTitle = section.title?.trim() || fallbackSectionTitle;
    for (const field of (Array.isArray(section.fields) ? section.fields : [])) {
      if (NORMALIZED_CORE_VALUE_KEYS.has(normalizeTrainingCustomKey(field.key))) continue;
      const entry = resolveCustomValueEntry(entries, field);
      if (!entry || matchedEntries.has(entry)) continue;
      const displayValue = hasCustomValue(entry.displayValue) ? entry.displayValue : entry.value;
      if (!hasCustomValue(displayValue)) continue;
      matchedEntries.add(entry);
      appendField(sectionTitle, {
        id: field.id || entry.fieldId || field.key,
        label: field.label || entry.label || field.key,
        value: resolveTrainingCustomOptionLabel(displayValue, field.configuredOptions, field.options),
        ...(field.type ? { type: field.type } : {}),
      });
    }
  }

  for (const [key, entry] of entries.entries()) {
    if (matchedEntries.has(entry) || NORMALIZED_CORE_VALUE_KEYS.has(normalizeTrainingCustomKey(key))) continue;
    const displayValue = hasCustomValue(entry.displayValue) ? entry.displayValue : entry.value;
    if (!hasCustomValue(displayValue)) continue;
    appendField(fallbackSectionTitle, {
      id: entry.fieldId || key,
      label: entry.label || key,
      value: displayValue,
      ...(entry.type ? { type: entry.type } : {}),
    });
  }

  return sections;
}

/** Returns the backend-facing key for a configured field, preferring the immutable field id for custom values. */
export function resolveTrainingCustomValuePayloadKey(field: TrainingFormField): string {
  const coreAlias = getTrainingCustomValueAliases(field)
    .find((alias) => NORMALIZED_CORE_VALUE_KEYS.has(normalizeTrainingCustomKey(alias)));
  if (coreAlias) return coreAlias;
  return field.id || field.stable_key || field.key;
}

/**
 * Returns true when a configured field belongs in `custom_values` rather than a top-level payload field.
 * Core delivery/schedule/pricing keys always map to their dedicated Training columns, even when a
 * legacy form configuration still marks them as `source: "custom"`; otherwise the value is dropped
 * from the training entity entirely.
 */
export function isTrainingConfiguredCustomValueField(field: TrainingFormField): boolean {
  const identifiers = [field.key, field.apiKey ?? "", field.stable_key ?? ""];
  return !identifiers.some((value) => NORMALIZED_CORE_VALUE_KEYS.has(normalizeTrainingCustomKey(value)));
}

/**
 * Converts resolved configured values to the backend's array format. Each entry must carry the
 * exact form field UUID because validation is performed against the linked form version.
 */
export function buildTrainingCustomValuePayloadList(
  resolvedValues: readonly TrainingConfiguredCustomValue[],
): TrainingCustomValuePayloadEntry[] {
  return resolvedValues
    .filter(({ field, value }) => isTrainingConfiguredCustomValueField(field)
      && Boolean(field.id)
      && value !== undefined && value !== null && value !== "")
    .map(({ field, value }) => ({ field_id: field.id, value }));
}

/**
 * Drops core-field collisions and aliases every configured field to its backend-facing key.
 * Custom values are keyed by `field.id` so the API's by-id validator accepts them.
 */
export function sanitizeTrainingCustomValues(
  sections: readonly TrainingFormSection[],
  basePayload: Record<string, unknown>,
  rawCustomValues: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const topLevelKeys = new Set(Object.keys(basePayload));
  const canonicalByAlias = new Map<string, string>();
  const configuredKeys = new Set<string>();

  for (const section of sections) {
    for (const field of (Array.isArray(section.fields) ? section.fields : [])) {
      const canonicalKey = resolveTrainingCustomValuePayloadKey(field);
      for (const alias of [...getTrainingCustomValueAliases(field), canonicalKey]) {
        canonicalByAlias.set(normalizeTrainingCustomKey(alias), canonicalKey);
        configuredKeys.add(normalizeTrainingCustomKey(alias));
      }
    }
  }

  const selected = new Map<string, unknown>();
  for (const [key, value] of Object.entries(rawCustomValues)) {
    if (!key || value === undefined || value === null || value === "") continue;
    if (topLevelKeys.has(key)) continue;

    const canonicalKey = canonicalByAlias.get(normalizeTrainingCustomKey(key)) ?? key;
    const normalizedCanonicalKey = normalizeTrainingCustomKey(canonicalKey);
    if (NORMALIZED_CORE_VALUE_KEYS.has(normalizedCanonicalKey)) continue;
    const looksLikeCoreDerivative = [...NORMALIZED_CORE_VALUE_KEYS].some((coreKey) => normalizedCanonicalKey.startsWith(`${coreKey}_`));
    if (looksLikeCoreDerivative && !configuredKeys.has(normalizeTrainingCustomKey(key)) && !configuredKeys.has(normalizedCanonicalKey)) continue;
    if (configuredKeys.size && !configuredKeys.has(normalizeTrainingCustomKey(key)) && !configuredKeys.has(normalizedCanonicalKey)) continue;
    selected.set(canonicalKey, value);
  }

  return selected.size ? Object.fromEntries(selected) : undefined;
}

function getConfiguredOptionIdentifiers(field: TrainingFormField): Set<string> {
  const identifiers = new Set<string>();
  const addOption = (option: unknown) => {
    if (typeof option === "string" || typeof option === "number") identifiers.add(String(option).trim());
    if (!isRecord(option)) return;
    for (const key of ["value", "label"]) {
      const candidate = option[key];
      if (typeof candidate === "string" && candidate.trim()) identifiers.add(candidate.trim());
    }
  };
  for (const option of field.configuredOptions ?? []) addOption(option);
  for (const option of field.options ?? []) addOption(option);
  return identifiers;
}

/** Detects the local "Other" sentinel in scalar or array-valued custom selections. */
export function isTrainingCustomOtherSelection(value: unknown): boolean {
  if (value === TRAINING_OTHER_OPTION_VALUE) return true;
  return Array.isArray(value) && value.some((item) => item === TRAINING_OTHER_OPTION_VALUE);
}

/**
 * Returns the free text stored for an "Other" selection, or `null` when the value is a configured option.
 * An empty string means "Other" was chosen but its text has not been entered yet.
 */
export function getTrainingCustomOtherText(field: TrainingFormField, value: unknown): string | null {
  if (isTrainingCustomOtherSelection(value)) return "";
  const candidates = (Array.isArray(value) ? value : [value])
    .map((item) => (typeof item === "string" || typeof item === "number" ? String(item).trim() : ""))
    .filter(Boolean);
  if (!candidates.length) return null;
  const configured = getConfiguredOptionIdentifiers(field);
  const unconfigured = candidates.filter((candidate) => !configured.has(candidate));
  return unconfigured.length ? unconfigured.join(", ") : null;
}

/**
 * Preserves stored custom values when an edit PUT only changes some fields.
 * Array-shaped legacy values keep their original entries; updated values are matched by field id/key
 * and carry both `field_id` and `key` so either backend validation shape sees the canonical identifier.
 */
export function mergeTrainingCustomValuesForUpdate(
  training: unknown,
  updates: Record<string, unknown> | undefined,
): unknown | undefined {
  const initial = isRecord(training) ? training.custom_values ?? training.customValues : undefined;
  if (!updates || Object.keys(updates).length === 0) return initial;

  if (Array.isArray(initial)) {
    const merged = initial.map((entry) => (isRecord(entry) ? { ...entry } : entry));
    for (const [key, value] of Object.entries(updates)) {
      const normalizedKey = normalizeTrainingCustomKey(key);
      const existing = merged.find((entry) => isRecord(entry) && [entry.field_id, entry.id, entry.key, entry.field_key, entry.stable_key, entry.api_key, entry.apiKey]
        .some((alias) => typeof alias === "string" && normalizeTrainingCustomKey(alias) === normalizedKey));
      if (isRecord(existing)) {
        existing.field_id = key;
        existing.key = key;
        existing.value = value;
        delete existing.display_value;
        delete existing.option_label;
      } else {
        merged.push({ field_id: key, key, label: key, value });
      }
    }
    return merged;
  }

  if (isRecord(initial)) return { ...initial, ...updates };
  return updates;
}
