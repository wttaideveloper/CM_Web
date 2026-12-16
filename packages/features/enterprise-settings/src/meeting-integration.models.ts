const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/;

export const MEETING_PROVIDERS = ["zoom", "google_meet", "teams"] as const;
export type MeetingProvider = (typeof MEETING_PROVIDERS)[number];

export const MEETING_CONNECTION_STATUSES = ["not_connected", "connected", "reconnect_needed"] as const;
export type MeetingConnectionStatus = (typeof MEETING_CONNECTION_STATUSES)[number];

export type MeetingProviderStatus = {
  provider: MeetingProvider;
  label: string;
  platform_enabled: boolean;
  configured: boolean;
  can_connect: boolean;
  status: MeetingConnectionStatus;
  account_email: string | null;
  account_name: string | null;
  connected_at: string | null;
  is_default: boolean;
};

export type MeetingProvidersResponse = {
  items: MeetingProviderStatus[];
  default_provider: MeetingProvider | null;
  auto_generate: boolean;
};

export type MeetingSettings = {
  default_provider: MeetingProvider | null;
  auto_generate: boolean;
};

export type MeetingSettingsUpdate = {
  default_provider?: MeetingProvider | null;
  auto_generate?: boolean | null;
};

export type MeetingConnectResponse = {
  provider: MeetingProvider;
  authorization_url: string;
  expires_in_seconds: number;
};

export type MeetingDisconnectResponse = {
  provider: MeetingProvider;
  status: "not_connected";
};

export type MeetingAuditItem = {
  id: string;
  action: string;
  provider: MeetingProvider | null;
  actor_id: string | null;
  resource_type: string | null;
  resource_id: string | null;
  details: unknown;
  created_at: string;
};

export type MeetingAuditResponse = {
  items: MeetingAuditItem[];
  total: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Meeting field ${field} is malformed.`);
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return requiredString(value, field);
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error(`Meeting field ${field} is malformed.`);
  return value;
}

function booleanValue(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") throw new Error(`Meeting field ${field} is malformed.`);
  return value;
}

function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_PATTERN.test(value) || !Number.isFinite(Date.parse(value))) throw new Error(`Meeting field ${field} is malformed.`);
  return value;
}

function provider(value: unknown, field: string): MeetingProvider {
  if (!MEETING_PROVIDERS.includes(value as MeetingProvider)) throw new Error(`Meeting field ${field} is malformed.`);
  return value as MeetingProvider;
}

function nullableProvider(value: unknown, field: string): MeetingProvider | null {
  if (value === null || value === undefined) return null;
  return provider(value, field);
}

function connectionStatus(value: unknown, field: string): MeetingConnectionStatus {
  if (!MEETING_CONNECTION_STATUSES.includes(value as MeetingConnectionStatus)) throw new Error(`Meeting field ${field} is malformed.`);
  return value as MeetingConnectionStatus;
}

function normalizeProviderStatus(value: unknown): MeetingProviderStatus {
  if (!isRecord(value)) throw new Error("The Meeting providers response is malformed.");
  return {
    provider: provider(value.provider, "provider"),
    label: requiredString(value.label, "label"),
    platform_enabled: booleanValue(value.platform_enabled, "platform_enabled"),
    configured: booleanValue(value.configured, "configured"),
    can_connect: booleanValue(value.can_connect, "can_connect"),
    status: connectionStatus(value.status, "status"),
    account_email: nullableString(value.account_email, "account_email"),
    account_name: nullableString(value.account_name, "account_name"),
    connected_at: value.connected_at === null || value.connected_at === undefined ? null : timestamp(value.connected_at, "connected_at"),
    is_default: booleanValue(value.is_default, "is_default"),
  };
}

export function normalizeMeetingProvidersResponse(value: unknown): MeetingProvidersResponse {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.auto_generate !== "boolean") throw new Error("The Meeting providers response is malformed.");
  return {
    items: value.items.map(normalizeProviderStatus),
    default_provider: nullableProvider(value.default_provider, "default_provider"),
    auto_generate: value.auto_generate,
  };
}

export function normalizeMeetingSettings(value: unknown): MeetingSettings {
  if (!isRecord(value) || typeof value.auto_generate !== "boolean") throw new Error("The Meeting settings response is malformed.");
  return {
    default_provider: nullableProvider(value.default_provider, "default_provider"),
    auto_generate: value.auto_generate,
  };
}

export function normalizeMeetingSettingsUpdate(value: unknown): MeetingSettings {
  return normalizeMeetingSettings(value);
}

export function normalizeMeetingConnectResponse(value: unknown): MeetingConnectResponse {
  if (!isRecord(value)) throw new Error("The Meeting connect response is malformed.");
  return {
    provider: provider(value.provider, "provider"),
    authorization_url: requiredString(value.authorization_url, "authorization_url"),
    expires_in_seconds: nonNegativeInteger(value.expires_in_seconds, "expires_in_seconds"),
  };
}

export function normalizeMeetingDisconnectResponse(value: unknown): MeetingDisconnectResponse {
  if (!isRecord(value) || value.status !== "not_connected") throw new Error("The Meeting disconnect response is malformed.");
  return { provider: provider(value.provider, "provider"), status: "not_connected" };
}

export function normalizeMeetingAuditResponse(value: unknown): MeetingAuditResponse {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error("The Meeting audit response is malformed.");
  return {
    items: value.items.map((item) => {
      if (!isRecord(item)) throw new Error("The Meeting audit item response is malformed.");
      return {
        id: requiredString(item.id, "audit.id"),
        action: requiredString(item.action, "audit.action"),
        provider: nullableProvider(item.provider, "audit.provider"),
        actor_id: nullableString(item.actor_id, "audit.actor_id"),
        resource_type: nullableString(item.resource_type, "audit.resource_type"),
        resource_id: nullableString(item.resource_id, "audit.resource_id"),
        details: item.details ?? null,
        created_at: timestamp(item.created_at, "audit.created_at"),
      } satisfies MeetingAuditItem;
    }),
    total: nonNegativeInteger(value.total, "audit.total"),
  };
}
