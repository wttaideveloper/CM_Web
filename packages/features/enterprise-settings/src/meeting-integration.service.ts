import {
  normalizeMeetingAuditResponse,
  normalizeMeetingConnectResponse,
  normalizeMeetingDisconnectResponse,
  normalizeMeetingProvidersResponse,
  normalizeMeetingSettings,
  normalizeMeetingSettingsUpdate,
  MEETING_PROVIDERS,
  type MeetingAuditResponse,
  type MeetingConnectResponse,
  type MeetingDisconnectResponse,
  type MeetingProvider,
  type MeetingProvidersResponse,
  type MeetingSettings,
  type MeetingSettingsUpdate,
} from "./meeting-integration.models";

/** Shared same-origin base path for all Meeting Integration resources. */
export const MEETINGS_BASE_PATH = "/api/v1/meetings";
const SAFE_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class MeetingIntegrationApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = "MeetingIntegrationApiError";
    this.status = status;
    this.code = code;
  }
}

function buildUrl(path: string, params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value) search.set(key, value); });
  const query = search.toString();
  return `${MEETINGS_BASE_PATH}${path}${query ? `?${query}` : ""}`;
}

async function readResponse<T>(response: Response, normalize: (value: unknown) => T): Promise<T> {
  const rawBody = await response.text();
  let payload: unknown = null;
  if (rawBody) {
    try { payload = JSON.parse(rawBody) as unknown; } catch { payload = rawBody; }
  }
  if (!response.ok) {
    const record = payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : {};
    const validationDetail = Array.isArray(record.detail)
      ? record.detail.map((item) => item && typeof item === "object" && !Array.isArray(item) && typeof (item as Record<string, unknown>).msg === "string" ? (item as Record<string, unknown>).msg : null).filter((item): item is string => item !== null).join("; ")
      : null;
    const detail = typeof payload === "string"
      ? payload
      : typeof record.detail === "string"
        ? record.detail
        : validationDetail || (typeof record.message === "string" ? record.message : "Meeting Integration request failed.");
    throw new MeetingIntegrationApiError(response.status, typeof record.code === "string" ? record.code : null, detail);
  }
  try { return normalize(payload); } catch { throw new MeetingIntegrationApiError(502, "INVALID_RESPONSE", "Meeting Integration returned an invalid response."); }
}

/** Sends an authenticated Meeting Integration request and strictly normalizes its response. */
export async function requestMeetingIntegration<T>(url: string, init: RequestInit, normalize: (value: unknown) => T, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "include", cache: "no-store", signal, headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers } });
  return readResponse(response, normalize);
}

function validateProvider(value: string): MeetingProvider {
  if (!MEETING_PROVIDERS.includes(value as MeetingProvider)) throw new Error("The meeting provider is not supported.");
  return value as MeetingProvider;
}

export function buildMeetingAuditUrl(limit = 50, tenantId?: string): string {
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new Error("Meeting audit limit must be between 1 and 200.");
  if (tenantId !== undefined && !SAFE_UUID_PATTERN.test(tenantId)) throw new Error("A valid tenant ID is required.");
  return buildUrl("/audit", { limit: String(limit), tenant_id: tenantId });
}

export function getMeetingProviders(signal?: AbortSignal): Promise<MeetingProvidersResponse> {
  return requestMeetingIntegration(buildUrl("/providers"), { method: "GET" }, normalizeMeetingProvidersResponse, signal);
}

export function connectMeetingProvider(provider: string, signal?: AbortSignal): Promise<MeetingConnectResponse> {
  const safeProvider = validateProvider(provider);
  return requestMeetingIntegration(`${MEETINGS_BASE_PATH}/providers/${encodeURIComponent(safeProvider)}/connect`, { method: "POST" }, normalizeMeetingConnectResponse, signal);
}

export function disconnectMeetingProvider(provider: string, signal?: AbortSignal): Promise<MeetingDisconnectResponse> {
  const safeProvider = validateProvider(provider);
  return requestMeetingIntegration(`${MEETINGS_BASE_PATH}/providers/${encodeURIComponent(safeProvider)}`, { method: "DELETE" }, normalizeMeetingDisconnectResponse, signal);
}

export function getMeetingSettings(signal?: AbortSignal): Promise<MeetingSettings> {
  return requestMeetingIntegration(buildUrl("/settings"), { method: "GET" }, normalizeMeetingSettings, signal);
}

export function updateMeetingSettings(update: MeetingSettingsUpdate, signal?: AbortSignal): Promise<MeetingSettings> {
  const body: MeetingSettingsUpdate = {};
  if (Object.prototype.hasOwnProperty.call(update, "default_provider")) body.default_provider = update.default_provider ?? null;
  if (Object.prototype.hasOwnProperty.call(update, "auto_generate")) body.auto_generate = update.auto_generate ?? null;
  if (body.default_provider !== undefined && body.default_provider !== null) validateProvider(body.default_provider);
  if (body.auto_generate !== undefined && body.auto_generate !== null && typeof body.auto_generate !== "boolean") throw new Error("Automatic meeting generation must be boolean or null.");
  if (Object.keys(body).length === 0) throw new Error("At least one meeting setting must change.");
  return requestMeetingIntegration(buildUrl("/settings"), { method: "PUT", body: JSON.stringify(body) }, normalizeMeetingSettingsUpdate, signal);
}

export function getMeetingAudit(limit = 50, tenantId?: string, signal?: AbortSignal): Promise<MeetingAuditResponse> {
  return requestMeetingIntegration(buildMeetingAuditUrl(limit, tenantId), { method: "GET" }, normalizeMeetingAuditResponse, signal);
}

export function isSafeMeetingAuthorizationUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function meetingIntegrationErrorMessage(error: unknown): string {
  if (!(error instanceof MeetingIntegrationApiError)) return error instanceof Error ? error.message : "Meeting Integration is unavailable.";
  if (error.status === 401) return "Your session is no longer authorized for Meeting Integrations.";
  if (error.status === 403) return "Meeting Integrations are not authorized for this Enterprise account.";
  if (error.status === 409) return error.message || "The meeting provider connection could not be changed.";
  if (error.code === "INVALID_RESPONSE") return "Meeting Integration returned an invalid response.";
  return error.message;
}
