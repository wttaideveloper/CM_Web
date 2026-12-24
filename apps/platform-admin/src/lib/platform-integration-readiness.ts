import { authenticatedFetch } from "@ihp/auth";

const READINESS_BASE = "/api/platform-super-admin/integrations";
const DEFAULT_CONNECTION_COUNT = 0;
export const PLATFORM_INTEGRATION_READINESS_QUERY_KEY = ["platform", "integrations", "readiness"] as const;

export const INTEGRATION_READINESS_KEYS = [
  "zoom",
  "google_meet",
  "teams",
  "google_calendar",
  "outlook_calendar",
] as const;

export type IntegrationReadinessKey = (typeof INTEGRATION_READINESS_KEYS)[number];
export type IntegrationReadinessFeature = "calendar" | "meeting";
export type IntegrationCredentialSource = "own" | "meeting_app" | "none";

export type PlatformIntegrationReadinessItem = {
  key: IntegrationReadinessKey;
  label: string;
  feature: IntegrationReadinessFeature;
  provider: string;
  configured: boolean;
  credential_source: IntegrationCredentialSource;
  platform_enabled: boolean | null;
  can_connect: boolean;
  missing_settings: string[];
  redirect_uri: string;
  redirect_base_source: string;
  scopes: string[];
  connections: number;
  warnings: string[];
};

export type PlatformIntegrationReadinessShared = {
  token_encryption_key: "dedicated" | "derived_from_SECRET_KEY";
  frontend_url: string;
  frontend_url_is_local: boolean;
  invitation_sender: string | null;
  smtp_configured: boolean;
  smtp_host: string;
  missing_tables: string[];
  warnings: string[];
};

export type PlatformIntegrationReadiness = {
  items: PlatformIntegrationReadinessItem[];
  shared: PlatformIntegrationReadinessShared;
  note: string;
};

export class PlatformIntegrationReadinessApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PlatformIntegrationReadinessApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Integration readiness field ${field} is malformed.`);
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return requiredString(value, field);
}

function stringArray(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) throw new Error(`Integration readiness field ${field} is malformed.`);
  return value;
}

function booleanValue(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") throw new Error(`Integration readiness field ${field} is malformed.`);
  return value;
}

function nullableBoolean(value: unknown, field: string): boolean | null {
  if (value === null || value === undefined) return null;
  return booleanValue(value, field);
}

function nonNegativeInteger(value: unknown, field: string, defaultValue = DEFAULT_CONNECTION_COUNT): number {
  if (value === undefined) return defaultValue;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error(`Integration readiness field ${field} is malformed.`);
  return value;
}

function readKey(value: unknown): IntegrationReadinessKey {
  if (typeof value !== "string" || !INTEGRATION_READINESS_KEYS.includes(value as IntegrationReadinessKey)) throw new Error("Integration readiness item key is malformed.");
  return value as IntegrationReadinessKey;
}

function readFeature(value: unknown): IntegrationReadinessFeature {
  if (value !== "calendar" && value !== "meeting") throw new Error("Integration readiness item feature is malformed.");
  return value;
}

function readCredentialSource(value: unknown): IntegrationCredentialSource {
  if (value !== "own" && value !== "meeting_app" && value !== "none") throw new Error("Integration readiness credential source is malformed.");
  return value;
}

/** Normalizes the verified staging IntegrationReadiness response without retaining secrets. */
export function normalizePlatformIntegrationReadiness(value: unknown): PlatformIntegrationReadiness {
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.shared)) throw new Error("The Integration Readiness response is malformed.");

  const shared = value.shared;
  return {
    items: value.items.map((item, index) => {
      if (!isRecord(item)) throw new Error(`Integration readiness item ${index} is malformed.`);
      return {
        key: readKey(item.key),
        label: requiredString(item.label, `items[${index}].label`),
        feature: readFeature(item.feature),
        provider: requiredString(item.provider, `items[${index}].provider`),
        configured: booleanValue(item.configured, `items[${index}].configured`),
        credential_source: readCredentialSource(item.credential_source),
        platform_enabled: nullableBoolean(item.platform_enabled, `items[${index}].platform_enabled`),
        can_connect: booleanValue(item.can_connect, `items[${index}].can_connect`),
        missing_settings: stringArray(item.missing_settings, `items[${index}].missing_settings`),
        redirect_uri: requiredString(item.redirect_uri, `items[${index}].redirect_uri`),
        redirect_base_source: requiredString(item.redirect_base_source, `items[${index}].redirect_base_source`),
        scopes: stringArray(item.scopes, `items[${index}].scopes`),
        connections: nonNegativeInteger(item.connections, `items[${index}].connections`),
        warnings: stringArray(item.warnings, `items[${index}].warnings`),
      };
    }),
    shared: {
      token_encryption_key: shared.token_encryption_key === "dedicated" || shared.token_encryption_key === "derived_from_SECRET_KEY"
        ? shared.token_encryption_key
        : (() => { throw new Error("Integration readiness token encryption key is malformed."); })(),
      frontend_url: requiredString(shared.frontend_url, "shared.frontend_url"),
      frontend_url_is_local: booleanValue(shared.frontend_url_is_local, "shared.frontend_url_is_local"),
      invitation_sender: nullableString(shared.invitation_sender, "shared.invitation_sender"),
      smtp_configured: booleanValue(shared.smtp_configured, "shared.smtp_configured"),
      smtp_host: requiredString(shared.smtp_host, "shared.smtp_host"),
      missing_tables: stringArray(shared.missing_tables, "shared.missing_tables"),
      warnings: stringArray(shared.warnings, "shared.warnings"),
    },
    note: requiredString(value.note, "note"),
  };
}

async function readApiError(response: Response): Promise<PlatformIntegrationReadinessApiError> {
  const body = await response.json().catch(() => null) as unknown;
  const detail = isRecord(body) && typeof body.detail === "string" ? body.detail : null;
  return new PlatformIntegrationReadinessApiError(detail || `Unable to load Integration Readiness (HTTP ${response.status}).`, response.status);
}

/** Loads the read-only Super Admin Integration Readiness report. */
export async function getPlatformIntegrationReadiness(signal?: AbortSignal): Promise<PlatformIntegrationReadiness> {
  const response = await authenticatedFetch(`${READINESS_BASE}/readiness`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });
  if (!response.ok) throw await readApiError(response);
  try {
    return normalizePlatformIntegrationReadiness(await response.json());
  } catch {
    throw new PlatformIntegrationReadinessApiError("Integration Readiness returned an invalid response.", 502);
  }
}

/** Maps read-only readiness failures to safe Super Admin UI text. */
export function platformIntegrationReadinessErrorMessage(error: unknown): string {
  if (!(error instanceof PlatformIntegrationReadinessApiError)) return "Integration Readiness is unavailable.";
  if (error.status === 401) return "Your Super Admin session is no longer authorized.";
  if (error.status === 403) return "You are not authorized to view Integration Readiness.";
  if (error.status === 502 || error.status === 503) return "Integration Readiness is unavailable.";
  return error.message;
}
