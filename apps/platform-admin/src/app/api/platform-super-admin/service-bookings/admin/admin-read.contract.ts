const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function validateSingleQueryKey(searchParams: URLSearchParams, allowed: ReadonlySet<string>): string | null {
  for (const key of searchParams.keys()) {
    if (!allowed.has(key)) return `Unsupported Service Booking query parameter: ${key}.`;
    if (searchParams.getAll(key).length > 1) return `Service Booking query parameter ${key} must be provided once.`;
  }
  return null;
}

function validateDate(value: string | null, key: string): string | null {
  return value !== null && !DATE_PATTERN.test(value) ? `Invalid ${key}; expected YYYY-MM-DD.` : null;
}

/** Validates the documented summary query without assuming its missing response schema. */
export function validateAdminServiceBookingSummaryQuery(searchParams: URLSearchParams): string | null {
  const keyError = validateSingleQueryKey(searchParams, new Set(["enterprise_id", "date_from", "date_to"]));
  if (keyError) return keyError;
  const enterpriseId = searchParams.get("enterprise_id");
  if (enterpriseId !== null && !UUID_PATTERN.test(enterpriseId)) return "Invalid enterprise_id.";
  return validateDate(searchParams.get("date_from"), "date_from") || validateDate(searchParams.get("date_to"), "date_to");
}

/** Validates the documented bulk service ID query without inferring its response shape. */
export function validateAdminServiceCountsQuery(searchParams: URLSearchParams): string | null {
  const keyError = validateSingleQueryKey(searchParams, new Set(["service_ids"]));
  if (keyError) return keyError;
  const serviceIds = searchParams.get("service_ids");
  if (!serviceIds) return "service_ids is required.";
  if (serviceIds.length > 8000) return "service_ids is too long.";
  const ids = serviceIds.split(",").map((value) => value.trim()).filter(Boolean);
  if (ids.length === 0 || ids.length > 200) return "service_ids must contain between 1 and 200 IDs.";
  return null;
}
