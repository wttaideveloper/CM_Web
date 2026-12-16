import { authenticatedFetch } from "@ihp/auth";

export type PlatformAdminServiceBookingStatus = "pending" | "confirmed" | "in_progress" | "completed" | "cancellation_requested" | "cancelled" | "no_show" | "expired";
export type PlatformAdminServiceBookingStage = "pending_payment" | "legacy_pending_approval" | "confirmed" | "in_progress" | "completed" | "cancellation_requested" | "cancelled" | "no_show" | "expired";
export type PlatformAdminPaymentStatus = "not_required" | "unpaid" | "paid" | "refunded" | "partially_refunded";
export type PlatformAdminRefundStatus = "pending" | "processing" | "completed" | "failed";
export type PlatformAdminBookingSource = "customer" | "manual";
export type PlatformAdminDeliveryMode = "in_person" | "virtual" | "hybrid";

export type PlatformAdminCustomerInfo = { user_id: string | null; name: string | null; email: string | null; phone: string | null };

export type PlatformAdminServiceBookingListItem = {
  id: string;
  reference: string | null;
  status: PlatformAdminServiceBookingStatus;
  stage: PlatformAdminServiceBookingStage;
  source: PlatformAdminBookingSource;
  payment_status: PlatformAdminPaymentStatus;
  refund_status: PlatformAdminRefundStatus | null;
  service_id: string;
  service_name: string;
  provider_id: string | null;
  provider_name: string | null;
  enterprise_id: string;
  enterprise_name: string | null;
  delivery_mode: PlatformAdminDeliveryMode;
  starts_at: string;
  ends_at: string;
  timezone: string;
  participants: number;
  amount: number;
  currency: string | null;
  can_cancel: boolean;
  cancel_mode: "instant" | "request" | null;
  can_reschedule: boolean;
  can_join: boolean;
  can_check_in: boolean;
  customer: PlatformAdminCustomerInfo;
  created_at: string | null;
};

export type PlatformAdminServiceBookingListResponse = { items: PlatformAdminServiceBookingListItem[]; total: number; page: number; page_size: number };

export type PlatformAdminCountMap = Record<string, number>;

export type PlatformAdminServiceBookingSummary = {
  total: number;
  by_stage: PlatformAdminCountMap;
  refunds: PlatformAdminCountMap;
  exceptions: PlatformAdminCountMap;
};

export type PlatformAdminServiceBookingCount = {
  service_id: string;
  total: number;
  by_stage: PlatformAdminCountMap;
};

export type PlatformAdminServiceBookingCountsResponse = {
  items: PlatformAdminServiceBookingCount[];
};

export type PlatformAdminServiceBookingHistoryItem = {
  action: string;
  from_status: string | null;
  to_status: string | null;
  actor_role: string | null;
  actor_name: string | null;
  reason: string | null;
  at: string | null;
};

export type PlatformAdminServiceBookingDetail = PlatformAdminServiceBookingListItem & {
  duration_minutes: number | null;
  venue: Record<string, unknown> | null;
  /** Sensitive meeting credentials are removed during normalization. */
  meeting: Record<string, unknown> | null;
  payment_id: string | null;
  refund_amount: number | null;
  cancellation: Record<string, unknown> | null;
  cancellation_policy: string | null;
  cancellation_policy_summary: string | null;
  hold_expires_at: string | null;
  notes: string | null;
  allowed_statuses: string[] | null;
  created_by_role: string | null;
  history?: PlatformAdminServiceBookingHistoryItem[];
};

export type PlatformAdminServiceBookingSummaryQuery = {
  enterprise_id?: string;
  date_from?: string;
  date_to?: string;
};

export type PlatformAdminServiceBookingListQuery = {
  enterprise_id?: string; service_id?: string; provider_id?: string; status?: string; stage?: PlatformAdminServiceBookingStage;
  payment_status?: PlatformAdminPaymentStatus; refund_status?: PlatformAdminRefundStatus; source?: PlatformAdminBookingSource;
  delivery_mode?: PlatformAdminDeliveryMode; q?: string; date_from?: string; date_to?: string;
  when?: "upcoming" | "past" | "all"; page?: number; page_size?: number;
};

const ADMIN_SERVICE_BOOKINGS_API_PATH = "/api/platform-super-admin/service-bookings/admin";
const STATUS_VALUES = new Set<PlatformAdminServiceBookingStatus>(["pending", "confirmed", "in_progress", "completed", "cancellation_requested", "cancelled", "no_show", "expired"]);
const STAGE_VALUES = new Set<PlatformAdminServiceBookingStage>(["pending_payment", "legacy_pending_approval", "confirmed", "in_progress", "completed", "cancellation_requested", "cancelled", "no_show", "expired"]);
const PAYMENT_VALUES = new Set<PlatformAdminPaymentStatus>(["not_required", "unpaid", "paid", "refunded", "partially_refunded"]);
const REFUND_VALUES = new Set<PlatformAdminRefundStatus>(["pending", "processing", "completed", "failed"]);
const SOURCE_VALUES = new Set<PlatformAdminBookingSource>(["customer", "manual"]);
const DELIVERY_VALUES = new Set<PlatformAdminDeliveryMode>(["in_person", "virtual", "hybrid"]);
const ADMIN_SERVICE_BOOKING_SUMMARY_API_PATH = "/api/platform-super-admin/service-bookings/admin/summary";
const ADMIN_SERVICE_BOOKING_COUNTS_API_PATH = "/api/platform-super-admin/service-bookings/admin/service-counts";
const ADMIN_SERVICE_BOOKING_DETAIL_API_PATH = "/api/platform-super-admin/service-bookings";

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function isString(value: unknown): value is string { return typeof value === "string"; }
function isNullableString(value: unknown): value is string | null | undefined { return value === undefined || value === null || typeof value === "string"; }
function isInteger(value: unknown): value is number { return typeof value === "number" && Number.isInteger(value); }
function isFiniteNumber(value: unknown): value is number { return typeof value === "number" && Number.isFinite(value); }
function isUuid(value: unknown): value is string { return isString(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function readNullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (!isNullableString(value)) throw new Error(`The Super Admin Service Booking response field ${key} is malformed.`);
  return value ?? null;
}
function readNullableUuid(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (!isUuid(value)) throw new Error(`The Super Admin Service Booking response field ${key} is malformed.`);
  return value;
}
function readEnum<T extends string>(value: unknown, values: ReadonlySet<T>, message: string): T {
  if (typeof value !== "string" || !values.has(value as T)) throw new Error(message);
  return value as T;
}
function normalizeCustomer(value: unknown): PlatformAdminCustomerInfo {
  if (!isRecord(value)) throw new Error("The Super Admin Service Booking customer is malformed.");
  return { user_id: readNullableUuid(value, "user_id"), name: readNullableString(value, "name"), email: readNullableString(value, "email"), phone: readNullableString(value, "phone") };
}

function normalizeCountMap(value: unknown, fieldName: string): PlatformAdminCountMap {
  if (!isRecord(value)) throw new Error(`The Super Admin Service Booking ${fieldName} mapping is malformed.`);
  const entries = Object.entries(value).map(([key, count]) => {
    if (!isInteger(count) || count < 0) throw new Error(`The Super Admin Service Booking ${fieldName} count is malformed.`);
    return [key, count] as const;
  });
  return Object.fromEntries(entries);
}

const SENSITIVE_MEETING_KEYS = new Set(["url", "meeting_url", "join_url", "passcode", "password", "access_code", "token", "secret"]);

function sanitizeSensitiveRecord(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).flatMap(([key, entry]) => {
    if (SENSITIVE_MEETING_KEYS.has(key.toLowerCase())) return [];
    if (isRecord(entry)) return [[key, sanitizeSensitiveRecord(entry)]];
    if (Array.isArray(entry)) return [[key, entry.map((item) => isRecord(item) ? sanitizeSensitiveRecord(item) : item)]];
    return [[key, entry]];
  }));
}

function readOptionalRecord(record: Record<string, unknown>, key: string, sanitize = false): Record<string, unknown> | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (!isRecord(value)) throw new Error(`The Super Admin Service Booking response field ${key} is malformed.`);
  return sanitize ? sanitizeSensitiveRecord(value) : value;
}

function readOptionalNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (!isFiniteNumber(value)) throw new Error(`The Super Admin Service Booking response field ${key} is malformed.`);
  return value;
}

function readOptionalInteger(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (!isInteger(value) || value < 0) throw new Error(`The Super Admin Service Booking response field ${key} is malformed.`);
  return value;
}

function normalizeHistory(value: unknown): PlatformAdminServiceBookingHistoryItem[] {
  if (!Array.isArray(value)) throw new Error("The Super Admin Service Booking history response is malformed.");
  return value.map((entry) => {
    if (!isRecord(entry) || !isString(entry.action)) throw new Error("The Super Admin Service Booking history contains a malformed item.");
    return {
      action: entry.action,
      from_status: readNullableString(entry, "from_status"),
      to_status: readNullableString(entry, "to_status"),
      actor_role: readNullableString(entry, "actor_role"),
      actor_name: readNullableString(entry, "actor_name"),
      reason: readNullableString(entry, "reason"),
      at: readNullableString(entry, "at"),
    };
  });
}

/** Validates the complete Swagger BookingListItem without discarding malformed records. */
export function normalizePlatformAdminServiceBookingListItem(value: unknown): PlatformAdminServiceBookingListItem {
  if (!isRecord(value)) throw new Error("The Super Admin Service Booking response contains a malformed item.");
  if (!isUuid(value.id) || !isUuid(value.service_id) || !isUuid(value.enterprise_id) || !isString(value.service_name) || !isString(value.starts_at) || !isString(value.ends_at) || !isString(value.timezone) || !isInteger(value.participants) || !isFiniteNumber(value.amount) || typeof value.can_cancel !== "boolean" || typeof value.can_reschedule !== "boolean" || typeof value.can_join !== "boolean" || typeof value.can_check_in !== "boolean" || !isRecord(value.customer)) {
    throw new Error("The Super Admin Service Booking response contains a malformed item.");
  }
  const cancelMode = value.cancel_mode;
  if (cancelMode !== undefined && cancelMode !== null && cancelMode !== "instant" && cancelMode !== "request") throw new Error("The Super Admin Service Booking cancel mode is malformed.");
  return {
    id: value.id,
    reference: readNullableString(value, "reference"),
    status: readEnum(value.status, STATUS_VALUES, "The Super Admin Service Booking status is malformed."),
    stage: readEnum(value.stage, STAGE_VALUES, "The Super Admin Service Booking stage is malformed."),
    source: readEnum(value.source, SOURCE_VALUES, "The Super Admin Service Booking source is malformed."),
    payment_status: readEnum(value.payment_status, PAYMENT_VALUES, "The Super Admin Service Booking payment status is malformed."),
    refund_status: value.refund_status === null || value.refund_status === undefined ? null : readEnum(value.refund_status, REFUND_VALUES, "The Super Admin Service Booking refund status is malformed."),
    service_id: value.service_id,
    service_name: value.service_name,
    provider_id: readNullableUuid(value, "provider_id"),
    provider_name: readNullableString(value, "provider_name"),
    enterprise_id: value.enterprise_id,
    enterprise_name: readNullableString(value, "enterprise_name"),
    delivery_mode: readEnum(value.delivery_mode, DELIVERY_VALUES, "The Super Admin Service Booking delivery mode is malformed."),
    starts_at: value.starts_at,
    ends_at: value.ends_at,
    timezone: value.timezone,
    participants: value.participants,
    amount: value.amount,
    currency: readNullableString(value, "currency"),
    can_cancel: value.can_cancel,
    cancel_mode: cancelMode ?? null,
    can_reschedule: value.can_reschedule,
    can_join: value.can_join,
    can_check_in: value.can_check_in,
    customer: normalizeCustomer(value.customer),
    created_at: readNullableString(value, "created_at"),
  };
}

/** Validates the documented admin list envelope and preserves backend pagination totals. */
export function normalizePlatformAdminServiceBookingListResponse(value: unknown): PlatformAdminServiceBookingListResponse {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error("The Super Admin Service Booking response is malformed.");
  if (!isInteger(value.total) || value.total < 0 || !isInteger(value.page) || value.page < 1 || !isInteger(value.page_size) || value.page_size < 1) throw new Error("The Super Admin Service Booking pagination metadata is malformed.");
  return { items: value.items.map(normalizePlatformAdminServiceBookingListItem), total: value.total, page: value.page, page_size: value.page_size };
}

/** Validates the verified summary envelope while preserving future dynamic mapping keys. */
export function normalizePlatformAdminServiceBookingSummary(value: unknown): PlatformAdminServiceBookingSummary {
  if (!isRecord(value) || !isInteger(value.total) || value.total < 0 || !Object.prototype.hasOwnProperty.call(value, "by_stage") || !Object.prototype.hasOwnProperty.call(value, "refunds") || !Object.prototype.hasOwnProperty.call(value, "exceptions")) {
    throw new Error("The Super Admin Service Booking summary response is malformed.");
  }
  return {
    total: value.total,
    by_stage: normalizeCountMap(value.by_stage, "stage"),
    refunds: normalizeCountMap(value.refunds, "refund"),
    exceptions: normalizeCountMap(value.exceptions, "exception"),
  };
}

/** Validates bulk per-Service counts and rejects duplicate Service IDs. */
export function normalizePlatformAdminServiceBookingCounts(value: unknown): PlatformAdminServiceBookingCountsResponse {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error("The Super Admin Service Booking counts response is malformed.");
  const seen = new Set<string>();
  const items = value.items.map((item) => {
    if (!isRecord(item) || !isUuid(item.service_id) || !isInteger(item.total) || item.total < 0 || !Object.prototype.hasOwnProperty.call(item, "by_stage")) {
      throw new Error("The Super Admin Service Booking counts response contains a malformed item.");
    }
    if (seen.has(item.service_id)) throw new Error("The Super Admin Service Booking counts response contains a duplicate Service ID.");
    seen.add(item.service_id);
    return { service_id: item.service_id, total: item.total, by_stage: normalizeCountMap(item.by_stage, "stage") };
  });
  return { items };
}

/** Normalizes the verified Super Admin detail response without exposing meeting credentials. */
export function normalizePlatformAdminServiceBookingDetail(value: unknown): PlatformAdminServiceBookingDetail {
  if (!isRecord(value)) throw new Error("The Super Admin Service Booking detail response is malformed.");
  const listItem = normalizePlatformAdminServiceBookingListItem(value);
  const history = value.history === undefined || value.history === null ? undefined : normalizeHistory(value.history);
  const allowedStatuses = value.allowed_statuses;
  if (allowedStatuses !== undefined && allowedStatuses !== null && (!Array.isArray(allowedStatuses) || !allowedStatuses.every(isString))) {
    throw new Error("The Super Admin Service Booking allowed statuses are malformed.");
  }
  return {
    ...listItem,
    duration_minutes: readOptionalInteger(value, "duration_minutes"),
    venue: readOptionalRecord(value, "venue"),
    meeting: readOptionalRecord(value, "meeting", true),
    payment_id: readNullableString(value, "payment_id"),
    refund_amount: readOptionalNumber(value, "refund_amount"),
    cancellation: readOptionalRecord(value, "cancellation"),
    cancellation_policy: readNullableString(value, "cancellation_policy"),
    cancellation_policy_summary: readNullableString(value, "cancellation_policy_summary"),
    hold_expires_at: readNullableString(value, "hold_expires_at"),
    notes: readNullableString(value, "notes"),
    allowed_statuses: allowedStatuses === undefined || allowedStatuses === null ? null : allowedStatuses,
    created_by_role: readNullableString(value, "created_by_role"),
    ...(history !== undefined ? { history } : {}),
  };
}

/** Normalizes the verified history array; the backend order is preserved. */
export function normalizePlatformAdminServiceBookingHistory(value: unknown): PlatformAdminServiceBookingHistoryItem[] {
  return normalizeHistory(value);
}

function appendQueryValue(query: URLSearchParams, name: string, value: string | number | undefined) { if (value !== undefined && value !== "") query.set(name, String(value)); }

/** Serializes only the query parameters documented for the Super Admin list endpoint. */
export function buildPlatformAdminServiceBookingsUrl(queryParams: PlatformAdminServiceBookingListQuery = {}): string {
  const query = new URLSearchParams();
  for (const key of ["enterprise_id", "service_id", "provider_id", "status", "stage", "payment_status", "refund_status", "source", "delivery_mode", "date_from", "date_to", "when"] as const) appendQueryValue(query, key, queryParams[key]);
  appendQueryValue(query, "q", queryParams.q?.trim());
  appendQueryValue(query, "page", queryParams.page);
  appendQueryValue(query, "page_size", queryParams.page_size);
  const search = query.toString();
  return search ? `${ADMIN_SERVICE_BOOKINGS_API_PATH}?${search}` : ADMIN_SERVICE_BOOKINGS_API_PATH;
}

/** Serializes only the verified summary filters. */
export function buildPlatformAdminServiceBookingSummaryUrl(queryParams: PlatformAdminServiceBookingSummaryQuery = {}): string {
  const query = new URLSearchParams();
  appendQueryValue(query, "enterprise_id", queryParams.enterprise_id);
  appendQueryValue(query, "date_from", queryParams.date_from);
  appendQueryValue(query, "date_to", queryParams.date_to);
  const search = query.toString();
  return search ? `${ADMIN_SERVICE_BOOKING_SUMMARY_API_PATH}?${search}` : ADMIN_SERVICE_BOOKING_SUMMARY_API_PATH;
}

/** Serializes a validated, batched set of Service UUIDs for the counts endpoint. */
export function buildPlatformAdminServiceBookingCountsUrl(serviceIds: readonly string[]): string {
  if (serviceIds.length === 0 || serviceIds.length > 200) throw new Error("Service counts require between 1 and 200 Service IDs.");
  const uniqueIds = new Set<string>();
  for (const serviceId of serviceIds) {
    if (!isUuid(serviceId)) throw new Error("Service counts require valid Service UUIDs.");
    if (uniqueIds.has(serviceId)) throw new Error("Service counts do not accept duplicate Service IDs.");
    uniqueIds.add(serviceId);
  }
  const value = [...uniqueIds].join(",");
  if (value.length > 8000) throw new Error("Service counts request is too long.");
  return `${ADMIN_SERVICE_BOOKING_COUNTS_API_PATH}?${new URLSearchParams({ service_ids: value }).toString()}`;
}

/** Builds the strictly scoped Super Admin detail path. */
export function buildPlatformAdminServiceBookingDetailUrl(bookingId: string): string {
  if (!isUuid(bookingId)) throw new Error("A valid Service Booking ID is required.");
  return `${ADMIN_SERVICE_BOOKING_DETAIL_API_PATH}/${encodeURIComponent(bookingId)}`;
}

/** Builds the strictly scoped Super Admin history path. */
export function buildPlatformAdminServiceBookingHistoryUrl(bookingId: string): string {
  return `${buildPlatformAdminServiceBookingDetailUrl(bookingId)}/history`;
}

export class PlatformServiceBookingApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) { super(message); this.name = "PlatformServiceBookingApiError"; this.status = status; }
}
async function readApiError(response: Response): Promise<PlatformServiceBookingApiError> {
  const body = await response.json().catch(() => null) as unknown;
  const detail = isRecord(body) && typeof body.detail === "string" ? body.detail : null;
  return new PlatformServiceBookingApiError(detail || `Unable to load Service Bookings (HTTP ${response.status}).`, response.status);
}

/** Loads one authorized, read-only Super Admin Service Booking page. */
export async function getPlatformAdminServiceBookings(queryParams: PlatformAdminServiceBookingListQuery, signal?: AbortSignal): Promise<PlatformAdminServiceBookingListResponse> {
  const response = await authenticatedFetch(buildPlatformAdminServiceBookingsUrl(queryParams), { method: "GET", cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  return normalizePlatformAdminServiceBookingListResponse(await response.json());
}

/** Loads the independently filtered, platform-wide Service Booking summary. */
export async function getPlatformAdminServiceBookingSummary(queryParams: PlatformAdminServiceBookingSummaryQuery, signal?: AbortSignal): Promise<PlatformAdminServiceBookingSummary> {
  const response = await authenticatedFetch(buildPlatformAdminServiceBookingSummaryUrl(queryParams), { method: "GET", cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  return normalizePlatformAdminServiceBookingSummary(await response.json());
}

/** Loads one batched page of per-Service booking totals without fabricating missing IDs. */
export async function getPlatformAdminServiceBookingCounts(serviceIds: readonly string[], signal?: AbortSignal): Promise<PlatformAdminServiceBookingCountsResponse> {
  if (serviceIds.length === 0) return { items: [] };
  const response = await authenticatedFetch(buildPlatformAdminServiceBookingCountsUrl(serviceIds), { method: "GET", cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  return normalizePlatformAdminServiceBookingCounts(await response.json());
}

/** Adapts the bulk response to the Services table while leaving missing IDs absent. */
export async function getPlatformAdminServiceBookingCountMap(serviceIds: readonly string[], signal?: AbortSignal): Promise<Record<string, number>> {
  const response = await getPlatformAdminServiceBookingCounts(serviceIds, signal);
  return Object.fromEntries(response.items.map((item) => [item.service_id, item.total]));
}

/** Loads one authorized read-only Super Admin booking detail. */
export async function getPlatformAdminServiceBookingDetail(bookingId: string, signal?: AbortSignal): Promise<PlatformAdminServiceBookingDetail> {
  const response = await authenticatedFetch(buildPlatformAdminServiceBookingDetailUrl(bookingId), { method: "GET", cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  return normalizePlatformAdminServiceBookingDetail(await response.json());
}

/** Loads one authorized read-only Super Admin booking history array. */
export async function getPlatformAdminServiceBookingHistory(bookingId: string, signal?: AbortSignal): Promise<PlatformAdminServiceBookingHistoryItem[]> {
  const response = await authenticatedFetch(buildPlatformAdminServiceBookingHistoryUrl(bookingId), { method: "GET", cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  return normalizePlatformAdminServiceBookingHistory(await response.json());
}

export function formatPlatformAdminBookingEnum(value: string): string {
  return value.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}
