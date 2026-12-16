/** Super Admin Training Form Configuration — global or enterprise-assigned, reorderable sections/fields, mapped to TrainingCreate. */

import { authenticatedFetch } from "@ihp/auth";

const fetch = authenticatedFetch;

export type TrainingFormFieldType = "text" | "rich_text" | "textarea" | "select" | "radio" | "multiselect" | "number" | "date" | "datetime" | "time" | "url" | "media_upload" | "file_upload" | "video" | "checkbox" | "tags";
export interface TrainingFormOption { value: string; label: string; position: number; }

const NUMERIC_TRAINING_FIELD_TYPES = new Set(["number", "numeric", "integer", "decimal", "float", "number_input", "numeric_input"]);

function trainingFormFieldType(field: Record<string, unknown>): TrainingFormFieldType {
  const configuredTypes = [field.renderer, field.type, field.value_type]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  if (configuredTypes.some((type) => NUMERIC_TRAINING_FIELD_TYPES.has(type))) return "number";

  const configuredType = typeof field.renderer === "string"
    ? field.renderer
    : typeof field.type === "string"
      ? field.type
      : typeof field.value_type === "string"
        ? field.value_type
        : "";
  const normalizedType = configuredType.trim().toLowerCase().replace(/[\s-]+/g, "_");

  // 1. Explicit normalized types (including renderer aliases from builder / DB)
  if (["multi_select", "multiselect", "checkbox_group"].includes(normalizedType)) return "multiselect";
  if (["rich_text_editor", "rich_text", "richtext", "html", "formatted_text"].includes(normalizedType)) return "rich_text";
  if (["radio_group", "radio", "radio_button"].includes(normalizedType)) return "radio";
  if (["dropdown", "select", "select_input"].includes(normalizedType)) return "select";
  if (["reference_url", "url_input", "url"].includes(normalizedType)) return "url";
  if (["additional_images", "image_uploader", "media_upload", "images", "image", "photos", "photo"].includes(normalizedType)) return "media_upload";
  if (["supporting_document", "document_uploader", "file_upload", "document", "documents", "files", "file", "docs", "doc"].includes(normalizedType)) return "file_upload";
  if (["video_input", "video", "videos", "video_uploader"].includes(normalizedType)) return "video";
  if (["tags", "tag_input", "tag"].includes(normalizedType)) return "tags";
  if (["datetime", "datetime_local", "datetime_picker", "datetime_input"].includes(normalizedType)) return "datetime";
  if (["date", "date_picker", "date_input"].includes(normalizedType)) return "date";
  if (["time", "time_picker", "time_input"].includes(normalizedType)) return "time";
  if (["boolean", "bool", "checkbox"].includes(normalizedType)) return "checkbox";
  if (["long_text", "textarea"].includes(normalizedType)) return "textarea";
  if (NUMERIC_TRAINING_FIELD_TYPES.has(normalizedType)) return "number";

  // 2. Infer from key, label, title, or name when renderer is generic (e.g. "text", "text_input", "short_text", or empty)
  const keyAndLabel = [field.key, field.label, field.apiKey, field.stable_key, field.title, field.name]
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().toLowerCase().replace(/[\s-]+/g, "_"));

  if (keyAndLabel.some((v) => /rich(_text)?/i.test(v))) return "rich_text";
  if (keyAndLabel.some((v) => /radio/i.test(v))) return "radio";
  if (keyAndLabel.some((v) => /(^|_)date(_|$)/i.test(v))) return "date";
  if (keyAndLabel.some((v) => /(^|_)time(_|$)/i.test(v))) return "time";
  if (keyAndLabel.some((v) => /ima(ge|he)s?|photos?|additional_images/i.test(v))) return "media_upload";
  if (keyAndLabel.some((v) => /doc(ument)?s?|supporting_documents?|files?/i.test(v))) return "file_upload";
  if (keyAndLabel.some((v) => /videos?/i.test(v))) return "video";
  if (keyAndLabel.some((v) => /tags?/i.test(v))) return "tags";
  if (keyAndLabel.some((v) => /drop(down)?/i.test(v))) return "select";
  if (keyAndLabel.some((v) => /long(_text)?|textarea/i.test(v))) return "textarea";
  if (keyAndLabel.some((v) => /num(ber|eric)?/i.test(v))) return "number";

  if (["short_text", "text_input", "text"].includes(normalizedType)) return "text";

  return "text";
}

function mapConfiguredTrainingOptions(options: unknown): TrainingFormOption[] | undefined {
  if (!Array.isArray(options)) return undefined;
  return options.flatMap((item, index) => {
    if (typeof item === "string") return [{ value: item, label: item, position: index + 1 }];
    if (item === null || typeof item !== "object") return [];
    const option = item as Record<string, unknown>;
    const value = typeof option.value === "string" ? option.value : typeof option.label === "string" ? option.label : "";
    if (!value) return [];
    return [{
      value,
      label: typeof option.label === "string" && option.label ? option.label : value,
      position: typeof option.position === "number" ? option.position : index + 1,
    }];
  });
}

/** Declarative field visibility rule returned by the resolved Training form configuration. */
export interface TrainingFormVisibilityCondition {
  field_key: string;
  operator: "equals" | "not_equals" | "has_value" | "is_empty";
  value?: string;
}

/** Upload restrictions returned for a configured Training media field. */
export interface TrainingFormUploadSettings {
  allowed_mime_types?: string[];
  max_file_size_mb?: number | null;
}

/** Training field settings returned in composite_config.frontend_settings. */
export interface TrainingFormFrontendSettings {
  visibility?: TrainingFormVisibilityCondition | null;
  upload?: TrainingFormUploadSettings | null;
  inputMode?: "text" | "tags";
  contentVisibility?: "published" | "admin_only";
  enabledFields?: string[];
  requiredFields?: string[];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isVisibilityOperator(value: unknown): value is TrainingFormVisibilityCondition["operator"] {
  return value === "equals" || value === "not_equals" || value === "has_value" || value === "is_empty";
}

function labelToKey(label: string): string | null {
  const normalized = label.trim().toLowerCase();
  const map: Record<string, string> = {
    "title": "title", "description": "description", "category": "category", "subcategory": "subcategory", "tags": "tags", "learning objectives": "learning_objectives", "requirements": "requirements",
    "start date": "start_date", "end date": "end_date", "start time": "start_time", "end time": "end_time", "enrolment start": "enrolment_start", "enrolment end": "enrolment_end", "time zone": "time_zone", "duration": "duration", "access duration (days)": "access_duration_days",
    "delivery mode": "delivery_mode", "course type": "course_type", "location": "location_id", "venue": "venue", "address": "address", "meeting link": "meeting_link", "meeting provider": "meeting_provider", "meeting passcode": "meeting_passcode", "delivery instructions": "delivery_instructions", "instructor": "instructor_id", "instructor name": "instructor_name", "instructor bio": "instructor_bio", "level": "level", "language": "language", "target audience": "target_audience",
    "price": "price", "currency": "currency", "promo price": "promo_price", "coupon code": "coupon_code",
    "capacity": "capacity", "requires approval": "requires_approval", "access expiry": "access_expiry_type", "expiry days": "access_expiry_days", "group enrolment": "group_enrolment", "group enrollment": "group_enrollment", "max group size": "max_group_size",
    "primary image": "primary_image", "gallery images": "gallery_images", "documents": "documents", "videos": "promotional_video",
    "notes": "instructor_notes", "notes documents": "instructor_notes", "notes / handouts": "instructor_notes", "notes handouts": "instructor_notes", "handouts": "instructor_notes", "notes pdf": "notes_pdf_url", "notes pdf url": "notes_pdf_url", "instructor notes": "instructor_notes",
    "prerequisites": "prerequisites", "release rule": "release_rule", "scheduled publication": "scheduled_publication",
    "randomise": "randomise", "randomize": "randomise", "is mandatory": "is_mandatory", "mandatory lessons": "is_mandatory",
    "subtitle": "subtitle", "faqs": "faqs", "faq": "faqs", "instructor photo": "instructor_photo", "instructor credentials": "instructor_credentials", "credentials": "instructor_credentials", "badges": "badges", "badge": "badges",
  };
  return map[normalized] ?? null;
}
function getTrainingFieldKey(fld: Record<string, unknown>, fallbackIdx: number): string {
  const stable = typeof fld.stable_key === "string" ? fld.stable_key : typeof fld.stableKey === "string" ? fld.stableKey : "";
  const core = typeof fld.core_key === "string" ? fld.core_key : typeof fld.coreKey === "string" ? fld.coreKey : "";
  const rawLabel = typeof fld.label === "string" ? fld.label : "";
  // Generic custom stableKeys (field-custom-*) carry no key identity — resolve via label (Tags → tags etc.)
  if (stable.startsWith("field-custom-") && rawLabel) {
    const byLabel = labelToKey(rawLabel);
    if (byLabel) return byLabel;
    return stable;
  }
  const derived = stable ? stable.replace(/^(core_|custom_)/, "") : core ? core.replace(/^(core_|custom_)/, "") : typeof fld.key === "string" ? fld.key.replace(/^(core_|custom_)/, "") : "";
  if (derived === "notes_documents") return "instructor_notes";
  const coreKeys = new Set([
    "title", "description", "category", "subcategory", "tags", "learning_objectives", "requirements",
    "start_date", "end_date", "start_time", "end_time", "enrolment_start", "enrolment_end", "time_zone",
    "duration", "access_duration_days", "delivery_mode", "course_type", "location_id", "venue", "address",
    "meeting_link", "meeting_provider", "delivery_instructions", "instructor_id", "instructor_name",
    "instructor_bio", "level", "language", "target_audience", "price", "currency",
    "promo_price", "coupon_code", "capacity", "requires_approval", "primary_image", "gallery_images",
    "documents", "promotional_video", "notes_pdf_url", "instructor_notes", "prerequisites", "subtitle",
    "faqs", "instructor_photo",
    "instructor_credentials", "badges",
  ]);
  const suffixedCore = [...coreKeys].find((key) => derived.startsWith(`${key}_`));
  if (suffixedCore) return suffixedCore;
  if (derived) return derived;
  if (rawLabel) {
    const byLabel = labelToKey(rawLabel);
    if (byLabel) return byLabel;
  }
  return `custom_field_${fallbackIdx}`;
}

function parseFrontendSettings(field: Record<string, unknown>): TrainingFormFrontendSettings | undefined {
  const composite = field.composite_config;
  const renderer = typeof field.renderer === "string" ? field.renderer.trim().toLowerCase() : "";
  const configurableListKeys = [field.core_key, field.key, field.stable_key, field.label]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim().toLowerCase().replace(/^(core|custom)_/, "").replace(/[\s-]+/g, "_"));
  const usesTagListInput = configurableListKeys.some((key) => key === "tags" || key === "learning_objectives");
  const rendererInputMode = usesTagListInput && (renderer === "tags" || configurableListKeys.includes("learning_objectives"))
    ? "tags"
    : undefined;
  const directVisibility = field.visibility === "admin_only" || field.visibility === "enterprise_admin_only"
    ? "admin_only"
    : field.visibility === "published" || field.visibility === "public"
      ? "published"
      : undefined;
  if (composite === undefined || composite === null) {
    return rendererInputMode || directVisibility
      ? { ...(rendererInputMode ? { inputMode: rendererInputMode } : {}), ...(directVisibility ? { contentVisibility: directVisibility } : {}) }
      : undefined;
  }
  if (typeof composite !== "object" || Array.isArray(composite)) {
    throw new Error("Training Form API returned invalid field configuration metadata.");
  }
  const compositeSettings = composite as Record<string, unknown>;
  const enabledFields = compositeSettings.enabled_fields;
  const requiredFields = compositeSettings.required_fields;
  if ((enabledFields !== undefined && !isStringArray(enabledFields)) || (requiredFields !== undefined && !isStringArray(requiredFields))) {
    throw new Error("Training Form API returned invalid composite field settings.");
  }
  const raw = compositeSettings.frontend_settings;
  if (raw !== undefined && raw !== null && (typeof raw !== "object" || Array.isArray(raw))) {
    throw new Error("Training Form API returned invalid field settings.");
  }
  const source = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const inputMode = configurableListKeys.includes("learning_objectives")
    ? "tags"
    : source.input_mode === "text" || source.input_mode === "tags" ? source.input_mode : rendererInputMode;
  const result: TrainingFormFrontendSettings = {
    ...(isStringArray(enabledFields) ? { enabledFields } : {}),
    ...(isStringArray(requiredFields) ? { requiredFields } : {}),
    ...(inputMode ? { inputMode } : {}),
    ...(directVisibility ? { contentVisibility: directVisibility } : {}),
  };
  if (source.content_visibility === "published" || source.content_visibility === "admin_only") {
    result.contentVisibility = source.content_visibility;
  }
  const visibility = source.visibility;
  if (visibility !== undefined && visibility !== null) {
    if (typeof visibility !== "object" || Array.isArray(visibility)) {
      throw new Error("Training Form API returned an invalid field visibility rule.");
    }
    const condition = visibility as Record<string, unknown>;
    if (typeof condition.field_key !== "string" || !condition.field_key.trim() || !isVisibilityOperator(condition.operator)
      || ((condition.operator === "equals" || condition.operator === "not_equals") && typeof condition.value !== "string")
      || (condition.value !== undefined && typeof condition.value !== "string")) {
      throw new Error("Training Form API returned an invalid field visibility rule.");
    }
    result.visibility = {
      field_key: condition.field_key,
      operator: condition.operator,
      ...(typeof condition.value === "string" ? { value: condition.value } : {}),
    };
  }
  const upload = source.upload;
  if (upload !== undefined && upload !== null) {
    if (typeof upload !== "object" || Array.isArray(upload)) {
      throw new Error("Training Form API returned invalid media upload settings.");
    }
    const settings = upload as Record<string, unknown>;
    const allowedTypes = settings.allowed_mime_types;
    const maxFileSize = settings.max_file_size_mb;
    if ((allowedTypes !== undefined && !isStringArray(allowedTypes))
      || (maxFileSize !== undefined && maxFileSize !== null && (typeof maxFileSize !== "number" || !Number.isFinite(maxFileSize) || maxFileSize < 0))) {
      throw new Error("Training Form API returned invalid media upload settings.");
    }
    result.upload = {
      ...(isStringArray(allowedTypes) ? { allowed_mime_types: allowedTypes } : {}),
      ...(typeof maxFileSize === "number" || maxFileSize === null ? { max_file_size_mb: maxFileSize } : {}),
    };
  }
  return Object.keys(result).length ? result : undefined;
}

const TRAINING_FORM_SEEDED_NAMES = ["Basic Information", "Schedule", "Location & Host", "Pricing & Tickets", "Capacity & Registration", "Images & Media", "Additional Configuration"];
const HIDDEN_TRAINING_FIELD_KEYS = new Set(["group_enrolment", "group_enrollment", "max_group_size", "release_rule", "scheduled_publication", "randomise", "randomize", "is_mandatory", "access_information", "course_type", "course_types", "badge", "badges", "milestone_badges", "prerequisite", "prerequisites"]);
const HIDDEN_TRAINING_FIELD_LABELS = new Set(["course type", "course types", "badge", "badges", "milestone badge", "milestone badges", "prerequisite", "prerequisites"]);

/** Resolves a section title, replacing generic/empty labels with seeded names — shared by active and historical mapping. */
function resolveTrainingSectionTitle(sec: Record<string, unknown>, sIdx: number): string {
  const rawLabel = typeof sec.label === "string" && sec.label.trim() ? sec.label.trim() : typeof sec.title === "string" && sec.title.trim() ? sec.title.trim() : typeof sec.name === "string" && sec.name.trim() ? sec.name.trim() : "";
  const t = rawLabel || "";
  if (!t || t === "Section" || /^Section \d+$/.test(t)) return TRAINING_FORM_SEEDED_NAMES[sIdx] ?? `Section ${sIdx + 1}`;
  return t;
}

/** Maps raw form fields → TrainingFormField with stable/core key normalization — shared by active and historical mapping. */
function mapTrainingFormFields(fields: unknown): TrainingFormField[] {
  return Array.isArray(fields) ? (fields as Array<Record<string, unknown>>).map((fld, fIdx): TrainingFormField => ({
    id: typeof fld.id === "string" ? fld.id : `fld-${fIdx}`,
    key: getTrainingFieldKey(fld as Record<string, unknown>, fIdx),
    apiKey: typeof fld.key === "string" ? fld.key : typeof fld.stable_key === "string" ? fld.stable_key : undefined,
    stable_key: typeof fld.stable_key === "string" ? fld.stable_key : typeof fld.stableKey === "string" ? fld.stableKey as string : null,
    source: fld.source === "custom" ? "custom" : fld.source === "core" ? "core" : undefined,
    label: typeof fld.label === "string" && fld.label ? fld.label : typeof fld.title === "string" && fld.title ? fld.title : `Field ${fIdx + 1}`,
    type: trainingFormFieldType(fld),
    valueType: typeof fld.value_type === "string" ? fld.value_type : undefined,
    required: Boolean(fld.required),
    enabled: fld.is_enabled !== false && fld.enabled !== false,
    placeholder: typeof fld.placeholder === "string" ? fld.placeholder : undefined,
    helpText: typeof fld.help_text === "string" ? fld.help_text : typeof fld.helpText === "string" ? fld.helpText as string : null,
    options: Array.isArray(fld.options) ? (fld.options as Array<Record<string, unknown>>).map(o => typeof o.label === "string" ? o.label : typeof o.value === "string" ? o.value : String(o.value ?? "")) : undefined,
    configuredOptions: mapConfiguredTrainingOptions(fld.options),
    validation: mapTrainingFieldValidation(fld.validation),
    frontendSettings: parseFrontendSettings(fld),
    order: typeof fld.position === "number" ? fld.position : typeof fld.order === "number" ? fld.order as number : fIdx,
  })).filter((field) => !HIDDEN_TRAINING_FIELD_KEYS.has(field.key)
    && !HIDDEN_TRAINING_FIELD_LABELS.has(field.label.trim().toLowerCase().replace(/[\s-]+/g, " "))
    && field.label.trim().toLowerCase().replace(/[\s-]+/g, "_") !== "access_information") : [];
}

/** Maps a simple-shape form config (sections at top level) into TrainingFormSection[] with seeded names + normalized keys. */
function mapSimpleTrainingFormSections(rawSections: Array<Record<string, unknown>>): TrainingFormSection[] {
  return rawSections.map((sec, sIdx) => ({
    id: typeof sec.id === "string" ? sec.id : `sec-${sIdx}`,
    title: resolveTrainingSectionTitle(sec, sIdx),
    description: typeof sec.description === "string" && sec.description.trim() ? sec.description : undefined,
    enabled: sec.is_enabled !== false && sec.enabled !== false,
    contentVisibility: sec.content_visibility === "admin_only" || sec.visibility === "enterprise_admin_only" || sec.visibility === "internal" ? "admin_only" : "published",
    order: typeof sec.position === "number" ? sec.position : typeof sec.order === "number" ? sec.order as number : sIdx,
    fields: mapTrainingFormFields(sec.fields),
  }));
}

function extractConfigurationItems(raw: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(raw)) return raw.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  if (!raw || typeof raw !== "object") return [];
  const record = raw as Record<string, unknown>;
  for (const key of ["items", "results", "data", "configurations"]) {
    const value = record[key];
    if (Array.isArray(value)) return value.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  }
  return [];
}

function isPublishedActiveGlobalConfiguration(configuration: Record<string, unknown>): boolean {
  const status = typeof configuration.status === "string" ? configuration.status.toLowerCase() : "";
  const scope = typeof configuration.scope === "string" ? configuration.scope.toLowerCase() : "";
  const active = configuration.is_active === true || configuration.active === true || status === "active";
  return active
    && (configuration.is_global === true || scope === "global")
    && (status === "published" || status === "active" || status === "");
}

function isUsableActiveConfigurationResponse(configuration: Record<string, unknown>): boolean {
  const status = typeof configuration.status === "string" ? configuration.status.toLowerCase() : "";
  if (configuration.is_active === false || ["draft", "inactive", "retired", "archived"].includes(status)) return false;
  return true;
}

function unwrapTrainingConfigurationResponse(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  for (const key of ["configuration", "form_configuration", "data"]) {
    const nested = record[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) return nested;
  }
  return value;
}

function normalizeActiveTrainingConfigurationResponse(value: unknown): unknown {
  const unwrapped = unwrapTrainingConfigurationResponse(value);
  if (!unwrapped || typeof unwrapped !== "object" || Array.isArray(unwrapped)) return unwrapped;
  const record = unwrapped as Record<string, unknown>;
  const definition = record.definition;
  const definitionSections = definition && typeof definition === "object" && !Array.isArray(definition)
    ? (definition as Record<string, unknown>).sections
    : undefined;
  const sections = Array.isArray(record.sections) ? record.sections : definitionSections;
  if (!Array.isArray(sections)) return record;
  return {
    ...record,
    id: typeof record.id === "string" ? record.id : typeof record.configuration_id === "string" ? record.configuration_id : "active",
    status: typeof record.status === "string" ? record.status : typeof record.lifecycle === "string" ? record.lifecycle : "active",
    is_active: typeof record.is_active === "boolean" ? record.is_active : true,
    sections,
  };
}

export interface TrainingFormField {
  id: string;
  key: string; // maps to TrainingCreate field, e.g. "title", "category", "custom.delivery_mode"
  apiKey?: string;
  source?: "core" | "custom";
  stable_key?: string | null;
  enabled?: boolean;
  label: string;
  type: TrainingFormFieldType;
  valueType?: string;
  configuredOptions?: TrainingFormOption[];
  required?: boolean;
  placeholder?: string;
  helpText?: string | null;
  options?: string[]; // for select/multiselect
  validation?: { minLength?: number | null; maxLength?: number | null; min?: number | null; max?: number | null; pattern?: string | null } | null;
  frontendSettings?: TrainingFormFrontendSettings;
  order: number;
}

function mapTrainingFieldValidation(value: unknown): TrainingFormField["validation"] {
  if (value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) return undefined;

  const raw = value as Record<string, unknown>;
  const asNullableNumber = (candidate: unknown): number | null | undefined =>
    candidate === null ? null : typeof candidate === "number" && Number.isFinite(candidate) ? candidate : undefined;
  const minLength = asNullableNumber(raw.minLength ?? raw.min_length);
  const maxLength = asNullableNumber(raw.maxLength ?? raw.max_length);
  const min = asNullableNumber(raw.min);
  const max = asNullableNumber(raw.max);
  const pattern = raw.pattern === null || typeof raw.pattern === "string" ? raw.pattern : undefined;

  if (minLength === undefined && maxLength === undefined && min === undefined && max === undefined && pattern === undefined) {
    return undefined;
  }

  return { minLength, maxLength, min, max, pattern };
}

export interface TrainingFormSection {
  id: string;
  title: string;
  description?: string;
  enabled?: boolean;
  contentVisibility?: "published" | "admin_only";
  order: number;
  fields: TrainingFormField[];
}

export interface TrainingFormConfig {
  id: string;
  title: string;
  description?: string | null;
  status: "draft" | "in_review" | "published" | "active" | "inactive" | "retired";
  is_global: boolean;
  enterprise_ids: string[]; // empty if global
  sections: TrainingFormSection[];
  version_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Resolves the form version a Training payload must be validated against, including historical fallbacks. */
export function resolveTrainingFormVersionId(
  formConfig: Pick<TrainingFormConfig, "id" | "version_id"> | null | undefined,
  fallbackVersionId?: string | null,
): string | undefined {
  return formConfig?.version_id ?? formConfig?.id ?? fallbackVersionId ?? undefined;
}

export interface CreateTrainingFormConfigPayload {
  title: string;
  description?: string | null;
  is_global?: boolean;
  enterprise_ids?: string[];
  sections: TrainingFormSection[];
}

export class TrainingFormConfigApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

const ADMIN_BASE = "/api/v1/trainings/form-configuration/admin";
const ACTIVE_PATH = "/api/v1/trainings/form-configuration/active";
const COMMON_ACTIVE_PATH = "/api/v1/trainings/form-configuration/active/common";
const PUBLIC_ACTIVE_PATH = "/api/v1/trainings/form-configuration/public/active";

function uid() { return Math.random().toString(36).slice(2, 9); }

export function createEmptySection(order: number): TrainingFormSection {
  return { id: uid(), title: `Section ${order + 1}`, order, fields: [] };
}
export function createEmptyField(order: number): TrainingFormField {
  return { id: uid(), key: `custom_field_${order + 1}`, label: `Field ${order + 1}`, type: "text", required: false, order };
}

async function handleRes<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new TrainingFormConfigApiError(txt || `${fallback} (HTTP ${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

/** Super Admin: list all configs — returns [] on 404 until backend adds trainings form-config (events has it). */
export async function listTrainingFormConfigs(): Promise<TrainingFormConfig[]> {
  const res = await fetch(`${ADMIN_BASE}/`, { credentials: "include", cache: "no-store" });
  if (res.status === 404) {
    const alt = await fetch(`/api/v1/admin/training-form-configurations/`, { credentials: "include", cache: "no-store" });
    if (alt.ok) return handleRes<TrainingFormConfig[]>(alt, "load training form configs");
    if (alt.status === 404) return [];
    return handleRes<TrainingFormConfig[]>(alt, "load training form configs");
  }
  if (res.status === 404) return [];
  return handleRes<TrainingFormConfig[]>(res, "load training form configs");
}

/** Enterprise: historical form for edit — immutable version used when training was created, never the current active. */
export async function getTrainingHistoricalFormConfiguration(trainingId: string): Promise<TrainingFormConfig | null> {
  const commonRes = await fetch(`/api/v1/trainings/${encodeURIComponent(trainingId)}/form/common`, { credentials: "include", cache: "no-store" });
  const res = commonRes.status === 404 ? await fetch(`/api/v1/trainings/${encodeURIComponent(trainingId)}/form-configuration`, { credentials: "include", cache: "no-store" }) : commonRes;
  if (res.status === 404 || res.status === 204) return null;
  if (!res.ok) throw new TrainingFormConfigApiError(`Unable to load historical form (HTTP ${res.status})`, res.status);
  const text = await res.text();
  if (!text) return null;
  const raw = JSON.parse(text) as unknown;
  if (raw === null) return null;
  // Reuse active mapping for full shape
  if (raw && typeof raw === "object" && "draft_version" in (raw as Record<string, unknown>)) {
    const full = raw as Record<string, unknown>;
    const draft = (full.draft_version ?? (full as Record<string, unknown>).published_version) as Record<string, unknown> | null | undefined;
    if (draft && Array.isArray((draft as Record<string, unknown>).sections)) {
      const seededNamesH = ["Basic Information", "Schedule", "Location & Host", "Pricing & Tickets", "Capacity & Registration", "Images & Media", "Additional Configuration"];
      const sections = ((draft as Record<string, unknown>).sections as Array<Record<string, unknown>>).map((sec, sIdx) => {
        const rawT = typeof sec.label === "string" && sec.label.trim() ? sec.label.trim() : typeof sec.title === "string" && sec.title.trim() ? sec.title.trim() : "";
        const title = !rawT || rawT === "Section" || /^Section \d+$/.test(rawT) ? seededNamesH[sIdx] ?? `Section ${sIdx + 1}` : rawT;
        return {
          id: typeof sec.id === "string" ? sec.id : `sec-${sIdx}`,
          title,
          description: typeof sec.description === "string" && sec.description.trim() ? sec.description : null,
          enabled: sec.is_enabled !== false && sec.enabled !== false,
          contentVisibility: sec.content_visibility === "admin_only" || sec.visibility === "enterprise_admin_only" || sec.visibility === "internal" ? "admin_only" : "published",
          order: typeof sec.position === "number" ? sec.position : sIdx,
              fields: Array.isArray(sec.fields) ? (sec.fields as Array<Record<string, unknown>>).map((fld, fIdx) => ({
                id: typeof fld.id === "string" ? fld.id : `fld-${fIdx}`,
                key: getTrainingFieldKey(fld as Record<string, unknown>, fIdx),
                apiKey: typeof fld.key === "string" ? fld.key : typeof fld.stable_key === "string" ? fld.stable_key : undefined,
                stable_key: typeof fld.stable_key === "string" ? fld.stable_key : typeof fld.stableKey === "string" ? fld.stableKey as string : null,
                source: fld.source === "custom" ? "custom" : fld.source === "core" ? "core" : undefined,
            label: typeof fld.label === "string" ? fld.label : `Field ${fIdx + 1}`,
            type: trainingFormFieldType(fld),
            valueType: typeof fld.value_type === "string" ? fld.value_type : undefined,
            required: Boolean(fld.required),
            enabled: fld.is_enabled !== false && fld.enabled !== false,
            placeholder: typeof fld.placeholder === "string" ? fld.placeholder : undefined,
            helpText: typeof fld.help_text === "string" ? fld.help_text : null,
            options: Array.isArray(fld.options) ? (fld.options as Array<Record<string, unknown>>).map(o => typeof o.label === "string" ? o.label : String(o.value ?? "")) : undefined,
            configuredOptions: mapConfiguredTrainingOptions(fld.options),
            validation: mapTrainingFieldValidation(fld.validation),
            frontendSettings: parseFrontendSettings(fld),
            order: typeof fld.position === "number" ? fld.position : fIdx,
          })) : [],
        };
      });
      return { id: typeof full.id === "string" ? full.id : trainingId, title: typeof full.name === "string" ? full.name : "Historical Training Form", description: null, status: "active", is_global: true, enterprise_ids: [], sections, version_id: draft && typeof (draft as Record<string, unknown>).id === "string" ? (draft as Record<string, unknown>).id as string : null, created_at: null, updated_at: null } as TrainingFormConfig;
    }
  }
  // Simple shape — sections at top level (no draft_version wrapper). Normalize the same way
  // as the active path so section titles seed and stable/core keys map to TrainingCreate fields.
  if (raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).sections)) {
    const simple = raw as Record<string, unknown>;
    return {
      id: typeof simple.id === "string" ? simple.id : trainingId,
      title: typeof simple.title === "string" && simple.title ? simple.title : typeof simple.name === "string" && simple.name ? simple.name : "Historical Training Form",
      description: typeof simple.description === "string" ? simple.description : null,
      status: (typeof simple.status === "string" ? simple.status : "active") as TrainingFormConfig["status"],
      is_global: true,
      enterprise_ids: Array.isArray(simple.enterprise_ids) ? simple.enterprise_ids as string[] : [],
      sections: mapSimpleTrainingFormSections(simple.sections as Array<Record<string, unknown>>),
      version_id: typeof simple.version_id === "string" ? simple.version_id : typeof simple.versionId === "string" ? simple.versionId as string : null,
      created_at: typeof simple.created_at === "string" ? simple.created_at : null,
      updated_at: typeof simple.updated_at === "string" ? simple.updated_at : null,
    } as TrainingFormConfig;
  }
  return null;
}

/** Enterprise: active config resolves selective → global → legacy — handles both simple and full platform shapes + global fallback. */
export async function getTrainingFormConfigActive(enterpriseId?: string | null): Promise<TrainingFormConfig | null> {
  // 1) Try the dedicated active resolver (simple or full shape)
  const query = enterpriseId ? `?enterprise_id=${encodeURIComponent(enterpriseId)}` : "";
  const commonRes = await fetch(`${COMMON_ACTIVE_PATH}${query}`, { credentials: "include", cache: "no-store" });
  const activeRes = commonRes.status === 404 ? await fetch(`${ACTIVE_PATH}${query}`, { credentials: "include", cache: "no-store" }) : commonRes;
  const res = activeRes.status === 404 ? await fetch(`${PUBLIC_ACTIVE_PATH}${query}`, { credentials: "include", cache: "no-store" }) : activeRes;
  if (res.status !== 404 && res.status !== 204) {
    if (!res.ok) throw new TrainingFormConfigApiError(`Unable to load active form (HTTP ${res.status})`, res.status);
    const text = await res.text();
    if (text) {
      const raw = normalizeActiveTrainingConfigurationResponse(JSON.parse(text) as unknown);
      if (raw && typeof raw === "object" && !isUsableActiveConfigurationResponse(raw as Record<string, unknown>)) {
        return null;
      }
      if (raw && typeof raw === "object" && ("draft_version" in (raw as Record<string, unknown>) || "published_version" in (raw as Record<string, unknown>))) {
        const full = raw as Record<string, unknown>;
        const draft = ((full as Record<string, unknown>).published_version ?? full.draft_version) as Record<string, unknown> | null | undefined;
        if (draft && Array.isArray((draft as Record<string, unknown>).sections)) {
          const sections = ((draft as Record<string, unknown>).sections as Array<Record<string, unknown>>).map((sec, sIdx) => {
            const seededNames = ["Basic Information", "Schedule", "Location & Host", "Pricing & Tickets", "Capacity & Registration", "Images & Media", "Additional Configuration"];
            const rawLabel = typeof sec.label === "string" ? sec.label.trim() : "";
            const rawTitle = typeof sec.title === "string" ? sec.title.trim() : "";
            const rawName = typeof sec.name === "string" ? sec.name.trim() : "";
            let title = rawLabel || rawTitle || rawName || "";
            if (!title || title === "Section" || /^Section \d+$/.test(title)) title = seededNames[sIdx] ?? `Section ${sIdx + 1}`;
            return {
              id: typeof sec.id === "string" ? sec.id : `sec-${sIdx}`,
              title,
              description: typeof sec.description === "string" && sec.description.trim() ? sec.description : null,
              order: typeof sec.position === "number" ? sec.position : typeof sec.order === "number" ? sec.order : sIdx,
              fields: Array.isArray(sec.fields) ? (sec.fields as Array<Record<string, unknown>>).map((fld, fIdx) => ({
                id: typeof fld.id === "string" ? fld.id : `fld-${fIdx}`,
                key: getTrainingFieldKey(fld as Record<string, unknown>, fIdx),
                apiKey: typeof fld.key === "string" ? fld.key : typeof fld.stable_key === "string" ? fld.stable_key : undefined,
                stable_key: typeof fld.stable_key === "string" ? fld.stable_key : typeof fld.stableKey === "string" ? fld.stableKey as string : null,
                source: fld.source === "custom" ? "custom" : fld.source === "core" ? "core" : undefined,
                label: typeof fld.label === "string" ? fld.label : `Field ${fIdx + 1}`,
            type: trainingFormFieldType(fld),
                valueType: typeof fld.value_type === "string" ? fld.value_type : undefined,
                required: Boolean(fld.required),
                enabled: fld.is_enabled !== false && fld.enabled !== false,
                placeholder: typeof fld.placeholder === "string" ? fld.placeholder : undefined,
                helpText: typeof fld.help_text === "string" ? fld.help_text : typeof (fld as Record<string, unknown>).helpText === "string" ? (fld as Record<string, unknown>).helpText as string : null,
                options: Array.isArray(fld.options) ? (fld.options as Array<Record<string, unknown>>).map(o => typeof o.label === "string" ? o.label : typeof o.value === "string" ? o.value : String(o.value ?? "")) : undefined,
                configuredOptions: mapConfiguredTrainingOptions(fld.options),
                validation: mapTrainingFieldValidation(fld.validation),
                frontendSettings: parseFrontendSettings(fld as Record<string, unknown>),
                order: typeof fld.position === "number" ? fld.position : fIdx,
              })) : [],
            };
          });
          return {
            id: typeof full.id === "string" ? full.id : "active",
            title: typeof full.name === "string" ? full.name : typeof (full as Record<string, unknown>).title === "string" ? (full as Record<string, unknown>).title as string : "Active Training Form",
            description: typeof full.description === "string" ? full.description : null,
            status: "active",
            is_global: (full as Record<string, unknown>).scope === "global" ? true : true,
            enterprise_ids: [],
            sections,
            version_id: draft && typeof (draft as Record<string, unknown>).id === "string" ? (draft as Record<string, unknown>).id as string : null,
            created_at: typeof full.created_at === "string" ? full.created_at : null,
            updated_at: typeof full.updated_at === "string" ? full.updated_at : null,
          } as TrainingFormConfig;
        }
      }
      // Check if raw itself is a simple TrainingFormConfig with sections at top level (map generic "Section" → seeded names like draft_version branch)
      if (raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).sections)) {
        const simple = raw as Record<string, unknown>;
        const seededSimple = ["Basic Information", "Schedule", "Location & Host", "Pricing & Tickets", "Capacity & Registration", "Images & Media", "Additional Configuration"];
        const rawSections = simple.sections as Array<Record<string, unknown>>;
        const mapped: TrainingFormSection[] = rawSections.map((sec, sIdx) => {
          const rawL = typeof sec.label === "string" && sec.label.trim() ? sec.label.trim() : typeof (sec as Record<string, unknown>).title === "string" && ((sec as Record<string, unknown>).title as string).trim() ? ((sec as Record<string, unknown>).title as string).trim() : typeof sec.name === "string" && sec.name.trim() ? sec.name.trim() : "";
          let t = rawL || "";
          if (!t || t === "Section" || /^Section \d+$/.test(t)) t = seededSimple[sIdx] ?? `Section ${sIdx + 1}`;
          return {
            id: typeof sec.id === "string" ? sec.id : `sec-${sIdx}`,
            title: t,
            description: typeof sec.description === "string" && sec.description.trim() ? sec.description : undefined,
          enabled: sec.is_enabled !== false && sec.enabled !== false,
          contentVisibility: sec.content_visibility === "admin_only" || sec.visibility === "enterprise_admin_only" || sec.visibility === "internal" ? "admin_only" : "published",
            order: typeof sec.position === "number" ? sec.position : typeof (sec as Record<string, unknown>).order === "number" ? (sec as Record<string, unknown>).order as number : sIdx,
            fields: Array.isArray(sec.fields) ? (sec.fields as Array<Record<string, unknown>>).map((fld, fIdx) => ({
              id: typeof fld.id === "string" ? fld.id : `fld-${fIdx}`,
              key: getTrainingFieldKey(fld as Record<string, unknown>, fIdx),
              apiKey: typeof fld.key === "string" ? fld.key : typeof fld.stable_key === "string" ? fld.stable_key : undefined,
              stable_key: typeof fld.stable_key === "string" ? fld.stable_key : typeof fld.stableKey === "string" ? fld.stableKey as string : null,
              source: fld.source === "custom" ? "custom" : fld.source === "core" ? "core" : undefined,
              label: typeof fld.label === "string" && fld.label ? fld.label : typeof (fld as Record<string, unknown>).title === "string" && (fld as Record<string, unknown>).title ? (fld as Record<string, unknown>).title as string : `Field ${fIdx + 1}`,
              type: trainingFormFieldType(fld as Record<string, unknown>),
              valueType: typeof (fld as Record<string, unknown>).value_type === "string" ? (fld as Record<string, unknown>).value_type as string : undefined,
              required: Boolean(fld.required),
              enabled: fld.is_enabled !== false && fld.enabled !== false,
              placeholder: typeof fld.placeholder === "string" ? fld.placeholder : undefined,
              helpText: typeof (fld as Record<string, unknown>).help_text === "string" ? (fld as Record<string, unknown>).help_text as string : typeof (fld as Record<string, unknown>).helpText === "string" ? (fld as Record<string, unknown>).helpText as string : null,
              options: Array.isArray(fld.options) ? (fld.options as Array<Record<string, unknown>>).map(o => typeof o.label === "string" ? o.label : typeof o.value === "string" ? o.value : String(o.value ?? "")) : undefined,
              configuredOptions: mapConfiguredTrainingOptions(fld.options),
              validation: mapTrainingFieldValidation(fld.validation),
              frontendSettings: parseFrontendSettings(fld as Record<string, unknown>),
              order: typeof (fld as Record<string, unknown>).position === "number" ? (fld as Record<string, unknown>).position as number : typeof (fld as Record<string, unknown>).order === "number" ? (fld as Record<string, unknown>).order as number : fIdx,
            })) : [],
          };
        });
        return {
          id: typeof simple.id === "string" ? simple.id : "active",
          title: typeof simple.title === "string" && simple.title ? simple.title : typeof simple.name === "string" && simple.name ? simple.name as string : "Active Training Form",
          description: typeof simple.description === "string" ? simple.description : null,
          status: (typeof simple.status === "string" ? simple.status : "active") as TrainingFormConfig["status"],
          is_global: true,
          enterprise_ids: Array.isArray(simple.enterprise_ids) ? simple.enterprise_ids as string[] : [],
          sections: mapped,
          version_id: typeof simple.version_id === "string" ? simple.version_id : typeof (simple as Record<string, unknown>).versionId === "string" ? (simple as Record<string, unknown>).versionId as string : null,
          created_at: typeof simple.created_at === "string" ? simple.created_at : null,
          updated_at: typeof simple.updated_at === "string" ? simple.updated_at : null,
        } as TrainingFormConfig;
      }
      if (raw && typeof raw === "object" && Object.keys(raw as Record<string, unknown>).length > 0) {
        // Non-empty object without sections but with id — treat as config (empty sections will fallback)
        if (typeof (raw as Record<string, unknown>).id === "string") return raw as TrainingFormConfig;
      }
    }
  }
  // 2) Fallback: fetch global active from the full platform list (super admin creates here)
  try {
    const listRes = await fetch(`/api/v1/admin/training-form-configurations/`, { credentials: "include", cache: "no-store" });
    if (listRes.ok) {
      const list = (await listRes.json()) as unknown;
      const items = extractConfigurationItems(list);
      const activeGlobal = items.find(isPublishedActiveGlobalConfiguration);
      if (activeGlobal && typeof activeGlobal.id === "string") {
        const detailRes = await fetch(`/api/v1/admin/training-form-configurations/${encodeURIComponent(activeGlobal.id)}`, { credentials: "include", cache: "no-store" });
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as unknown;
          // Reuse the same full-shape mapping via recursive call by faking a raw with draft_version
          const fakeRaw: Record<string, unknown> = { ...(detail as Record<string, unknown>), draft_version: (detail as Record<string, unknown>).published_version ?? (detail as Record<string, unknown>).draft_version };
          if (fakeRaw.draft_version && typeof fakeRaw.draft_version === "object" && Array.isArray((fakeRaw.draft_version as Record<string, unknown>).sections)) {
            const draft = fakeRaw.draft_version as Record<string, unknown>;
            const seededNames2 = ["Basic Information", "Schedule", "Location & Host", "Pricing & Tickets", "Capacity & Registration", "Images & Media", "Additional Configuration"];
            const sections = (draft.sections as Array<Record<string, unknown>>).map((sec, sIdx) => {
              const rawL = typeof sec.label === "string" && sec.label.trim() ? sec.label.trim() : typeof sec.title === "string" && sec.title.trim() ? sec.title.trim() : "";
              let t2 = rawL || "";
              if (!t2 || t2 === "Section" || /^Section \d+$/.test(t2)) t2 = seededNames2[sIdx] ?? `Section ${sIdx + 1}`;
              return {
                id: typeof sec.id === "string" ? sec.id : `sec-${sIdx}`,
                title: t2,
                description: typeof sec.description === "string" && sec.description.trim() ? sec.description : null,
            enabled: sec.is_enabled !== false && sec.enabled !== false,
            contentVisibility: sec.content_visibility === "admin_only" || sec.visibility === "enterprise_admin_only" || sec.visibility === "internal" ? "admin_only" : "published",
                order: typeof sec.position === "number" ? sec.position : typeof sec.order === "number" ? sec.order : sIdx,
              fields: Array.isArray(sec.fields) ? (sec.fields as Array<Record<string, unknown>>).map((fld, fIdx) => ({
                id: typeof fld.id === "string" ? fld.id : `fld-${fIdx}`,
                key: getTrainingFieldKey(fld as Record<string, unknown>, fIdx),
                apiKey: typeof fld.key === "string" ? fld.key : typeof fld.stable_key === "string" ? fld.stable_key : undefined,
                stable_key: typeof fld.stable_key === "string" ? fld.stable_key : typeof fld.stableKey === "string" ? fld.stableKey as string : null,
                source: fld.source === "custom" ? "custom" : fld.source === "core" ? "core" : undefined,
                label: typeof fld.label === "string" ? fld.label : `Field ${fIdx + 1}`,
                type: trainingFormFieldType(fld),
                valueType: typeof fld.value_type === "string" ? fld.value_type : undefined,
                required: Boolean(fld.required),
                enabled: fld.is_enabled !== false && fld.enabled !== false,
                placeholder: typeof fld.placeholder === "string" ? fld.placeholder : undefined,
                helpText: typeof fld.help_text === "string" ? fld.help_text : null,
                options: Array.isArray(fld.options) ? (fld.options as Array<Record<string, unknown>>).map(o => typeof o.label === "string" ? o.label : String(o.value ?? "")) : undefined,
                configuredOptions: mapConfiguredTrainingOptions(fld.options),
                validation: mapTrainingFieldValidation(fld.validation),
                frontendSettings: parseFrontendSettings(fld),
                order: typeof fld.position === "number" ? fld.position : fIdx,
              })) : [],
            };
          });
            return {
              id: typeof fakeRaw.id === "string" ? fakeRaw.id : "active",
              title: typeof fakeRaw.name === "string" ? fakeRaw.name : "Active Training Form",
              description: typeof fakeRaw.description === "string" ? fakeRaw.description : null,
              status: "active",
              is_global: true,
              enterprise_ids: [],
              sections,
              version_id: draft && typeof draft.id === "string" ? draft.id : null,
              created_at: null,
              updated_at: null,
            } as TrainingFormConfig;
          }
        }
      }
    }
  } catch {
    // fallback failed — return null to show static form
  }
  return null;
}

export async function getTrainingFormConfig(configId: string): Promise<TrainingFormConfig> {
  // local-only ids (created before backend exists) are already in draft state
  if (configId === "new" || configId.startsWith("local-")) throw new TrainingFormConfigApiError("Local draft — save to persist", 404);
  const res = await fetch(`${ADMIN_BASE}/${encodeURIComponent(configId)}`, { credentials: "include", cache: "no-store" });
  return handleRes<TrainingFormConfig>(res, "load training form config");
}

export async function createTrainingFormConfig(payload: CreateTrainingFormConfigPayload): Promise<TrainingFormConfig> {
  const res = await fetch(`${ADMIN_BASE}/`, {
    method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleRes<TrainingFormConfig>(res, "create training form config");
}

export async function updateTrainingFormConfig(configId: string, payload: Partial<CreateTrainingFormConfigPayload>): Promise<TrainingFormConfig> {
  const res = await fetch(`${ADMIN_BASE}/${encodeURIComponent(configId)}`, {
    method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleRes<TrainingFormConfig>(res, "update training form config");
}

export async function publishTrainingFormConfig(configId: string): Promise<TrainingFormConfig> {
  const res = await fetch(`${ADMIN_BASE}/${encodeURIComponent(configId)}/publish`, { method: "POST", credentials: "include" });
  return handleRes<TrainingFormConfig>(res, "publish training form config");
}
export async function activateTrainingFormConfig(configId: string): Promise<TrainingFormConfig> {
  const res = await fetch(`${ADMIN_BASE}/${encodeURIComponent(configId)}/activate`, { method: "POST", credentials: "include" });
  return handleRes<TrainingFormConfig>(res, "activate training form config");
}
export async function deactivateTrainingFormConfig(configId: string): Promise<TrainingFormConfig> {
  const res = await fetch(`${ADMIN_BASE}/${encodeURIComponent(configId)}/deactivate`, { method: "POST", credentials: "include" });
  return handleRes<TrainingFormConfig>(res, "deactivate training form config");
}
export async function assignTrainingFormConfig(configId: string, enterpriseIds: string[]): Promise<TrainingFormConfig> {
  const res = await fetch(`${ADMIN_BASE}/${encodeURIComponent(configId)}/assignments`, {
    method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enterprise_ids: enterpriseIds }),
  });
  return handleRes<TrainingFormConfig>(res, "assign training form config");
}

/** Maps custom_values from dynamic form to TrainingCreate payload keys. Known keys map directly; unknown go to custom_values. */
export function mapCustomValuesToTrainingPayload(customValues: Record<string, unknown>, tenantId: string, enterpriseId: string) {
  const known = ["title", "description", "category", "subcategory", "tags", "instructor_id", "requirements", "primary_image", "gallery_images", "promotional_video", "delivery_mode", "course_type", "duration", "start_date", "end_date", "enrolment_start", "enrolment_end", "time_zone", "capacity", "price", "currency", "promo_price", "coupon_code", "requires_approval", "access_duration_days", "documents", "notes_documents", "notes", "instructor_notes", "notes_pdf_url"];
  const payload: Record<string, unknown> = { tenant_id: tenantId, enterprise_id: enterpriseId, custom_values: customValues };
  for (const k of known) if (customValues[k] !== undefined) payload[k] = customValues[k];
  return payload;
}
