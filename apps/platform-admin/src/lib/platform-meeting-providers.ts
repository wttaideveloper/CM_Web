import { authenticatedFetch } from "@ihp/auth";

export const PLATFORM_MEETING_PROVIDERS = ["zoom", "google_meet", "teams"] as const;
export const PLATFORM_MEETING_PROVIDERS_QUERY_KEY = ["platform", "meeting-providers"] as const;
export type PlatformMeetingProvider = (typeof PLATFORM_MEETING_PROVIDERS)[number];

export type PlatformMeetingProviderItem = {
  provider: PlatformMeetingProvider;
  label: string;
  enabled: boolean;
  configured: boolean;
  connected_businesses: number;
};

export type PlatformMeetingProviderList = { items: PlatformMeetingProviderItem[] };

export class PlatformMeetingProviderApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PlatformMeetingProviderApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProvider(value: unknown): value is PlatformMeetingProvider {
  return typeof value === "string" && PLATFORM_MEETING_PROVIDERS.includes(value as PlatformMeetingProvider);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Meeting Provider field ${field} is malformed.`);
  return value;
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error(`Meeting Provider field ${field} is malformed.`);
  return value;
}

/** Normalizes the verified platform provider collection without dropping malformed records. */
export function normalizePlatformMeetingProviderList(value: unknown): PlatformMeetingProviderList {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error("The platform Meeting Provider response is malformed.");
  const seen = new Set<string>();
  const items = value.items.map((item) => {
    if (!isRecord(item) || !isProvider(item.provider) || seen.has(item.provider) || typeof item.enabled !== "boolean" || typeof item.configured !== "boolean") throw new Error("The platform Meeting Provider response contains a malformed item.");
    seen.add(item.provider);
    return { provider: item.provider, label: requiredString(item.label, "label"), enabled: item.enabled, configured: item.configured, connected_businesses: nonNegativeInteger(item.connected_businesses, "connected_businesses") };
  });
  return { items };
}

function buildProviderUrl(provider?: PlatformMeetingProvider): string {
  return provider ? `/api/platform-super-admin/meetings/providers/${provider}` : "/api/platform-super-admin/meetings/providers";
}

/** Builds the fixed platform provider collection path. */
export function buildPlatformMeetingProvidersUrl(): string { return buildProviderUrl(); }

/** Builds the allowlisted platform provider update path. */
export function buildPlatformMeetingProviderUrl(provider: PlatformMeetingProvider): string {
  if (!isProvider(provider)) throw new Error("The platform Meeting Provider is not supported.");
  return buildProviderUrl(provider);
}

async function readApiError(response: Response): Promise<PlatformMeetingProviderApiError> {
  const body = await response.json().catch(() => null) as unknown;
  const detail = isRecord(body) && typeof body.detail === "string" ? body.detail : null;
  return new PlatformMeetingProviderApiError(detail || `Unable to load Meeting Providers (HTTP ${response.status}).`, response.status);
}

async function requestJson<T>(url: string, init: RequestInit, normalize: (value: unknown) => T, signal?: AbortSignal): Promise<T> {
  const response = await authenticatedFetch(url, { ...init, cache: "no-store", credentials: "include", signal });
  if (!response.ok) throw await readApiError(response);
  try {
    return normalize(await response.json());
  } catch {
    throw new PlatformMeetingProviderApiError("The platform Meeting Provider response was malformed.", 502);
  }
}

/** Loads the authoritative platform Meeting Provider states. */
export function getPlatformMeetingProviders(signal?: AbortSignal): Promise<PlatformMeetingProviderList> {
  return requestJson(buildPlatformMeetingProvidersUrl(), { method: "GET" }, normalizePlatformMeetingProviderList, signal);
}

/** Updates one provider's platform availability using only the documented enabled field. */
export function updatePlatformMeetingProvider(provider: PlatformMeetingProvider, enabled: boolean, signal?: AbortSignal): Promise<PlatformMeetingProviderItem> {
  if (!isProvider(provider) || typeof enabled !== "boolean") throw new Error("The platform Meeting Provider update is invalid.");
  return requestJson(buildPlatformMeetingProviderUrl(provider), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }) }, (value) => normalizePlatformMeetingProviderList({ items: [value] }).items[0]!, signal);
}

export function platformMeetingProviderErrorMessage(error: unknown): string {
  if (!(error instanceof PlatformMeetingProviderApiError)) return "Meeting Provider controls are unavailable.";
  if (error.status === 401) return "Your Super Admin session is no longer authorized.";
  if (error.status === 403) return "You are not authorized to manage platform Meeting Providers.";
  if (error.status === 422) return "The Meeting Provider change was rejected by the backend.";
  if (error.status === 502 || error.status === 503) return "Meeting Provider controls are unavailable.";
  return error.message;
}
