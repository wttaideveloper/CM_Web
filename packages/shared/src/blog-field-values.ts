import type { BlogCustomFieldValue, BlogFormField, BlogFormSection } from "./blogs-api";
import { plainTextFromHtml } from "./blogs-sanitizer";

/** Canonical field renderers supported by Blog & News forms. */
export type BlogFieldType =
  | "text"
  | "email"
  | "rich_text"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "multi_select"
  | "number"
  | "date"
  | "time"
  | "url"
  | "media_upload"
  | "file_upload"
  | "tags";

const FIELD_TYPE_ALIASES: Readonly<Record<string, BlogFieldType>> = {
  text: "text",
  short_text: "text",
  text_input: "text",
  single_line: "text",
  string: "text",
  email: "email",
  email_address: "email",
  rich_text: "rich_text",
  richtext: "rich_text",
  rich_text_editor: "rich_text",
  formatted_text: "rich_text",
  html: "rich_text",
  wysiwyg: "rich_text",
  textarea: "textarea",
  long_text: "textarea",
  multiline_text: "textarea",
  paragraph: "textarea",
  select: "select",
  dropdown: "select",
  category: "select",
  radio: "radio",
  radio_group: "radio",
  single_choice: "radio",
  checkbox: "checkbox",
  toggle: "checkbox",
  boolean: "checkbox",
  multi_select: "multi_select",
  multiselect: "multi_select",
  checkbox_group: "multi_select",
  checkboxes: "multi_select",
  number: "number",
  numeric: "number",
  integer: "number",
  decimal: "number",
  date: "date",
  calendar_date: "date",
  time: "time",
  time_picker: "time",
  url: "url",
  uri: "url",
  link: "url",
  url_input: "url",
  reference_url: "url",
  media_upload: "media_upload",
  image: "media_upload",
  images: "media_upload",
  image_list: "media_upload",
  additional_images: "media_upload",
  image_uploader: "media_upload",
  gallery: "media_upload",
  file_upload: "file_upload",
  document: "file_upload",
  documents: "file_upload",
  attachment: "file_upload",
  attachments: "file_upload",
  supporting_document: "file_upload",
  document_uploader: "file_upload",
  tags: "tags",
  tag: "tags",
  tag_input: "tags",
  keywords: "tags",
};

/** Normalises stored backend aliases into one of the supported renderer types. */
export function normalizeBlogFieldType(type: string | null | undefined): BlogFieldType {
  const normalized = (type ?? "").trim().toLocaleLowerCase().replace(/[\s-]+/g, "_");
  return FIELD_TYPE_ALIASES[normalized] ?? "text";
}

/** One option as it appears in an authoring control and in a read-only view. */
export interface BlogFieldOption {
  readonly value: string;
  readonly label: string;
}

function readValidationValue(validation: BlogFormField["validation"], ...keys: string[]): unknown {
  if (!validation) return undefined;
  for (const key of keys) {
    const value: unknown = validation[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function parseOptionToken(token: string): BlogFieldOption | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  const separatorIndex = trimmed.indexOf("|");
  if (separatorIndex > 0) {
    const value = trimmed.slice(0, separatorIndex).trim();
    const label = trimmed.slice(separatorIndex + 1).trim();
    return value ? { value, label: label || value } : null;
  }
  return { value: trimmed, label: trimmed };
}

/** Accepts comma/newline strings and array-shaped options returned by older form versions. */
export function parseBlogFieldOptions(validation: BlogFormField["validation"]): BlogFieldOption[] {
  const raw: unknown = readValidationValue(validation, "options", "choices", "values");
  const tokens: string[] = [];
  const options: BlogFieldOption[] = [];
  const seen = new Set<string>();

  if (typeof raw === "string") {
    tokens.push(...raw.split(/[\n,]+/));
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") {
        tokens.push(item);
      } else if (typeof item === "object" && item !== null) {
        const record = item as Record<string, unknown>;
        const value = record.value ?? record.id ?? record.key;
        const label = record.label ?? record.name ?? record.title;
        if (typeof value === "string" || typeof value === "number") {
          const parsed = parseOptionToken(String(value));
          if (parsed) {
            options.push({ value: parsed.value, label: typeof label === "string" && label.trim() ? label.trim() : parsed.label });
          }
        }
      }
    }
  }

  for (const option of tokens.map(parseOptionToken)) {
    if (!option || seen.has(option.value)) continue;
    seen.add(option.value);
    options.push(option);
  }
  return options;
}

const GENERIC_BLOG_FIELD_DESCRIPTIONS: ReadonlySet<string> = new Set([
  "single line textual input for alphanumeric data",
  "enter text value",
  "formatted markdown and wysiwyg editor canvas",
  "enter formatted article content",
  "optional supporting context for the article",
  "add additional information",
  "select one option from a predefined list",
  "choose an option from dropdown",
  "choose exactly one option from a list",
  "choose one option",
  "select one or more tags",
  "select multiple values",
  "numeric value with optional range validation",
  "enter a number",
  "calendar date value",
  "choose a date",
  "time value",
  "choose a time",
  "optional link related to the article",
  "https://example.com",
  "optional images that support the article",
  "upload additional images",
  "upload a supporting document related to the post",
  "attach an optional document related to the post",
  "upload a supporting document",
  "add repeatable keyword tags for the article",
  "type a tag and press enter",
  "enter value",
  "enter text",
]);

function meaningfulBlogFieldText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const normalized = trimmed.toLocaleLowerCase().replace(/[.!?]+$/, "").replace(/\s+/g, " ");
  if (GENERIC_BLOG_FIELD_DESCRIPTIONS.has(normalized)) return null;
  return trimmed;
}

/**
 * Returns help text the author actually configured, omitting generated palette
 * descriptions that would otherwise appear under unrelated controls.
 */
export function resolveBlogFieldHelpText(field: Pick<BlogFormField, "help_text"> | null | undefined): string | null {
  return meaningfulBlogFieldText(field?.help_text);
}

/**
 * Returns a configured placeholder only when it is authored text rather than a
 * generated field description.
 */
export function resolveBlogFieldPlaceholder(
  field: Pick<BlogFormField, "placeholder"> | null | undefined,
): string | null {
  return meaningfulBlogFieldText(field?.placeholder);
}

/** Returns true when a section was explicitly configured as Enterprise Admin Only. */
export function isBlogAdminOnlySection(section: {
  readonly visibility_scope?: string | null;
  readonly type?: string | null;
} | null | undefined): boolean {
  return section?.visibility_scope === "admin_only" || section?.type === "admin_notes";
}

/** Returns true when a field is Enterprise Admin Only directly or through its section. */
export function isBlogAdminOnlyField(section: {
  readonly visibility_scope?: string | null;
  readonly type?: string | null;
} | null | undefined, field: { readonly visibility_scope?: string | null } | null | undefined): boolean {
  return isBlogAdminOnlySection(section) || field?.visibility_scope === "admin_only";
}

/** Audience used to decide whether Enterprise Admin Only content may be shown. */
export type BlogFieldAudience = "admin" | "customer";

/**
 * Removes admin-only and invisible form structure for customer-facing previews.
 * Admin consumers keep the configured structure so privileged values remain auditable.
 */
export function filterBlogFormSectionsForAudience(
  sections: readonly BlogFormSection[] | null | undefined,
  audience: BlogFieldAudience,
): BlogFormSection[] {
  const ordered = orderBlogFormSections(sections ?? []);
  if (audience === "admin") return ordered;
  return ordered
    .filter((section) => section.visible !== false && !isBlogAdminOnlySection(section))
    .map((section) => ({
      ...section,
      fields: (section.fields ?? []).filter(
        (field) =>
          field.visible !== false &&
          !isBlogSystemFieldKey(field.key) &&
          !isBlogAdminOnlyField(section, field),
      ),
    }));
}

/**
 * Selects the values safe for one audience using form visibility metadata.
 * Undeclared values are omitted from customer previews because they have no
 * trustworthy visibility declaration.
 */
export function filterBlogCustomFieldValuesForAudience(
  sections: readonly BlogFormSection[] | null | undefined,
  values: Record<string, BlogCustomFieldValue>,
  audience: BlogFieldAudience,
): Record<string, BlogCustomFieldValue> {
  if (audience === "admin") {
    return Object.fromEntries(
      Object.entries(values).filter(
        ([key, value]) => !isBlogSystemFieldKey(key) && !isEmptyValue(value),
      ),
    );
  }
  const allowedKeys = new Set(
    filterBlogFormSectionsForAudience(sections, "customer").flatMap((section) =>
      (section.fields ?? []).map((field) => field.key),
    ),
  );
  return Object.fromEntries(
    Object.entries(values).filter(
      ([key, value]) => allowedKeys.has(key) && !isEmptyValue(value),
    ),
  );
}

/** Root fields rendered by dedicated inputs; a configured key with this name is not a custom field. */
export const BLOG_SYSTEM_FIELD_KEYS: ReadonlySet<string> = new Set([
  "post_type",
  "title",
  "post_title_slug",
  "excerpt",
  "short_summary",
  "summary",
  "content",
  "article_content",
  "category",
  "category_id",
  "cover_image",
  "cover_image_url",
  "cover_image_file",
  "tags",
  "article_tags",
]);

/** Returns true for a root/custom-field key that must not be rendered as a custom control. */
export function isBlogSystemFieldKey(key: string): boolean {
  return BLOG_SYSTEM_FIELD_KEYS.has(key.replace(/^custom_fields\./, "").trim().toLocaleLowerCase());
}

/** Protected core sections are authored elsewhere and never appear as custom-field sections. */
export function isProtectedBlogFormSection(section: {
  readonly id?: string;
  readonly title?: string;
  readonly type?: string | null;
}): boolean {
  const title = (section.title ?? "").trim().toLocaleLowerCase();
  const type = (section.type ?? "").toLocaleLowerCase();
  return (
    section.id === "section-core" ||
    title === "main article details" ||
    type.includes("protected") ||
    type === "system"
  );
}

function orderedIndex(value: number | null | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Sorts fields by configured order while keeping a stable array-order tie-breaker. */
export function orderBlogFormFields(fields: readonly BlogFormField[]): BlogFormField[] {
  return fields
    .map((field, index) => ({ field, index }))
    .sort((left, right) => {
      const orderDifference = orderedIndex(left.field.order, left.index) - orderedIndex(right.field.order, right.index);
      return orderDifference || left.index - right.index;
    })
    .map(({ field }) => field);
}

/** Sorts sections and their fields by configured order. */
export function orderBlogFormSections(sections: readonly BlogFormSection[]): BlogFormSection[] {
  return sections
    .map((section, index) => ({
      section: { ...section, fields: orderBlogFormFields(section.fields ?? []) },
      index,
    }))
    .sort((left, right) => {
      const orderDifference = orderedIndex(left.section.order, left.index) - orderedIndex(right.section.order, right.index);
      return orderDifference || left.index - right.index;
    })
    .map(({ section }) => section);
}

/** Builds a readable label for custom values that have no declared form field. */
export function inferBlogFieldTypeFromKey(key: string): BlogFieldType {
  const normalized = key.replace(/^custom_fields\./, "").toLocaleLowerCase();
  if (normalized.includes("email")) return "email";
  if (normalized.includes("media_upload") || normalized.includes("image") || normalized.includes("gallery")) return "media_upload";
  if (normalized.includes("file_upload") || normalized.includes("document") || normalized.includes("attachment")) return "file_upload";
  if (normalized.includes("rich_text") || normalized.includes("richtext")) return "rich_text";
  if (normalized.includes("multi_select") || normalized.includes("multiselect")) return "multi_select";
  if (normalized.includes("textarea") || normalized.includes("long_text")) return "textarea";
  if (normalized.includes("radio")) return "radio";
  if (normalized.includes("select") || normalized.includes("dropdown")) return "select";
  if (normalized.includes("checkbox")) return "checkbox";
  if (normalized.includes("number")) return "number";
  if (normalized.includes("date")) return "date";
  if (normalized.includes("time")) return "time";
  if (normalized.includes("url") || normalized.includes("link")) return "url";
  if (normalized.includes("tag")) return "tags";
  return "text";
}

/** Generates a field for custom data no longer present in the active form definition. */
export function fallbackBlogFormFields(
  values: Record<string, BlogCustomFieldValue>,
  declaredKeys: ReadonlySet<string>,
): BlogFormField[] {
  return Object.keys(values)
    .filter((key) => !isBlogSystemFieldKey(key) && !declaredKeys.has(key))
    .map((key, index) => ({
      id: `fallback-${key}`,
      key,
      label: key
        .replace(/^custom_fields\./, "")
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (character) => character.toLocaleUpperCase()),
      type: inferBlogFieldTypeFromKey(key),
      required: false,
      visible: true,
      order: 1000 + index,
    }));
}

/**
 * Produces the ordered sections used by every read-only Blog view.
 * Invisible sections are omitted; admin-only sections remain visible to administrators.
 */
export function resolveBlogDetailSections(
  sections: readonly BlogFormSection[] | null | undefined,
  values: Record<string, BlogCustomFieldValue>,
): BlogFormSection[] {
  const configured = orderBlogFormSections(sections ?? []).filter(
    (section) => section.visible !== false,
  );
  const declaredKeys = new Set(configured.flatMap((section) => (section.fields ?? []).map((field) => field.key)));
  const fallbackFields = fallbackBlogFormFields(values, declaredKeys);
  if (fallbackFields.length === 0) return configured;
  return [
    ...configured,
    {
      id: "custom-fallback",
      title: "Additional information",
      description: null,
      type: null,
      order: Number.MAX_SAFE_INTEGER,
      visible: true,
      visibility_scope: null,
      fields: fallbackFields,
    },
  ];
}

/** Extracts media URLs from every string shape used by stored custom fields. */
export function blogMediaUrls(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => blogMediaUrls(item));
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === "object" && value !== null) {
    const url = (value as Record<string, unknown>).url;
    return typeof url === "string" && url.trim() ? [url.trim()] : [];
  }
  return [];
}

/** Returns a readable document filename from a stored asset URL. */
export function blogDocumentFileName(url: string): string {
  const path = url.split(/[?#]/, 1)[0] ?? url;
  const name = path.split("/").filter(Boolean).pop();
  if (!name) return url;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** Returns true if the URL points to localhost or a private network address (SSRF risk). */
export function isPrivateOrLocalhostUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local") || host.endsWith(".internal")) {
      return true;
    }
    if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host) || /^0\.0\.0\.0$/.test(host)) {
      return true;
    }
    if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Allows only local relative links and http(s) links with no embedded credentials. */
export function safeBlogExternalUrl(value: unknown): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return null;
  if (/^\/(?!\/)/.test(trimmed)) return trimmed;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function isEmptyValue(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
  );
}

function validationNumber(validation: BlogFormField["validation"], ...keys: string[]): number | null {
  const raw = readValidationValue(validation, ...keys);
  if (raw === undefined) return null;
  const parsed = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function validationString(validation: BlogFormField["validation"], ...keys: string[]): string | null {
  const raw = readValidationValue(validation, ...keys);
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function formatNumberValue(value: number, field: BlogFormField | undefined, locale: string): string {
  const validation = field?.validation;
  const currency = validationString(validation, "currency");
  const style = validationString(validation, "number_style", "format")?.toLocaleLowerCase();
  if (style === "percent") return new Intl.NumberFormat(locale, { style: "percent" }).format(value);
  if (style === "currency" && currency) {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
  }
  return new Intl.NumberFormat(locale).format(value);
}

/** Blog form dates use a stable, locale-independent dd-mm-yyyy presentation. */
function formatDateOnlyValue(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}-${month}-${year}`;
}

function formatTimeOnlyValue(value: string, locale: string): string {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return value;
  const parsed = new Date(Date.UTC(1970, 0, 1, hour, minute));
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(parsed);
}

export interface BlogFieldDisplayOptions {
  readonly locale?: string;
  readonly timeZone?: string;
}

/** Formats one custom value for a read-only view using Intl and configured option labels. */
export function formatBlogFieldValue(
  value: unknown,
  field?: BlogFormField | null,
  options: BlogFieldDisplayOptions = {},
): string {
  if (isEmptyValue(value)) return "";
  if (Array.isArray(value)) {
    return value.map((item) => formatBlogFieldValue(item, field, options)).filter(Boolean).join(", ");
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";

  const type = field ? normalizeBlogFieldType(field.type) : null;
  if (type === "media_upload" || type === "file_upload") {
    return blogMediaUrls(value).join(", ");
  }
  if (typeof value === "number") {
    return formatNumberValue(value, field ?? undefined, options.locale ?? "en-US");
  }

  const raw = String(value);
  if (type === "select" || type === "radio" || type === "multi_select") {
    const match = parseBlogFieldOptions(field?.validation ?? null).find((option) => option.value === raw);
    return match?.label ?? raw;
  }
  if (type === "date") return formatDateOnlyValue(raw);
  if (type === "time") return formatTimeOnlyValue(raw, options.locale ?? "en-US");
  if (type === "rich_text") return plainTextFromHtml(raw);
  return raw;
}

/** Returns a friendly, field-level validation error for authoring and submission. */
export function validateBlogFieldValue(field: BlogFormField, value: BlogCustomFieldValue | undefined): string | null {
  const label = field.label?.trim() || "This field";
  const type = normalizeBlogFieldType(field.type);
  const empty = isEmptyValue(value);

  if (field.required) {
    if (type === "checkbox" && value !== true && value !== "true") return `${label} must be checked.`;
    if (empty) return `${label} is required.`;
  }
  if (empty) return null;

  const validation = field.validation ?? null;
  const optionValues = parseBlogFieldOptions(validation).map((option) => option.value);

  if (type === "select" || type === "radio") {
    const raw = String(value);
    if (optionValues.length > 0 && !optionValues.includes(raw)) return `Choose a valid option for ${label}.`;
  }
  if (type === "multi_select" || type === "tags") {
    const selected = blogMediaUrls(value);
    if (optionValues.length > 0 && selected.some((item) => !optionValues.includes(item))) {
      return `Choose only listed options for ${label}.`;
    }
  }
  if (type === "email") {
    const raw = String(value).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return `${label} must be a valid email address.`;
  }
  if (type === "url") {
    if (!safeBlogExternalUrl(value)) return `${label} must be a valid http(s) link.`;
    const rawUrl = String(value).trim();
    if (isPrivateOrLocalhostUrl(rawUrl)) {
      return `${label}: Addresses on this computer or a private network are not allowed. Please enter a public web link.`;
    }
    const pattern = validationString(validation, "pattern");
    if (pattern) {
      try {
        if (!new RegExp(pattern).test(String(value))) return `${label} does not match the required format.`;
      } catch {
        // Form configuration validation rejects invalid patterns before authors see them.
      }
    }
  }
  if (type === "number") {
    const numeric = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(numeric)) return `${label} must be a number.`;
    const minimum = validationNumber(validation, "min", "minimum");
    const maximum = validationNumber(validation, "max", "maximum");
    const step = validationNumber(validation, "step");
    if (minimum !== null && numeric < minimum) return `${label} must be at least ${minimum}.`;
    if (maximum !== null && numeric > maximum) return `${label} must be at most ${maximum}.`;
    if (step !== null && step > 0 && minimum !== null && ((numeric - minimum) % step) !== 0) {
      return `${label} must follow the configured step of ${step}.`;
    }
  }
  if (type === "text" || type === "email" || type === "textarea" || type === "rich_text") {
    const raw = type === "rich_text" ? plainTextFromHtml(String(value)) : String(value);
    const minLength = validationNumber(validation, "min_length", "minLength");
    const maxLength = validationNumber(validation, "max_length", "maxLength");
    if (minLength !== null && raw.trim().length < minLength) return `${label} must be at least ${minLength} characters.`;
    if (maxLength !== null && raw.trim().length > maxLength) return `${label} must be at most ${maxLength} characters.`;
    const pattern = validationString(validation, "pattern");
    if (pattern) {
      try {
        if (!new RegExp(pattern).test(raw)) return `${label} does not match the required format.`;
      } catch {
        // Form configuration validation rejects invalid patterns before authors see them.
      }
    }
  }
  if (type === "date" || type === "time") {
    const raw = String(value);
    const minimum = validationString(validation, "min", "minimum");
    const maximum = validationString(validation, "max", "maximum");
    if (minimum && raw < minimum) return `${label} must be on or after ${minimum}.`;
    if (maximum && raw > maximum) return `${label} must be on or before ${maximum}.`;
  }
  return null;
}

/** Converts one editor value into the stored shape for its configured field type. */
export function serializeBlogCustomFieldValue(
  field: BlogFormField | undefined,
  value: BlogCustomFieldValue | undefined,
): BlogCustomFieldValue {
  if (!field || value === undefined) return value ?? null;
  const type = normalizeBlogFieldType(field.type);
  if (type === "number") {
    if (value === "" || value === null) return null;
    const numeric = typeof value === "number" ? value : Number(value);
    return Number.isFinite(numeric) ? numeric : value;
  }
  if (type === "checkbox") return value === true || value === "true";
  if (type === "multi_select" || type === "tags") return blogMediaUrls(value);
  if (type === "media_upload" || type === "file_upload") {
    const urls = blogMediaUrls(value);
    return urls.length > 1 ? urls : urls[0] ?? "";
  }
  return value;
}

/** Applies type-aware serialization to all custom-field editor values. */
export function serializeBlogCustomFieldValues(
  values: Record<string, BlogCustomFieldValue>,
  fields: readonly BlogFormField[],
): Record<string, BlogCustomFieldValue> {
  const fieldByKey = new Map(fields.map((field) => [field.key, field]));
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, serializeBlogCustomFieldValue(fieldByKey.get(key), value)]),
  );
}

/**
 * Validates every visible, declared custom field once for both portals.
 * Keys are field keys so either renderer can show the message beside its control.
 */
export function validateBlogCustomFieldValues(
  sections: readonly BlogFormSection[] | null | undefined,
  values: Record<string, BlogCustomFieldValue>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const section of orderBlogFormSections(sections ?? [])) {
    if (section.visible === false) continue;
    for (const field of section.fields ?? []) {
      if (field.visible === false || isBlogSystemFieldKey(field.key)) continue;
      const message = validateBlogFieldValue(field, values[field.key]);
      if (message) errors[field.key] = message;
    }
  }
  return errors;
}
