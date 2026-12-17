import { authenticatedFetch } from "@ihp/auth";

const MONITORING_BASE = "/api/platform-super-admin/calendar-sync";
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/;

export type PlatformCalendarSyncOverview = {
  connections: number;
  reconnect_needed: number;
  failed_items: number;
  businesses: readonly Record<string, unknown>[];
};

export type PlatformCalendarSyncStatus = {
  connected: boolean;
  provider: string | null;
  provider_label: string | null;
  status: string;
  account_email: string | null;
  account_name: string | null;
  calendar_id: string | null;
  calendar_name: string | null;
  last_error: string | null;
  connected_at: string | null;
  customer_invitations: boolean;
  providers: readonly { provider: string; label: string; available: boolean }[];
  synced: number;
  failed: number;
  missing_externally: number;
};

export type PlatformCalendarSyncItem = {
  id: string;
  resource_type: string;
  resource_id: string;
  scope: string | null;
  title: string;
  starts_at: string;
  provider: string;
  external_id: string | null;
  status: string;
  attempts: number;
  last_error: string | null;
  synced_at: string | null;
  updated_at: string | null;
};

export type PlatformCalendarSyncItemList = { items: PlatformCalendarSyncItem[]; total: number; page: number; page_size: number };

export type PlatformCalendarSyncInvite = {
  id: string;
  recipient_email: string;
  method: "REQUEST" | "CANCEL";
  sequence: number;
  resource_type: string;
  resource_id: string;
  scope: string | null;
  status: string;
  attempts: number;
  last_error: string | null;
  sent_at: string | null;
  created_at: string;
};

export type PlatformCalendarSyncInviteList = { items: PlatformCalendarSyncInvite[]; total: number; page: number; page_size: number };

export class PlatformCalendarSyncApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PlatformCalendarSyncApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Calendar Sync field ${field} is malformed.`);
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return requiredString(value, field);
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error(`Calendar Sync field ${field} is malformed.`);
  return value;
}

function positiveInteger(value: unknown, field: string): number {
  const result = nonNegativeInteger(value, field);
  if (result < 1) throw new Error(`Calendar Sync field ${field} is malformed.`);
  return result;
}

function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_PATTERN.test(value) || !Number.isFinite(Date.parse(value))) throw new Error(`Calendar Sync field ${field} is malformed.`);
  return value;
}

function nullableTimestamp(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return timestamp(value, field);
}

function normalizePagedEnvelope(value: unknown, label: string): { items: unknown[]; total: number; page: number; page_size: number } {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error(`Calendar Sync ${label} response is malformed.`);
  return { items: value.items, total: nonNegativeInteger(value.total, `${label}.total`), page: positiveInteger(value.page, `${label}.page`), page_size: positiveInteger(value.page_size, `${label}.page_size`) };
}

/** Normalizes the verified aggregate overview while retaining opaque business objects without guessing fields. */
export function normalizePlatformCalendarSyncOverview(value: unknown): PlatformCalendarSyncOverview {
  if (!isRecord(value) || !Array.isArray(value.businesses)) throw new Error("The Platform Calendar Sync overview is malformed.");
  return {
    connections: nonNegativeInteger(value.connections, "connections"),
    reconnect_needed: nonNegativeInteger(value.reconnect_needed, "reconnect_needed"),
    failed_items: nonNegativeInteger(value.failed_items, "failed_items"),
    businesses: value.businesses.map((business) => {
      if (!isRecord(business)) throw new Error("The Platform Calendar Sync business entry is malformed.");
      return { ...business };
    }),
  };
}

/** Normalizes a tenant-scoped status response using the existing verified Calendar Sync schema. */
export function normalizePlatformCalendarSyncStatus(value: unknown): PlatformCalendarSyncStatus {
  if (!isRecord(value) || typeof value.connected !== "boolean" || typeof value.customer_invitations !== "boolean" || !Array.isArray(value.providers)) throw new Error("The Platform Calendar Sync status response is malformed.");
  return {
    connected: value.connected,
    provider: nullableString(value.provider, "provider"),
    provider_label: nullableString(value.provider_label, "provider_label"),
    status: requiredString(value.status, "status"),
    account_email: nullableString(value.account_email, "account_email"),
    account_name: nullableString(value.account_name, "account_name"),
    calendar_id: nullableString(value.calendar_id, "calendar_id"),
    calendar_name: nullableString(value.calendar_name, "calendar_name"),
    last_error: nullableString(value.last_error, "last_error"),
    connected_at: nullableTimestamp(value.connected_at, "connected_at"),
    customer_invitations: value.customer_invitations,
    providers: value.providers.map((provider) => {
      if (!isRecord(provider) || typeof provider.available !== "boolean") throw new Error("The Platform Calendar Sync provider response is malformed.");
      return { provider: requiredString(provider.provider, "provider.provider"), label: requiredString(provider.label, "provider.label"), available: provider.available };
    }),
    synced: nonNegativeInteger(value.synced, "synced"),
    failed: nonNegativeInteger(value.failed, "failed"),
    missing_externally: nonNegativeInteger(value.missing_externally, "missing_externally"),
  };
}

/** Normalizes one tenant-scoped synchronization-log response without exposing mutation controls. */
export function normalizePlatformCalendarSyncItems(value: unknown): PlatformCalendarSyncItemList {
  const page = normalizePagedEnvelope(value, "items");
  return {
    ...page,
    items: page.items.map((item) => {
      if (!isRecord(item)) throw new Error("The Platform Calendar Sync item is malformed.");
      return {
        id: requiredString(item.id, "item.id"), resource_type: requiredString(item.resource_type, "item.resource_type"), resource_id: requiredString(item.resource_id, "item.resource_id"), scope: nullableString(item.scope, "item.scope"), title: requiredString(item.title, "item.title"), starts_at: timestamp(item.starts_at, "item.starts_at"), provider: requiredString(item.provider, "item.provider"), external_id: nullableString(item.external_id, "item.external_id"), status: requiredString(item.status, "item.status"), attempts: nonNegativeInteger(item.attempts, "item.attempts"), last_error: nullableString(item.last_error, "item.last_error"), synced_at: nullableTimestamp(item.synced_at, "item.synced_at"), updated_at: nullableTimestamp(item.updated_at, "item.updated_at"),
      };
    }),
  };
}

/** Normalizes one tenant-scoped invitation-log response without exposing mutation controls. */
export function normalizePlatformCalendarSyncInvites(value: unknown): PlatformCalendarSyncInviteList {
  const page = normalizePagedEnvelope(value, "invites");
  return {
    ...page,
    items: page.items.map((invite) => {
      if (!isRecord(invite) || (invite.method !== "REQUEST" && invite.method !== "CANCEL")) throw new Error("The Platform Calendar Sync invitation is malformed.");
      return {
        id: requiredString(invite.id, "invite.id"), recipient_email: requiredString(invite.recipient_email, "invite.recipient_email"), method: invite.method, sequence: nonNegativeInteger(invite.sequence, "invite.sequence"), resource_type: requiredString(invite.resource_type, "invite.resource_type"), resource_id: requiredString(invite.resource_id, "invite.resource_id"), scope: nullableString(invite.scope, "invite.scope"), status: requiredString(invite.status, "invite.status"), attempts: nonNegativeInteger(invite.attempts, "invite.attempts"), last_error: nullableString(invite.last_error, "invite.last_error"), sent_at: nullableTimestamp(invite.sent_at, "invite.sent_at"), created_at: timestamp(invite.created_at, "invite.created_at"),
      };
    }),
  };
}

function buildUrl(path: string, params: Record<string, string | number | undefined> = {}): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== "") query.set(key, String(value)); });
  const search = query.toString();
  return `${MONITORING_BASE}${path}${search ? `?${search}` : ""}`;
}

export function buildPlatformCalendarSyncOverviewUrl(): string { return buildUrl("/admin/overview"); }
export function buildPlatformCalendarSyncStatusUrl(tenantId?: string): string { return buildUrl("/status", { tenant_id: tenantId }); }
export function buildPlatformCalendarSyncItemsUrl(params: { tenantId?: string; status?: string; page?: number; pageSize?: number } = {}): string { return buildUrl("/items", { tenant_id: params.tenantId, status: params.status, page: params.page, page_size: params.pageSize }); }
export function buildPlatformCalendarSyncInvitesUrl(params: { tenantId?: string; status?: string; page?: number; pageSize?: number } = {}): string { return buildUrl("/invites", { tenant_id: params.tenantId, status: params.status, page: params.page, page_size: params.pageSize }); }

async function readApiError(response: Response): Promise<PlatformCalendarSyncApiError> {
  const body = await response.json().catch(() => null) as unknown;
  const detail = isRecord(body) && typeof body.detail === "string" ? body.detail : null;
  return new PlatformCalendarSyncApiError(detail || `Unable to load Calendar Sync monitoring (HTTP ${response.status}).`, response.status);
}

async function getJson<T>(url: string, normalize: (value: unknown) => T, signal?: AbortSignal): Promise<T> {
  const response = await authenticatedFetch(url, { method: "GET", cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  try {
    return normalize(await response.json());
  } catch (error) {
    if (error instanceof PlatformCalendarSyncApiError) throw error;
    throw new PlatformCalendarSyncApiError("Calendar Sync monitoring returned an invalid response.", 502);
  }
}

/** Loads the aggregate read-only Super Admin Calendar Sync overview. */
export function getPlatformCalendarSyncOverview(signal?: AbortSignal): Promise<PlatformCalendarSyncOverview> {
  return getJson(buildPlatformCalendarSyncOverviewUrl(), normalizePlatformCalendarSyncOverview, signal);
}

/** Loads one authorized tenant-scoped Calendar Sync status response. */
export function getPlatformCalendarSyncStatus(tenantId: string, signal?: AbortSignal): Promise<PlatformCalendarSyncStatus> {
  return getJson(buildPlatformCalendarSyncStatusUrl(tenantId), normalizePlatformCalendarSyncStatus, signal);
}

/** Loads one authorized tenant-scoped synchronization-log page. */
export function getPlatformCalendarSyncItems(params: { tenantId: string; status?: string; page?: number; pageSize?: number }, signal?: AbortSignal): Promise<PlatformCalendarSyncItemList> {
  return getJson(buildPlatformCalendarSyncItemsUrl(params), normalizePlatformCalendarSyncItems, signal);
}

/** Loads one authorized tenant-scoped invitation-log page. */
export function getPlatformCalendarSyncInvites(params: { tenantId: string; status?: string; page?: number; pageSize?: number }, signal?: AbortSignal): Promise<PlatformCalendarSyncInviteList> {
  return getJson(buildPlatformCalendarSyncInvitesUrl(params), normalizePlatformCalendarSyncInvites, signal);
}

export function platformCalendarSyncErrorMessage(error: unknown): string {
  if (!(error instanceof PlatformCalendarSyncApiError)) return "Calendar Sync monitoring is unavailable.";
  if (error.status === 401) return "Your Super Admin session is no longer authorized.";
  if (error.status === 403) return "You are not authorized to view Calendar Sync monitoring.";
  if (error.status === 422) return "The Calendar Sync monitoring request was not accepted.";
  if (error.status === 502 || error.status === 503) return "Calendar Sync monitoring is unavailable.";
  return error.message;
}
