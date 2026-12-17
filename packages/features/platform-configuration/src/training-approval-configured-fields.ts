import { normalizeTrainingApprovalRenderer } from "./training-approval-dossier";
import type { TrainingApprovalCustomField } from "./training-approval-dossier";

export type TrainingApprovalConfiguredSection = {
  id: string;
  title: string;
  description: string | null;
  position: number;
  fields: TrainingApprovalCustomField[];
};

type TrainingFormFieldRecord = Record<string, unknown>;
type TrainingFormSectionRecord = Record<string, unknown>;
type ValueEntry = { value: unknown; displayValue?: unknown };

const HIDDEN_FIELDS = new Set([
  "group_enrolment", "group_enrollment", "max_group_size", "release_rule", "scheduled_publication",
  "randomise", "randomize", "is_mandatory", "access_information", "course_type", "course_types",
  "badge", "badges", "milestone_badges", "prerequisite", "prerequisites",
]);

const SEEDED_SECTION_TITLES = [
  "Basic Information",
  "Schedule",
  "Location & Host",
  "Pricing & Tickets",
  "Capacity & Registration",
  "Images & Media",
  "Additional Configuration",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeKey(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^(core|custom)_/, "")
    .replace(/^_+|_+$/g, "");
}

function firstString(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function findSections(metadata: unknown): TrainingFormSectionRecord[] {
  if (!isRecord(metadata)) return [];
  const payload = [metadata.form_configuration, metadata.configuration, metadata.data]
    .find(isRecord) ?? metadata;
  const nestedVersion = isRecord(payload.version) ? payload.version : null;
  const publishedVersion = isRecord(payload.published_version) ? payload.published_version : null;
  const draftVersion = isRecord(payload.draft_version) ? payload.draft_version : null;
  const definition = isRecord(payload.definition) ? payload.definition : null;
  const rawSections = payload.sections
    ?? definition?.sections
    ?? nestedVersion?.sections
    ?? (isRecord(nestedVersion?.definition) ? nestedVersion.definition.sections : undefined)
    ?? publishedVersion?.sections
    ?? draftVersion?.sections;
  return Array.isArray(rawSections) ? rawSections.filter(isRecord) : [];
}

function readValueEntries(training: Record<string, unknown>): Map<string, ValueEntry> {
  const entries = new Map<string, ValueEntry>();
  const add = (alias: unknown, entry: ValueEntry) => {
    const key = normalizeKey(alias);
    if (key && !entries.has(key)) entries.set(key, entry);
  };
  const raw = training.custom_values ?? training.customValues;
  if (Array.isArray(raw)) {
    raw.forEach((item, index) => {
      if (!isRecord(item)) return;
      const fieldId = firstString(item, "field_id", "id");
      const displayValue = item.display_value ?? item.option_label;
      const rawValue = item.value !== undefined ? item.value : displayValue;
      const entry: ValueEntry = {
        value: isRecord(rawValue) && "value" in rawValue ? rawValue.value : rawValue,
        displayValue,
      };
      for (const alias of [
        fieldId,
        firstString(item, "key", "field_key", "stable_key", "api_key", "apiKey"),
        firstString(item, "label"),
        `field_${index}`,
      ]) add(alias, entry);
    });
  } else if (isRecord(raw)) {
    const nested = raw.custom_values ?? raw.customValues;
    if (Array.isArray(nested)) {
      const outerTraining = { ...training, custom_values: nested };
      return readValueEntries(outerTraining);
    }
    for (const [key, value] of Object.entries(isRecord(nested) ? nested : raw)) {
      if (value !== null && value !== undefined && value !== "") {
        add(key, { value: isRecord(value) && "value" in value ? value.value : value });
      }
    }
  }
  return entries;
}

function optionLabels(value: unknown, field: TrainingFormFieldRecord): unknown {
  const options = [field.configuredOptions, field.options]
    .filter(Array.isArray)
    .flatMap((items) => items as unknown[])
    .flatMap((option) => {
      if (typeof option === "string") return [{ value: option, label: option }];
      if (!isRecord(option)) return [];
      const optionValue = firstString(option, "value", "id", "key") ?? firstString(option, "label");
      return optionValue
        ? [{ value: optionValue, label: firstString(option, "label", "name") ?? optionValue }]
        : [];
    });
  if (!options.length) return value;
  const format = (item: unknown) => {
    if (typeof item !== "string" && typeof item !== "number") return item;
    const stringValue = String(item).trim();
    return options.find((option) =>
      option.value.toLowerCase() === stringValue.toLowerCase()
      || option.label.toLowerCase() === stringValue.toLowerCase(),
    )?.label ?? item;
  };
  return Array.isArray(value) ? value.map(format) : format(value);
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (typeof value === "string") return Boolean(value.trim());
  if (Array.isArray(value)) return value.some(hasValue);
  return true;
}

function recordValue(
  training: Record<string, unknown>,
  aliases: readonly string[],
): unknown {
  const sources = [
    training,
    isRecord(training.schedule) ? training.schedule : {},
    isRecord(training.instructor) ? training.instructor : {},
  ];
  for (const alias of aliases) {
    const normalized = normalizeKey(alias);
    if (!normalized) continue;
    for (const source of sources) {
      for (const [key, value] of Object.entries(source)) {
        if (normalizeKey(key) === normalized && hasValue(value)) return value;
      }
    }
  }
  return undefined;
}

function inferFieldType(field: TrainingFormFieldRecord, aliases: readonly string[]): string {
  const type = normalizeTrainingApprovalRenderer(
    field.renderer ?? field.type ?? field.value_type ?? field.valueType,
  );
  if (type !== "text") return type;
  const keys = new Set(aliases.map(normalizeKey));
  if ([...keys].some((key) => /(^|_)(start|end|enrolment|enrollment|scheduled|session|lesson)_?(date|time|at)$/.test(key))) return "date_time";
  if ([...keys].some((key) => ["primary_image", "gallery_images", "instructor_photo"].includes(key))) return "image";
  if ([...keys].some((key) => ["promotional_video", "promotional_video_url"].includes(key))) return "video";
  if ([...keys].some((key) => ["documents", "notes_pdf_url", "notes_documents"].includes(key))) return "document";
  if ([...keys].some((key) => ["meeting_link", "url", "website"].includes(key))) return "url";
  if ([...keys].some((key) => ["tags", "badges", "learning_objectives"].includes(key))) return "tags";
  return "text";
}

function configuredFields(
  training: Record<string, unknown>,
  section: TrainingFormSectionRecord,
  customValues: Map<string, ValueEntry>,
  sectionIndex: number,
): TrainingApprovalCustomField[] {
  const fields = Array.isArray(section.fields) ? section.fields.filter(isRecord) : [];
  return fields
    .map((field, fieldIndex) => ({ field, fieldIndex }))
    .filter(({ field }) => field.is_enabled !== false && field.enabled !== false)
    .sort((left, right) => {
      const leftOrder = Number(left.field.position ?? left.field.order ?? left.fieldIndex);
      const rightOrder = Number(right.field.position ?? right.field.order ?? right.fieldIndex);
      return leftOrder - rightOrder || left.fieldIndex - right.fieldIndex;
    })
    .flatMap(({ field, fieldIndex }) => {
      const aliases = [
        firstString(field, "core_key", "coreKey"),
        firstString(field, "key", "apiKey", "api_key"),
        firstString(field, "stable_key", "stableKey"),
        firstString(field, "label", "title"),
        firstString(field, "id"),
      ].filter((alias): alias is string => Boolean(alias));
      const normalizedAliases = [...new Set(aliases.map(normalizeKey).filter(Boolean))];
      if (normalizedAliases.includes("title") || normalizedAliases.some((key) => HIDDEN_FIELDS.has(key))) return [];

      const customEntry = normalizedAliases
        .map((key) => customValues.get(key))
        .find((entry): entry is ValueEntry => entry !== undefined);
      const source = field.source;
      const rawValue = source === "custom"
        ? customEntry?.value ?? recordValue(training, aliases)
        : recordValue(training, aliases) ?? customEntry?.value;
      if (!hasValue(rawValue)) return [];
      const value = customEntry?.displayValue && source === "custom"
        ? customEntry.displayValue
        : optionLabels(rawValue, field);
      if (!hasValue(value)) return [];

      return [{
        id: firstString(field, "id") ?? `${sectionIndex}-${fieldIndex}`,
        sectionTitle: firstString(section, "title", "label", "name") ?? `Section ${sectionIndex + 1}`,
        label: firstString(field, "label", "title", "name") ?? aliases[0] ?? `Field ${fieldIndex + 1}`,
        value,
        type: inferFieldType(field, aliases),
      }];
    });
}

/** Projects stored Training values into the exact enabled historical form order. */
export function resolveTrainingApprovalConfiguredSections(
  training: Record<string, unknown>,
  formMetadata: unknown,
): TrainingApprovalConfiguredSection[] {
  const customValues = readValueEntries(training);
  return findSections(formMetadata)
    .map((section, sectionIndex) => ({ section, sectionIndex }))
    .filter(({ section }) => section.is_enabled !== false && section.enabled !== false)
    .sort((left, right) => {
      const leftOrder = Number(left.section.position ?? left.section.order ?? left.sectionIndex);
      const rightOrder = Number(right.section.position ?? right.section.order ?? right.sectionIndex);
      return leftOrder - rightOrder || left.sectionIndex - right.sectionIndex;
    })
    .flatMap(({ section, sectionIndex }) => {
      const fields = configuredFields(training, section, customValues, sectionIndex);
      if (!fields.length) return [];
      const rawTitle = firstString(section, "title", "label", "name");
      const title = !rawTitle || rawTitle === "Section" || /^Section \d+$/.test(rawTitle)
        ? SEEDED_SECTION_TITLES[sectionIndex] ?? `Section ${sectionIndex + 1}`
        : rawTitle;
      return [{
        id: firstString(section, "id") ?? `section-${sectionIndex + 1}`,
        title,
        description: firstString(section, "description"),
        position: Number(section.position ?? section.order ?? sectionIndex),
        fields: fields.map((field) => ({ ...field, sectionTitle: title })),
      }];
    });
}
