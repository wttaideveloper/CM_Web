export type EventFieldDisplayOption = string | { value: string; label: string };

export type EventFieldDisplayMetadata = {
  renderer?: string | null;
  value_type?: string | null;
  options?: readonly EventFieldDisplayOption[] | null;
};

export type EventFieldDisplayLabels = {
  missing: string;
  yes: string;
  no: string;
  unavailable: string;
  linkAvailable: string;
};

const CHOICE_RENDERERS = new Set([
  "select",
  "dropdown",
  "radio",
  "radio_group",
  "multi_select",
  "multiselect",
  "checkbox_group",
]);
const MULTI_CHOICE_RENDERERS = new Set(["multi_select", "multiselect", "checkbox_group"]);
const NUMERIC_TYPES = new Set([
  "number",
  "numeric",
  "integer",
  "decimal",
  "float",
  "number_input",
  "numeric_input",
]);
const DATE_TYPES = new Set(["date", "date_input", "date_picker"]);
const TIME_TYPES = new Set(["time", "time_input", "time_picker"]);
const DATE_TIME_TYPES = new Set([
  "datetime",
  "date_time",
  "datetime_local",
  "timestamp",
]);

/**
 * Parses JSON-encoded structured values without changing ordinary user-entered text.
 */
export function parseEventFieldValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return value;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return value;
  }
}

/**
 * Converts coded field values such as `in_person` into readable labels.
 */
export function humanizeEventFieldCode(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/**
 * Formats saved configured-field values for a read-only Event detail view.
 */
export function formatEventFieldValue(
  input: unknown,
  metadata: EventFieldDisplayMetadata,
  labels: EventFieldDisplayLabels,
  locale?: string,
  timeZone?: string | null,
): string {
  const value = parseEventFieldValue(input);
  if (value === null || value === undefined || value === "") return labels.missing;
  if (typeof value === "boolean") return value ? labels.yes : labels.no;

  const renderer = normalizeType(metadata.renderer);
  const valueType = normalizeType(metadata.value_type);
  if (CHOICE_RENDERERS.has(renderer)) {
    const values = choiceValues(value, MULTI_CHOICE_RENDERERS.has(renderer));
    return values.length
      ? values.map((item) => choiceLabel(item, metadata.options)).join(", ")
      : labels.missing;
  }

  if (typeof value === "string" && isDateOrTimeType(renderer, valueType)) {
    return formatDateOrTime(value, renderer, valueType, labels, locale, timeZone);
  }

  if (NUMERIC_TYPES.has(renderer) || NUMERIC_TYPES.has(valueType)) {
    const numeric = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(numeric)) return labels.unavailable;
    try {
      return new Intl.NumberFormat(locale).format(numeric);
    } catch {
      return new Intl.NumberFormat().format(numeric);
    }
  }

  if (Array.isArray(value)) {
    const displayValues = value.map((item) => readableValue(item, labels)).filter(Boolean);
    return displayValues.length ? displayValues.join(", ") : labels.missing;
  }

  if (typeof value === "object") return readableRecord(value, labels);
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return labels.unavailable;
}

function normalizeType(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function choiceValues(value: unknown, isMultiple: boolean): unknown[] {
  if (Array.isArray(value)) return value;
  if (isMultiple && typeof value === "string" && value.includes(",")) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [value];
}

function choiceLabel(
  value: unknown,
  options: readonly EventFieldDisplayOption[] | null | undefined,
): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const selected = String(value).trim();
  if (!selected) return "";
  const match = options?.find((option) => {
    const optionValue = typeof option === "string" ? option : option.value;
    const optionLabel = typeof option === "string" ? option : option.label;
    return (
      optionValue.toLowerCase() === selected.toLowerCase() ||
      optionLabel.toLowerCase() === selected.toLowerCase()
    );
  });
  if (match) return typeof match === "string" ? match : match.label;
  return /^[a-z0-9]+$/i.test(selected) || /^[a-z0-9]+(?:[_-][a-z0-9]+)+$/i.test(selected)
    ? humanizeEventFieldCode(selected)
    : selected;
}

function isDateOrTimeType(renderer: string, valueType: string): boolean {
  return [renderer, valueType].some((type) =>
    DATE_TYPES.has(type) || TIME_TYPES.has(type) || DATE_TIME_TYPES.has(type),
  );
}

function formatDateOrTime(
  value: string,
  renderer: string,
  valueType: string,
  labels: EventFieldDisplayLabels,
  locale?: string,
  timeZone?: string | null,
): string {
  const kind = [renderer, valueType].find((type) =>
    DATE_TYPES.has(type) || TIME_TYPES.has(type) || DATE_TIME_TYPES.has(type),
  );
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const timeOnly = /^([01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value);
  const localDateTime =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(
      value,
    );
  try {
    if ((kind && DATE_TYPES.has(kind) || dateOnly) && dateOnly) {
      const date = new Date(`${value}T00:00:00Z`);
      if (!Number.isFinite(date.getTime())) return labels.unavailable;
      return formatDate(date, locale, "UTC");
    }
    if ((kind && TIME_TYPES.has(kind) || timeOnly) && timeOnly) {
      const [hour, minute, second = 0] = value.split(":").map(Number);
      return formatTime(new Date(Date.UTC(2000, 0, 1, hour, minute, second)), locale);
    }
    if (localDateTime) {
      const date = new Date(
        Date.UTC(
          Number(localDateTime[1]),
          Number(localDateTime[2]) - 1,
          Number(localDateTime[3]),
          Number(localDateTime[4]),
          Number(localDateTime[5]),
          Number(localDateTime[6] ?? "0"),
        ),
      );
      return kind && DATE_TYPES.has(kind)
        ? formatDate(date, locale, "UTC")
        : kind && TIME_TYPES.has(kind)
          ? formatTime(date, locale)
          : formatDateTime(date, locale, "UTC");
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return labels.unavailable;
    if (kind && DATE_TYPES.has(kind)) return formatDate(date, locale, timeZone || undefined);
    if (kind && TIME_TYPES.has(kind)) return formatTime(date, locale, timeZone || undefined);
    return formatDateTime(date, locale, timeZone || undefined);
  } catch {
    return labels.unavailable;
  }
}

function formatDate(date: Date, locale?: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone,
  }).format(date);
}

function formatTime(date: Date, locale?: string, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat(locale, {
    timeStyle: "short",
    timeZone,
  }).format(date);
}

function formatDateTime(date: Date, locale?: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

function readableValue(
  value: unknown,
  labels: EventFieldDisplayLabels,
): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "boolean") return value ? labels.yes : labels.no;
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "object") return readableRecord(value, labels, false);
  return "";
}

function readableRecord(
  value: object,
  labels: EventFieldDisplayLabels,
  useUnavailable = true,
): string {
  const record = value as Record<string, unknown>;
  const preferredKeys = ["label", "name", "title", "value", "description", "address", "city"];
  const parts = preferredKeys
    .map((key) => record[key])
    .filter((part) => typeof part === "string" || typeof part === "number")
    .map(String)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length) return [...new Set(parts)].join(", ");
  if (record.url || record.href) return labels.linkAvailable;
  return useUnavailable ? labels.unavailable : "";
}
