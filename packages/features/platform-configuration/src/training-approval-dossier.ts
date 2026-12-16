/** Normalizes Training dossier custom values and curriculum for Super Admin review. */

/** A custom value joined to its configured section and field metadata. */
export interface TrainingApprovalCustomField {
  /** Stable identifier used as a React key. */
  readonly id: string;
  /** Configured section title, in the order declared by the historical form version. */
  readonly sectionTitle: string;
  /** Configured field label. */
  readonly label: string;
  /** Display-ready value, with configured option labels already applied. */
  readonly value: unknown;
  /** Normalized renderer category used by the read-only renderer. */
  readonly type: string;
}

/** A curriculum lesson with its authoring assets. */
export interface TrainingApprovalLesson {
  readonly id: string;
  readonly title: string;
  readonly type: string | null;
  /** Stored lesson schedule, formatted by the read-only renderer. */
  readonly scheduledAt: string | null;
  readonly content: string | null;
  readonly videoUrl: string | null;
  readonly audioUrl: string | null;
  readonly documents: readonly string[];
}

/** A curriculum session (backend section) containing ordered lessons. */
export interface TrainingApprovalSession {
  readonly id: string;
  readonly title: string;
  readonly lessons: readonly TrainingApprovalLesson[];
}

interface CustomValueEntry {
  value: unknown;
  displayValue?: unknown;
  label?: string;
  type?: string;
  /** Original stored key, retained for display when no configured label matches. */
  rawKey?: string;
}

interface FormMetaField {
  id?: string;
  key?: string;
  stable_key?: string;
  apiKey?: string;
  label?: string;
  type?: string;
  value_type?: string;
  renderer?: string;
  options?: unknown[];
  configuredOptions?: unknown[];
}

interface FormMetaSection {
  title?: string;
  fields?: unknown[];
}

const CORE_TRAINING_VALUE_KEYS = new Set([
  "title", "description", "category", "subcategory", "tags", "learning_objectives", "requirements",
  "start_date", "end_date", "start_time", "end_time", "enrolment_start", "enrolment_end", "time_zone",
  "duration", "access_duration_days", "delivery_mode", "course_type", "location_id", "venue", "address",
  "meeting_link", "meeting_provider", "instructor_id", "instructor_name", "instructor_bio",
  "level", "language", "target_audience", "price", "currency", "promo_price", "coupon_code", "capacity",
  "primary_image", "gallery_images", "documents", "promotional_video", "notes_pdf_url",
]);

const RENDERER_ALIASES: Readonly<Record<string, string>> = {
  text: "text",
  short_text: "text",
  text_input: "text",
  string: "text",
  rich_text: "rich_text",
  richtext: "rich_text",
  wysiwyg: "rich_text",
  html: "rich_text",
  textarea: "text",
  long_text: "text",
  multiline_text: "text",
  select: "text",
  dropdown: "text",
  radio: "text",
  radio_group: "text",
  checkbox: "tags",
  checkbox_group: "tags",
  multiselect: "tags",
  multi_select: "tags",
  number: "text",
  numeric: "text",
  date: "date_time",
  date_time: "date_time",
  date_picker: "date_time",
  datetime: "date_time",
  datetime_local: "date_time",
  time: "date_time",
  url: "url",
  reference_url: "url",
  link: "url",
  media_upload: "image",
  additional_images: "image",
  image: "image",
  images: "image",
  gallery: "image",
  file_upload: "document",
  supporting_document: "document",
  documents: "document",
  attachment: "document",
  video: "video",
  videos: "video",
  tags: "tags",
  keywords: "tags",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeKey(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/[^a-z0-9]/g, "") : "";
}

function firstString(record: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** Maps all configured renderer spellings onto the read-only renderer categories. */
export function normalizeTrainingApprovalRenderer(value: unknown): string {
  const normalized = typeof value === "string" ? value.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  return RENDERER_ALIASES[normalized] ?? "text";
}

function readFormSections(formMetadata: Record<string, unknown> | null | undefined): FormMetaSection[] {
  if (!formMetadata) return [];
  const rawSections = formMetadata.sections
    ?? (isRecord(formMetadata.published_version) ? formMetadata.published_version.sections : undefined)
    ?? (isRecord(formMetadata.draft_version) ? formMetadata.draft_version.sections : undefined);
  if (!Array.isArray(rawSections)) return [];
  return rawSections.filter(isRecord).map((section) => ({
    title: firstString(section, "title", "label", "name"),
    fields: Array.isArray(section.fields) ? section.fields.filter(isRecord) : [],
  })) as FormMetaSection[];
}

function readValueEntries(rawCustomValues: unknown): Map<string, CustomValueEntry> {
  const entries = new Map<string, CustomValueEntry>();
  const addAlias = (alias: string | undefined, entry: CustomValueEntry) => {
    const key = normalizeKey(alias);
    if (key && !entries.has(key)) entries.set(key, entry);
  };

  const valuesSource = isRecord(rawCustomValues) && "custom_values" in rawCustomValues
    ? rawCustomValues.custom_values
    : isRecord(rawCustomValues) && "customValues" in rawCustomValues
      ? rawCustomValues.customValues
      : rawCustomValues;

  if (Array.isArray(valuesSource)) {
    for (const item of valuesSource) {
      if (!isRecord(item)) continue;
      const fieldId = firstString(item, "field_id", "id");
      const key = firstString(item, "key", "field_key", "stable_key", "api_key", "apiKey") ?? fieldId;
      const hasStoredShape = Boolean(fieldId) || "value" in item || "display_value" in item || "option_label" in item;
      if (!hasStoredShape) {
        for (const [entryKey, value] of Object.entries(item)) {
          if (!hasValue(value)) continue;
          addAlias(entryKey, { value, rawKey: entryKey });
        }
        continue;
      }
      const displayValue = item.display_value ?? item.option_label;
      const rawValue = item.value !== undefined ? item.value : displayValue;
      const value = isRecord(rawValue) && "value" in rawValue ? rawValue.value : rawValue;
      const entry: CustomValueEntry = {
        value,
        displayValue,
        label: firstString(item, "label"),
        type: firstString(item, "type"),
        rawKey: key,
      };
      addAlias(key, entry);
      addAlias(fieldId, entry);
      addAlias(firstString(item, "field_key"), entry);
      addAlias(firstString(item, "stable_key"), entry);
      addAlias(firstString(item, "api_key", "apiKey"), entry);
      addAlias(firstString(item, "label"), entry);
    }
  } else if (isRecord(valuesSource)) {
    for (const [key, value] of Object.entries(valuesSource)) {
      if (!hasValue(value)) continue;
      addAlias(key, { value, label: key, rawKey: key });
    }
  }

  return entries;
}

function optionLabels(meta: FormMetaField | undefined): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [];
  const add = (item: unknown) => {
    if (typeof item === "string") {
      options.push({ value: item, label: item });
      return;
    }
    if (!isRecord(item)) return;
    const value = firstString(item, "value", "id", "key") ?? firstString(item, "label");
    if (!value) return;
    options.push({ value, label: firstString(item, "label", "name") ?? value });
  };
  for (const item of meta?.configuredOptions ?? []) add(item);
  for (const item of meta?.options ?? []) add(item);
  return options;
}

function displayValue(value: unknown, meta: FormMetaField | undefined): unknown {
  const options = optionLabels(meta);
  if (!options.length) return value;
  const resolveSingle = (item: unknown) => {
    if (typeof item !== "string" && typeof item !== "number") return item;
    const candidate = String(item).trim();
    return options.find((option) => option.value === candidate || option.value.toLocaleLowerCase() === candidate.toLocaleLowerCase())?.label ?? item;
  };
  if (Array.isArray(value)) return value.map(resolveSingle);
  return resolveSingle(value);
}

/**
 * Joins stored custom values to the historical form definition, preserving the configured
 * section and field order. Unmatched values stay visible in an "Additional Attributes" group.
 */
export function resolveTrainingApprovalCustomFields(
  rawCustomValues: unknown,
  formMetadata: Record<string, unknown> | null | undefined,
): TrainingApprovalCustomField[] {
  const entries = readValueEntries(rawCustomValues);
  const sections = readFormSections(formMetadata);
  const results: TrainingApprovalCustomField[] = [];
  const matched = new Set<CustomValueEntry>();

  for (const section of sections) {
    for (const field of (section.fields ?? []) as FormMetaField[]) {
      const aliases = [field.id, field.key, field.stable_key, field.apiKey, field.label]
        .map(normalizeKey)
        .filter(Boolean);
      if (aliases.some((alias) => CORE_TRAINING_VALUE_KEYS.has(alias))) continue;
      const entry = aliases.map((alias) => entries.get(alias)).find((candidate) => candidate !== undefined);
      if (!entry || matched.has(entry)) continue;
      const value = hasValue(entry.displayValue) ? entry.displayValue : entry.value;
      if (!hasValue(value)) continue;
      matched.add(entry);
      results.push({
        id: normalizeKey(field.id ?? field.key ?? field.label) || `field-${results.length}`,
        sectionTitle: section.title?.trim() || "Additional Configuration",
        label: field.label ?? entry.label ?? field.key ?? field.id ?? "Custom field",
        value: optionLabels(field).length ? displayValue(value, field) : displayValue(value, undefined),
        type: normalizeTrainingApprovalRenderer(entry.type ?? field.renderer ?? field.type ?? field.value_type),
      });
    }
  }

  const allKnownFields = sections.flatMap((section) => (section.fields ?? []) as FormMetaField[]);

  for (const [alias, entry] of entries.entries()) {
    if (matched.has(entry) || CORE_TRAINING_VALUE_KEYS.has(alias)) continue;
    const value = hasValue(entry.displayValue) ? entry.displayValue : entry.value;
    if (!hasValue(value)) continue;
    matched.add(entry);
    let label = entry.label ?? entry.rawKey ?? alias;
    let type = entry.type;
    const matchedKnownField = allKnownFields.find((f) => [f.id, f.key, f.stable_key, f.apiKey, f.label].map(normalizeKey).filter(Boolean).includes(alias));
    if (matchedKnownField) {
      if (matchedKnownField.label) label = matchedKnownField.label;
      if (!type) type = matchedKnownField.renderer ?? matchedKnownField.type ?? matchedKnownField.value_type;
    }
    results.push({
      id: alias,
      sectionTitle: "Additional Configuration",
      label,
      value: displayValue(value, undefined),
      type: normalizeTrainingApprovalRenderer(type),
    });
  }

  return results;
}

function textOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Reads reviewer feedback from every moderation-history note alias shipped by the API. */
export function trainingModerationNote(record: Record<string, unknown> | null | undefined): string | null {
  if (!record) return null;
  for (const key of ["reason", "last_admin_notes", "admin_notes", "admin_note", "notes", "feedback"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function documentUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [item.trim()];
    if (isRecord(item)) {
      const url = textOf(item.url) ?? textOf(item.href);
      return url ? [url] : [];
    }
    return [];
  });
}

function cleanLessonTitle(title: string | null | undefined): string {
  if (!title) return "";
  const cleaned = title.replace(/(?:Heading\s*\d+|Cell\s*\d+)+$/gi, "").trim();
  return cleaned || title.trim();
}

/** Normalizes backend curriculum sections into sessions with ordered, displayable lessons. */
export function normalizeTrainingApprovalCurriculum(sections: unknown): TrainingApprovalSession[] {
  if (!Array.isArray(sections)) return [];
  return sections.filter(isRecord).map((section, sectionIndex) => {
    const rawLessons = Array.isArray(section.lessons) ? section.lessons : [];
    const lessons: TrainingApprovalLesson[] = rawLessons.filter(isRecord).map((lesson, lessonIndex) => ({
      id: textOf(lesson.id) ?? `lesson-${sectionIndex}-${lessonIndex}`,
      title: cleanLessonTitle(textOf(lesson.title) ?? textOf(lesson.name)) || `Lesson ${lessonIndex + 1}`,
      type: textOf(lesson.type) ?? null,
      scheduledAt: textOf(lesson.scheduled_at)
        ?? textOf(lesson.scheduledAt)
        ?? textOf(lesson.schedule)
        ?? textOf(lesson.start_date)
        ?? textOf(lesson.date)
        ?? null,
      content: textOf(lesson.content) ?? textOf(lesson.description) ?? null,
      videoUrl: textOf(lesson.content_url) ?? textOf(lesson.video_url) ?? null,
      audioUrl: textOf(lesson.audio_url) ?? null,
      documents: documentUrls(lesson.documents),
    }));
    return {
      id: textOf(section.id) ?? `session-${sectionIndex}`,
      title: textOf(section.title) ?? textOf(section.name) ?? `Session ${sectionIndex + 1}`,
      lessons,
    };
  });
}
