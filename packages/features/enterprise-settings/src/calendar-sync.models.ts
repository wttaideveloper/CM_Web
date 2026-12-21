const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/;

/** Backend-reported external calendar provider availability. */
export type CalendarSyncProvider = {
  provider: string;
  label: string;
  available: boolean;
};

/** Backend-reported business calendar connection and synchronization health. */
export type CalendarSyncStatus = {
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
  providers: CalendarSyncProvider[];
  synced: number;
  failed: number;
  missing_externally: number;
};

/** Writable calendar returned by the connected external account. */
export type CalendarSyncCalendar = {
  id: string;
  name: string;
  primary: boolean;
  selected: boolean;
};

/** One entry in the backend-owned calendar synchronization log. */
export type CalendarSyncItem = {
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

/** Paginated calendar synchronization log response. */
export type CalendarSyncItemList = {
  items: CalendarSyncItem[];
  total: number;
  page: number;
  page_size: number;
};

/** One customer invitation delivery record returned by the backend. */
export type CalendarSyncInvite = {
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

/** Paginated customer invitation history response. */
export type CalendarSyncInviteList = {
  items: CalendarSyncInvite[];
  total: number;
  page: number;
  page_size: number;
};

/** OAuth initiation response returned by the backend. */
export type CalendarSyncConnectResponse = {
  provider: string;
  authorization_url: string;
  expires_in_seconds: number;
};

/** Backend result for a manual synchronization request. */
export type CalendarSyncResyncResult = {
  created: number;
  updated: number;
  removed: number;
  failed: number;
  skipped: number;
};

/** Response returned after retrying one synchronization item. */
export type CalendarSyncRetryResult = {
  item: CalendarSyncItem;
  result: Record<string, unknown>;
};

/** Partial settings update accepted by the backend. Undefined fields are omitted. */
export type CalendarSyncSettingsUpdate = {
  calendar_id?: string | null;
  customer_invitations?: boolean | null;
};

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
  const number = nonNegativeInteger(value, field);
  if (number < 1) throw new Error(`Calendar Sync field ${field} is malformed.`);
  return number;
}

function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_PATTERN.test(value) || !Number.isFinite(Date.parse(value))) throw new Error(`Calendar Sync field ${field} is malformed.`);
  return value;
}

function nullableTimestamp(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return timestamp(value, field);
}

/** Validates the documented Calendar Sync status response. */
export function normalizeCalendarSyncStatus(value: unknown): CalendarSyncStatus {
  if (!isRecord(value) || typeof value.connected !== "boolean" || typeof value.customer_invitations !== "boolean") throw new Error("The Calendar Sync status response is malformed.");
  if (!Array.isArray(value.providers)) throw new Error("The Calendar Sync providers response is malformed.");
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
    providers: value.providers.map((provider) => normalizeCalendarSyncProvider(provider)),
    synced: nonNegativeInteger(value.synced, "synced"),
    failed: nonNegativeInteger(value.failed, "failed"),
    missing_externally: nonNegativeInteger(value.missing_externally, "missing_externally"),
  };
}

function normalizeCalendarSyncProvider(value: unknown): CalendarSyncProvider {
  if (!isRecord(value) || typeof value.available !== "boolean") throw new Error("The Calendar Sync provider response is malformed.");
  return { provider: requiredString(value.provider, "provider"), label: requiredString(value.label, "label"), available: value.available };
}

/** Validates the writable calendars response. */
export function normalizeCalendarSyncCalendars(value: unknown): CalendarSyncCalendar[] {
  if (!Array.isArray(value)) throw new Error("The Calendar Sync calendars response is malformed.");
  return value.map((calendar) => {
    if (!isRecord(calendar) || typeof calendar.primary !== "boolean" || typeof calendar.selected !== "boolean") throw new Error("The Calendar Sync calendar response is malformed.");
    return { id: requiredString(calendar.id, "calendar.id"), name: requiredString(calendar.name, "calendar.name"), primary: calendar.primary, selected: calendar.selected };
  });
}

function normalizeCalendarSyncItem(value: unknown): CalendarSyncItem {
  if (!isRecord(value) || typeof value === "undefined") throw new Error("The Calendar Sync item response is malformed.");
  return {
    id: requiredString(value.id, "item.id"),
    resource_type: requiredString(value.resource_type, "item.resource_type"),
    resource_id: requiredString(value.resource_id, "item.resource_id"),
    scope: nullableString(value.scope, "item.scope"),
    title: requiredString(value.title, "item.title"),
    starts_at: timestamp(value.starts_at, "item.starts_at"),
    provider: requiredString(value.provider, "item.provider"),
    external_id: nullableString(value.external_id, "item.external_id"),
    status: requiredString(value.status, "item.status"),
    attempts: nonNegativeInteger(value.attempts, "item.attempts"),
    last_error: nullableString(value.last_error, "item.last_error"),
    synced_at: nullableTimestamp(value.synced_at, "item.synced_at"),
    updated_at: nullableTimestamp(value.updated_at, "item.updated_at"),
  };
}

function normalizePagedEnvelope(value: unknown, label: string): { items: unknown[]; total: number; page: number; page_size: number } {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error(`The Calendar Sync ${label} response is malformed.`);
  return { items: value.items, total: nonNegativeInteger(value.total, `${label}.total`), page: positiveInteger(value.page, `${label}.page`), page_size: positiveInteger(value.page_size, `${label}.page_size`) };
}

/** Validates the paginated synchronization log response. */
export function normalizeCalendarSyncItems(value: unknown): CalendarSyncItemList {
  const page = normalizePagedEnvelope(value, "items");
  return { ...page, items: page.items.map(normalizeCalendarSyncItem) };
}

/** Validates the paginated customer invitation response. */
export function normalizeCalendarSyncInvites(value: unknown): CalendarSyncInviteList {
  const page = normalizePagedEnvelope(value, "invites");
  return {
    ...page,
    items: page.items.map((value) => {
      if (!isRecord(value) || (value.method !== "REQUEST" && value.method !== "CANCEL")) throw new Error("The Calendar Sync invitation response is malformed.");
      return {
        id: requiredString(value.id, "invite.id"),
        recipient_email: requiredString(value.recipient_email, "invite.recipient_email"),
        method: value.method,
        sequence: nonNegativeInteger(value.sequence, "invite.sequence"),
        resource_type: requiredString(value.resource_type, "invite.resource_type"),
        resource_id: requiredString(value.resource_id, "invite.resource_id"),
        scope: nullableString(value.scope, "invite.scope"),
        status: requiredString(value.status, "invite.status"),
        attempts: nonNegativeInteger(value.attempts, "invite.attempts"),
        last_error: nullableString(value.last_error, "invite.last_error"),
        sent_at: nullableTimestamp(value.sent_at, "invite.sent_at"),
        created_at: timestamp(value.created_at, "invite.created_at"),
      };
    }),
  };
}

/** Validates the OAuth initiation response. */
export function normalizeCalendarSyncConnectResponse(value: unknown): CalendarSyncConnectResponse {
  if (!isRecord(value)) throw new Error("The Calendar Sync connect response is malformed.");
  return { provider: requiredString(value.provider, "provider"), authorization_url: requiredString(value.authorization_url, "authorization_url"), expires_in_seconds: nonNegativeInteger(value.expires_in_seconds, "expires_in_seconds") };
}

/** Validates the manual resynchronization result. */
export function normalizeCalendarSyncResyncResult(value: unknown): CalendarSyncResyncResult {
  if (!isRecord(value)) throw new Error("The Calendar Sync resync response is malformed.");
  return { created: nonNegativeInteger(value.created, "created"), updated: nonNegativeInteger(value.updated, "updated"), removed: nonNegativeInteger(value.removed, "removed"), failed: nonNegativeInteger(value.failed, "failed"), skipped: nonNegativeInteger(value.skipped, "skipped") };
}

/** Validates the retry response while preserving the backend-owned result object. */
export function normalizeCalendarSyncRetryResult(value: unknown): CalendarSyncRetryResult {
  if (!isRecord(value) || !isRecord(value.result)) throw new Error("The Calendar Sync retry response is malformed.");
  return { item: normalizeCalendarSyncItem(value.item), result: value.result };
}
