export type EventVenue = {
  name?: string | null;
  address?: string | null;
  city?: string | null;
};

export type EventTicketType = {
  id?: string;
  name: string;
  price?: string | null;
  currency?: string | null;
  capacity?: string | null;
};

export type EventSession = {
  id?: string;
  session_date?: string | null;
  title: string;
  description?: string | null;
  speaker?: string | null;
  speaker_bio?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  meeting_link?: string | null;
};
export type EventServiceOption = { id?: string | null; name: string; description?: string | null; date?: string | null; price?: string | null; currency?: string | null; capacity?: string | null; purchase_start_at?: string | null; purchase_end_at?: string | null; service_start_at?: string | null; service_end_at?: string | null; active?: boolean };

export type EventCustomField = {
  id?: string;
  stable_key?: string | null;
  label: string;
  type: string;
  options: string[];
  position?: number;
};

export type EventCustomValue = {
  field_id: string;
  value: string | string[] | boolean | number | null;
};

export type EventLifecycleState = "upcoming" | "ongoing" | "finished";
export type EventDocumentValue = string | { url: string; name?: string | null; id?: string | null; size?: number | null; type?: string | null; attached?: boolean | null; expires_at?: string | null };

export type EventModuleState = Partial<Record<"registration" | "tickets" | "sessions" | "check_in" | "online_meeting" | "custom_questions" | "meals" | "accommodation", boolean>>;
export type EventTypeReviewValue = string | { key?: string | null; name?: string | null };

export type EventApprovalReview = {
  [key: string]: unknown;
  id: string;
  tenant_id?: string | null;
  enterprise_id: string | null;
  location_id?: string | null;
  enterprise_name?: string | null;
  title: string;
  description?: string | null;
  category: string;
  subcategory?: string | null;
  tags?: string[] | null;
  organiser_name?: string | null;
  organiser_contact?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  time_zone?: string | null;
  registration_cutoff?: string | null;
  primary_image?: string | null;
  gallery_images?: string[] | null;
  videos?: string[] | null;
  documents?: EventDocumentValue[] | null;
  delivery_mode?: string | null;
  venue?: EventVenue | null;
  meeting_link?: string | null;
  meeting_provider?: string | null;
  price?: string | null;
  currency?: string | null;
  ticket_types?: EventTicketType[] | null;
  capacity?: string | null;
  min_participants?: string | null;
  max_participants?: string | null;
  registration_open_at?: string | null;
  registration_close_at?: string | null;
  form_configuration_id?: string | null;
  form_configuration_version_id?: string | null;
  custom_fields?: EventCustomField[] | null;
  custom_values?: EventCustomValue[] | null;
  sessions?: EventSession[] | null;
  lifecycle_state?: EventLifecycleState | null;
  status: string;
  event_type?: EventTypeReviewValue | null;
  modules?: EventModuleState | null;
  meals?: { enabled?: boolean | null; options?: readonly EventServiceOption[] | null } | null;
  accommodation?: { enabled?: boolean | null; options?: readonly EventServiceOption[] | null } | null;
  is_deleted?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
  last_admin_notes?: string | null;
};

/** Historical field metadata used to label submitted Event custom values. */
export type HistoricalEventFormFieldOption = string | { value: string; label: string; position?: number };
export type HistoricalEventFormCompositeConfig = {
  enabled_fields?: string[];
  frontend_settings?: { content_visibility?: "published" | "admin_only"; [key: string]: unknown } | null;
};

export type HistoricalEventFormField = {
  id: string;
  source?: "core" | "custom";
  core_key?: string | null;
  stable_key: string | null;
  label: string;
  value_type: string;
  renderer?: string | null;
  options?: HistoricalEventFormFieldOption[] | null;
  composite_config?: HistoricalEventFormCompositeConfig | null;
  visibility?: string | null;
  position: number;
  section_position?: number;
};

/** Exact immutable Event form version returned by the Platform form-config BFF. */
export type HistoricalEventFormConfigurationVersion = {
  id: string;
  configuration_id: string;
  sections: Array<{
    id?: string;
    stable_key?: string | null;
    label?: string | null;
    title?: string | null;
    name?: string | null;
    description?: string | null;
    position: number;
    is_enabled: boolean;
    content_visibility?: "published" | "admin_only";
    fields: Array<{
      id: string;
      source?: "core" | "custom";
      core_key?: string | null;
      stable_key: string | null;
      label: string;
      value_type: string;
      renderer?: string | null;
      options?: HistoricalEventFormFieldOption[] | null;
      composite_config?: HistoricalEventFormCompositeConfig | null;
      visibility?: string | null;
      position: number;
      is_enabled: boolean;
    }>;
  }>;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOptionalString(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === "string";
}

function isOptionalStringArray(value: unknown): value is string[] | null | undefined {
  return value === undefined || value === null || (Array.isArray(value) && value.every((item) => typeof item === "string"));
}

function normalizeMediaUrl(value: unknown): unknown {
  if (value === null || value === undefined || typeof value === "string") return value;
  return isRecord(value) && typeof value.url === "string" ? value.url : value;
}

/** Preserves complete backend media URLs when approval responses use media objects. */
export function normalizeEventApprovalMedia(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const normalizeArray = (field: string) => Array.isArray(value[field]) ? value[field].map(normalizeMediaUrl) : value[field];
  return {
    ...value,
    primary_image: normalizeMediaUrl(value.primary_image),
    gallery_images: normalizeArray("gallery_images"),
    videos: normalizeArray("videos"),
  };
}

function isDocumentValue(value: unknown): value is EventDocumentValue {
  return typeof value === "string" || (isRecord(value) && typeof value.url === "string" && (value.name === undefined || value.name === null || typeof value.name === "string"));
}

function isOptionalDocumentArray(value: unknown): value is EventDocumentValue[] | null | undefined {
  return value === undefined || value === null || (Array.isArray(value) && value.every(isDocumentValue));
}

function isVenue(value: unknown): value is EventVenue | null | undefined {
  return value === undefined || value === null || (isRecord(value) && isOptionalString(value.name) && isOptionalString(value.address) && isOptionalString(value.city));
}

function isTicketType(value: unknown): value is EventTicketType {
  return isRecord(value) && typeof value.name === "string" && isOptionalString(value.id) && isOptionalString(value.price) && isOptionalString(value.currency) && isOptionalString(value.capacity);
}

function isSession(value: unknown): value is EventSession {
  return isRecord(value) && typeof value.title === "string" && isOptionalString(value.id) && isOptionalString(value.session_date) && isOptionalString(value.speaker) && isOptionalString(value.start_time) && isOptionalString(value.end_time) && isOptionalString(value.location) && isOptionalString(value.meeting_link);
}

function isCustomField(value: unknown): value is EventCustomField {
  return isRecord(value) && (value.id === undefined || typeof value.id === "string") && (value.stable_key === undefined || value.stable_key === null || typeof value.stable_key === "string") && typeof value.label === "string" && typeof value.type === "string" && Array.isArray(value.options) && value.options.every((option) => typeof option === "string") && (value.position === undefined || (typeof value.position === "number" && Number.isFinite(value.position)));
}

function isCustomValue(value: unknown): value is EventCustomValue {
  return isRecord(value) && typeof value.field_id === "string" && (value.value === null || typeof value.value === "string" || typeof value.value === "number" || typeof value.value === "boolean" || (Array.isArray(value.value) && value.value.every((item) => typeof item === "string")));
}

function isHistoricalVersionField(value: unknown): boolean {
  if (
    !isRecord(value)
    || typeof value.id !== "string"
    || (value.source !== undefined && value.source !== "core" && value.source !== "custom")
    || (value.core_key !== undefined && value.core_key !== null && typeof value.core_key !== "string")
    || (value.stable_key !== null && typeof value.stable_key !== "string")
    || typeof value.label !== "string"
    || typeof value.value_type !== "string"
    || (value.renderer !== undefined && value.renderer !== null && typeof value.renderer !== "string")
    || (value.visibility !== undefined && value.visibility !== null && typeof value.visibility !== "string")
    || (value.options !== undefined && value.options !== null && !isHistoricalFieldOptions(value.options))
    || (value.composite_config !== undefined && value.composite_config !== null && !isHistoricalCompositeConfig(value.composite_config))
    || !Number.isInteger(value.position)
    || typeof value.is_enabled !== "boolean"
  ) return false;
  return true;
}

function isHistoricalFieldOptions(value: unknown): value is HistoricalEventFormFieldOption[] {
  return Array.isArray(value) && value.every((option) =>
    typeof option === "string"
    || (isRecord(option)
      && typeof option.value === "string"
      && typeof option.label === "string"
      && (option.position === undefined || Number.isInteger(option.position))),
  );
}

function isHistoricalCompositeConfig(value: unknown): value is HistoricalEventFormCompositeConfig {
  if (!isRecord(value)) return false;
  if (value.enabled_fields !== undefined && (!Array.isArray(value.enabled_fields) || !value.enabled_fields.every((field) => typeof field === "string"))) return false;
  const frontendSettings = value.frontend_settings;
  return frontendSettings === undefined
    || frontendSettings === null
    || (isRecord(frontendSettings)
      && (frontendSettings.content_visibility === undefined
        || frontendSettings.content_visibility === "published"
        || frontendSettings.content_visibility === "admin_only"));
}

function isHistoricalVersionSection(value: unknown): boolean {
  return isRecord(value)
    && (value.id === undefined || typeof value.id === "string")
    && (value.stable_key === undefined || value.stable_key === null || typeof value.stable_key === "string")
    && (value.label === undefined || value.label === null || typeof value.label === "string")
    && (value.title === undefined || value.title === null || typeof value.title === "string")
    && (value.name === undefined || value.name === null || typeof value.name === "string")
    && (value.description === undefined || value.description === null || typeof value.description === "string")
    && Number.isInteger(value.position)
    && typeof value.is_enabled === "boolean"
    && (value.content_visibility === undefined || value.content_visibility === "published" || value.content_visibility === "admin_only")
    && Array.isArray(value.fields)
    && value.fields.every(isHistoricalVersionField);
}

/** Validates the historical version fields required for label resolution. */
export function isHistoricalEventFormConfigurationVersion(value: unknown): value is HistoricalEventFormConfigurationVersion {
  return isRecord(value) && typeof value.id === "string" && typeof value.configuration_id === "string" && Array.isArray(value.sections) && value.sections.every(isHistoricalVersionSection);
}

function isOptionalArray<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] | null | undefined {
  return value === undefined || value === null || (Array.isArray(value) && value.every(guard));
}

function isEventTypeReviewValue(value: unknown): value is EventTypeReviewValue | null | undefined {
  return value === undefined || value === null || typeof value === "string" || (isRecord(value) && (value.key === undefined || value.key === null || typeof value.key === "string") && (value.name === undefined || value.name === null || typeof value.name === "string"));
}

function isModuleState(value: unknown): value is EventModuleState | null | undefined {
  return value === undefined || value === null || (isRecord(value) && Object.values(value).every((item) => typeof item === "boolean"));
}

function isServiceSummary(value: unknown): boolean {
  return value === undefined || value === null || (isRecord(value) && (value.enabled === undefined || value.enabled === null || typeof value.enabled === "boolean") && (value.options === undefined || value.options === null || (Array.isArray(value.options) && value.options.every(isRecord))));
}

/** Validates the runtime Event detail fields used by the read-only approval dossier. */
export function isEventApprovalReview(value: unknown): value is EventApprovalReview {
    return isRecord(value) && typeof value.id === "string" && (value.enterprise_id === null || typeof value.enterprise_id === "string") && typeof value.title === "string" && typeof value.category === "string" && typeof value.status === "string" && isEventTypeReviewValue(value.event_type) && isModuleState(value.modules) && isServiceSummary(value.meals) && isServiceSummary(value.accommodation) && isOptionalString(value.tenant_id) && isOptionalString(value.location_id) && isOptionalString(value.enterprise_name) && isOptionalString(value.description) && isOptionalString(value.subcategory) && isOptionalStringArray(value.tags) && isOptionalString(value.organiser_name) && isOptionalString(value.organiser_contact) && isOptionalString(value.start_date) && isOptionalString(value.end_date) && isOptionalString(value.time_zone) && isOptionalString(value.registration_cutoff) && isOptionalString(value.primary_image) && isOptionalStringArray(value.gallery_images) && isOptionalStringArray(value.videos) && isOptionalDocumentArray(value.documents) && isOptionalString(value.delivery_mode) && isVenue(value.venue) && isOptionalString(value.meeting_link) && isOptionalString(value.meeting_provider) && isOptionalString(value.price) && isOptionalString(value.currency) && isOptionalArray(value.ticket_types, isTicketType) && isOptionalString(value.capacity) && isOptionalString(value.min_participants) && isOptionalString(value.max_participants) && isOptionalString(value.registration_open_at) && isOptionalString(value.registration_close_at) && isOptionalArray(value.custom_fields, isCustomField) && isOptionalArray(value.custom_values, isCustomValue) && isOptionalArray(value.sessions, isSession) && (value.is_deleted === undefined || value.is_deleted === null || typeof value.is_deleted === "boolean") && isOptionalString(value.created_at) && isOptionalString(value.updated_at) && isOptionalString(value.last_admin_notes);
}
