const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const ADMIN_SERVICE_BOOKING_QUERY_KEYS = new Set([
  "enterprise_id", "service_id", "provider_id", "status", "stage", "payment_status", "refund_status",
  "source", "delivery_mode", "q", "date_from", "date_to", "when", "page", "page_size",
]);
const STAGE_VALUES = new Set(["pending_payment", "legacy_pending_approval", "confirmed", "in_progress", "completed", "cancellation_requested", "cancelled", "no_show", "expired"]);
const PAYMENT_STATUS_VALUES = new Set(["not_required", "unpaid", "paid", "refunded", "partially_refunded"]);
const REFUND_STATUS_VALUES = new Set(["pending", "processing", "completed", "failed"]);
const SOURCE_VALUES = new Set(["customer", "manual"]);
const DELIVERY_MODE_VALUES = new Set(["in_person", "virtual", "hybrid"]);
const WHEN_VALUES = new Set(["upcoming", "past", "all"]);

/** Builds the only Service Booking path exposed to the Super Admin browser client. */
export function buildAdminServiceBookingsUpstreamPath(): string {
  return "/api/v1/service-bookings/admin";
}

function isPositiveInteger(value: string, maximum?: number): boolean {
  if (!/^[1-9]\d*$/.test(value)) return false;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && (maximum === undefined || parsed <= maximum);
}

function isAllowedEnum(value: string | null, allowed: ReadonlySet<string>): boolean {
  return value === null || allowed.has(value);
}

/** Returns a client-safe error when the list query is outside the Swagger contract. */
export function validateAdminServiceBookingsQuery(searchParams: URLSearchParams): string | null {
  for (const key of searchParams.keys()) {
    if (!ADMIN_SERVICE_BOOKING_QUERY_KEYS.has(key)) return `Unsupported Service Booking query parameter: ${key}.`;
    if (searchParams.getAll(key).length > 1) return `Service Booking query parameter ${key} must be provided once.`;
  }
  for (const key of ["enterprise_id", "service_id", "provider_id"]) {
    const value = searchParams.get(key);
    if (value !== null && !UUID_PATTERN.test(value)) return `Invalid ${key}.`;
  }
  if (!isAllowedEnum(searchParams.get("stage"), STAGE_VALUES)) return "Invalid Service Booking stage.";
  if (!isAllowedEnum(searchParams.get("payment_status"), PAYMENT_STATUS_VALUES)) return "Invalid payment status.";
  if (!isAllowedEnum(searchParams.get("refund_status"), REFUND_STATUS_VALUES)) return "Invalid refund status.";
  if (!isAllowedEnum(searchParams.get("source"), SOURCE_VALUES)) return "Invalid Service Booking source.";
  if (!isAllowedEnum(searchParams.get("delivery_mode"), DELIVERY_MODE_VALUES)) return "Invalid delivery mode.";
  if (!isAllowedEnum(searchParams.get("when"), WHEN_VALUES)) return "Invalid Service Booking time filter.";
  const query = searchParams.get("q");
  if (query !== null && query.length > 200) return "Service Booking search is too long.";
  for (const key of ["date_from", "date_to"]) {
    const value = searchParams.get(key);
    if (value !== null && !DATE_PATTERN.test(value)) return `Invalid ${key}; expected YYYY-MM-DD.`;
  }
  const page = searchParams.get("page");
  if (page !== null && !isPositiveInteger(page)) return "Invalid Service Booking page.";
  const pageSize = searchParams.get("page_size");
  if (pageSize !== null && !isPositiveInteger(pageSize, 100)) return "Invalid Service Booking page size.";
  return null;
}
