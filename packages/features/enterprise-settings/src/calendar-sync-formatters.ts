const EXPLICIT_TIME_ZONE_PATTERN = /(?:Z|[+-]\d{2}:?\d{2})$/i;

function parseEnterpriseSettingsTimestamp(value: string): Date {
  const normalizedValue = value.trim();
  const valueWithTimeZone = EXPLICIT_TIME_ZONE_PATTERN.test(normalizedValue)
    ? normalizedValue
    : `${normalizedValue}Z`;

  return new Date(valueWithTimeZone);
}

/**
 * Formats an Enterprise Settings timestamp in the browser's timezone.
 *
 * Enterprise Settings API timestamps without an explicit timezone are UTC.
 * Explicit `Z` and numeric offsets are preserved so the instant is not
 * converted twice. When `displayTimeZone` is omitted, Intl uses the browser's
 * configured timezone; the optional override keeps conversion tests
 * deterministic.
 */
export function formatEnterpriseSettingsTimestamp(
  value: string | null | undefined,
  displayTimeZone?: string,
): string {
  if (!value?.trim()) return "Not provided";

  const date = parseEnterpriseSettingsTimestamp(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      ...(displayTimeZone ? { timeZone: displayTimeZone } : {}),
    }).format(date);
}

/** Formats a Calendar Sync timestamp using the shared Enterprise Settings formatter. */
export function formatCalendarSyncTimestamp(
  value: string | null | undefined,
  displayTimeZone?: string,
): string {
  return formatEnterpriseSettingsTimestamp(value, displayTimeZone);
}
