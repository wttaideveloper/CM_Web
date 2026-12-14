import {
  normalizeCalendarSyncCalendars,
  normalizeCalendarSyncConnectResponse,
  normalizeCalendarSyncInvites,
  normalizeCalendarSyncItems,
  normalizeCalendarSyncResyncResult,
  normalizeCalendarSyncRetryResult,
  normalizeCalendarSyncStatus,
  type CalendarSyncCalendar,
  type CalendarSyncConnectResponse,
  type CalendarSyncInviteList,
  type CalendarSyncItemList,
  type CalendarSyncResyncResult,
  type CalendarSyncRetryResult,
  type CalendarSyncSettingsUpdate,
  type CalendarSyncStatus,
} from "./calendar-sync.models";

const CALENDAR_SYNC_BASE = "/api/v1/calendar-sync";
const SAFE_PROVIDER_PATTERN = /^(google|microsoft|outlook)$/;
const SAFE_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYNC_ITEM_STATUSES = new Set(["pending", "synced", "failed", "removed", "missing_externally"]);
const INVITE_STATUSES = new Set(["sent", "failed"]);

/** Structured error for authenticated Calendar Sync API failures. */
export class CalendarSyncApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = "CalendarSyncApiError";
    this.status = status;
    this.code = code;
  }
}

function buildUrl(path: string, params: Record<string, string | undefined> = {}): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== "") query.set(key, value); });
  const serialized = query.toString();
  return `${CALENDAR_SYNC_BASE}${path}${serialized ? `?${serialized}` : ""}`;
}

async function readResponse<T>(response: Response, normalize: (value: unknown) => T): Promise<T> {
  let payload: unknown = null;
  try { payload = await response.json(); } catch { /* use the HTTP status below */ }
  if (!response.ok) {
    const record = payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : {};
    const detail = typeof record.detail === "string" ? record.detail : typeof record.message === "string" ? record.message : "Calendar Sync request failed.";
    throw new CalendarSyncApiError(response.status, typeof record.code === "string" ? record.code : null, detail);
  }
  try { return normalize(payload); } catch { throw new CalendarSyncApiError(502, "INVALID_RESPONSE", "The Calendar Sync response was malformed."); }
}

async function request<T>(url: string, init: RequestInit, normalize: (value: unknown) => T, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "include", cache: "no-store", signal, headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers } });
  return readResponse(response, normalize);
}

/** Builds the authenticated status URL with the documented Super Admin-only tenant filter. */
export function buildCalendarSyncStatusUrl(tenantId?: string): string {
  if (tenantId !== undefined && !SAFE_UUID_PATTERN.test(tenantId)) throw new Error("A valid tenant ID is required.");
  return buildUrl("/status", { tenant_id: tenantId });
}

/** Loads connection health and backend-reported provider availability. */
export function getCalendarSyncStatus(tenantId?: string, signal?: AbortSignal): Promise<CalendarSyncStatus> {
  return request(buildCalendarSyncStatusUrl(tenantId), { method: "GET" }, normalizeCalendarSyncStatus, signal);
}

/** Starts OAuth for a provider returned by the backend status response. */
export function connectCalendarProvider(provider: string, signal?: AbortSignal): Promise<CalendarSyncConnectResponse> {
  if (!SAFE_PROVIDER_PATTERN.test(provider)) throw new Error("The Calendar Sync provider is not supported.");
  return request(`${CALENDAR_SYNC_BASE}/connect/${encodeURIComponent(provider)}`, { method: "POST" }, normalizeCalendarSyncConnectResponse, signal);
}

/** Loads only writable calendars returned by the connected account. */
export function getCalendarSyncCalendars(signal?: AbortSignal): Promise<CalendarSyncCalendar[]> {
  return request(buildUrl("/calendars"), { method: "GET" }, normalizeCalendarSyncCalendars, signal);
}

/** Sends only changed calendar preference fields to the backend. */
export function updateCalendarSyncSettings(update: CalendarSyncSettingsUpdate, signal?: AbortSignal): Promise<CalendarSyncStatus> {
  const body: CalendarSyncSettingsUpdate = {};
  if (Object.prototype.hasOwnProperty.call(update, "calendar_id")) body.calendar_id = update.calendar_id ?? null;
  if (Object.prototype.hasOwnProperty.call(update, "customer_invitations")) body.customer_invitations = update.customer_invitations ?? null;
  if (Object.keys(body).length === 0) throw new Error("At least one Calendar Sync setting must change.");
  return request(buildUrl("/settings"), { method: "PUT", body: JSON.stringify(body) }, normalizeCalendarSyncStatus, signal);
}

/** Disconnects the external calendar connection without changing platform bookings. */
export function disconnectCalendarSync(signal?: AbortSignal): Promise<CalendarSyncStatus> {
  return request(buildUrl("/connection"), { method: "DELETE" }, normalizeCalendarSyncStatus, signal);
}

/** Runs the documented upcoming-entry synchronization window. */
export function resyncCalendar(days = 60, signal?: AbortSignal): Promise<CalendarSyncResyncResult> {
  if (!Number.isInteger(days) || days < 1 || days > 366) throw new Error("Calendar Sync days must be between 1 and 366.");
  return request(buildUrl("/resync", { days: String(days) }), { method: "POST" }, normalizeCalendarSyncResyncResult, signal);
}

/** Builds the paginated synchronization log URL with documented status filters. */
export function buildCalendarSyncItemsUrl(request: { status?: string; tenantId?: string; page?: number; pageSize?: number }): string {
  if (request.status !== undefined && !SYNC_ITEM_STATUSES.has(request.status)) throw new Error("The Calendar Sync item status is not supported.");
  if (request.tenantId !== undefined && !SAFE_UUID_PATTERN.test(request.tenantId)) throw new Error("A valid tenant ID is required.");
  const page = request.page ?? 1;
  const pageSize = request.pageSize ?? 50;
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) throw new Error("Calendar Sync pagination is invalid.");
  return buildUrl("/items", { status: request.status, tenant_id: request.tenantId, page: String(page), page_size: String(pageSize) });
}

/** Loads a paginated synchronization log. */
export function getCalendarSyncItems(request: { status?: string; tenantId?: string; page?: number; pageSize?: number }, signal?: AbortSignal): Promise<CalendarSyncItemList> {
  return requestCalendarSyncList(buildCalendarSyncItemsUrl(request), normalizeCalendarSyncItems, signal);
}

/** Retries one backend-authorized synchronization record. */
export function retryCalendarSyncItem(itemId: string, signal?: AbortSignal): Promise<CalendarSyncRetryResult> {
  if (!SAFE_UUID_PATTERN.test(itemId)) throw new Error("A valid Calendar Sync item ID is required.");
  return request(`${CALENDAR_SYNC_BASE}/items/${encodeURIComponent(itemId)}/retry`, { method: "POST" }, normalizeCalendarSyncRetryResult, signal);
}

/** Builds the paginated customer-invitation history URL. */
export function buildCalendarSyncInvitesUrl(request: { status?: string; tenantId?: string; page?: number; pageSize?: number }): string {
  if (request.status !== undefined && !INVITE_STATUSES.has(request.status)) throw new Error("The Calendar Sync invitation status is not supported.");
  if (request.tenantId !== undefined && !SAFE_UUID_PATTERN.test(request.tenantId)) throw new Error("A valid tenant ID is required.");
  const page = request.page ?? 1;
  const pageSize = request.pageSize ?? 50;
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) throw new Error("Calendar Sync pagination is invalid.");
  return buildUrl("/invites", { status: request.status, tenant_id: request.tenantId, page: String(page), page_size: String(pageSize) });
}

/** Loads paginated customer invitation history. */
export function getCalendarSyncInvites(request: { status?: string; tenantId?: string; page?: number; pageSize?: number }, signal?: AbortSignal): Promise<CalendarSyncInviteList> {
  return requestCalendarSyncList(buildCalendarSyncInvitesUrl(request), normalizeCalendarSyncInvites, signal);
}

async function requestCalendarSyncList<T>(url: string, normalize: (value: unknown) => T, signal?: AbortSignal): Promise<T> {
  return request(url, { method: "GET" }, normalize, signal);
}

/** Validates that an OAuth authorization URL is HTTPS and contains no credentials. */
export function isSafeCalendarAuthorizationUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Converts backend Calendar Sync errors to actionable UI copy. */
export function calendarSyncErrorMessage(error: unknown): string {
  if (!(error instanceof CalendarSyncApiError)) return error instanceof Error ? error.message : "Calendar Sync is unavailable.";
  if (error.status === 401) return "Your session is no longer authorized for Calendar Sync.";
  if (error.status === 403) return "Calendar Sync is not authorized for this Enterprise account.";
  if (error.code === "ALREADY_CONNECTED") return "Another calendar provider is already connected. Disconnect it before connecting a different provider.";
  if (error.code === "PROVIDER_NOT_SET_UP") return "This calendar provider is not configured by the platform yet.";
  if (error.code === "RECONNECT_NEEDED") return "Calendar authorization has expired. Reconnect the provider to continue.";
  if (error.code === "INVALID_RESPONSE") return "Calendar Sync returned an invalid response.";
  return error.message;
}
