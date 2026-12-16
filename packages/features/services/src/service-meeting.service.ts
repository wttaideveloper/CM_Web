import {
  SERVICE_MEETING_PROVIDERS,
  normalizeServiceMeetingSettings,
  type ServiceMeetingProvider,
  type ServiceMeetingSettings,
  type ServiceMeetingSettingsUpdate,
} from "./service-meeting.models.ts";

const SERVICE_MEETING_API_BASE = "/api/v1/meetings/services";

export class ServiceMeetingApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status: number, code: string | null = null) {
    super(message);
    this.name = "ServiceMeetingApiError";
    this.status = status;
    this.code = code;
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorDetail(value: unknown): { message: string | null; code: string | null } {
  if (!isRecord(value)) return { message: null, code: null };
  const detail = value.detail;
  if (typeof detail === "string" && detail.trim()) return { message: detail.trim(), code: null };
  if (isRecord(detail)) {
    return {
      message: typeof detail.message === "string" && detail.message.trim() ? detail.message.trim() : null,
      code: typeof detail.code === "string" ? detail.code : null,
    };
  }
  return {
    message: typeof value.message === "string" && value.message.trim() ? value.message.trim() : null,
    code: typeof value.code === "string" ? value.code : null,
  };
}

function serviceMeetingUrl(serviceId: string): string {
  const id = serviceId.trim();
  if (!id) throw new Error("A Service id is required.");
  return `${SERVICE_MEETING_API_BASE}/${encodeURIComponent(id)}`;
}

export function buildServiceMeetingSettingsUrl(serviceId: string): string {
  return serviceMeetingUrl(serviceId);
}

async function parseResponse(response: Response): Promise<unknown> {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = errorDetail(data);
    throw new ServiceMeetingApiError(
      detail.message || `Service meeting settings request failed (${response.status} ${response.statusText}).`,
      response.status,
      detail.code,
    );
  }
  return data;
}

export async function getServiceMeetingSettings(
  serviceId: string,
  signal?: AbortSignal,
): Promise<ServiceMeetingSettings> {
  const response = await fetch(serviceMeetingUrl(serviceId), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });
  return normalizeServiceMeetingSettings(await parseResponse(response));
}

function normalizeUpdate(update: ServiceMeetingSettingsUpdate): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const allowedKeys = ["provider", "auto_generate", "manual_link", "manual_passcode", "manual_instructions"] as const;

  for (const key of allowedKeys) {
    if (!(key in update)) continue;
    const value = update[key];
    if (key === "provider" && value !== null && !SERVICE_MEETING_PROVIDERS.includes(value as ServiceMeetingProvider)) {
      throw new Error("The Service meeting provider is invalid.");
    }
    if (key === "auto_generate" && value !== null && typeof value !== "boolean") {
      throw new Error("The Service meeting automatic-generation setting is invalid.");
    }
    if (key !== "provider" && key !== "auto_generate" && value !== null && typeof value !== "string") {
      throw new Error(`The Service meeting ${key} is invalid.`);
    }
    body[key] = value;
  }

  if (Object.keys(body).length === 0) {
    throw new Error("At least one Service meeting setting must change.");
  }
  return body;
}

export async function updateServiceMeetingSettings(
  serviceId: string,
  update: ServiceMeetingSettingsUpdate,
  signal?: AbortSignal,
): Promise<ServiceMeetingSettings> {
  const response = await fetch(serviceMeetingUrl(serviceId), {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(normalizeUpdate(update)),
    signal,
  });
  return normalizeServiceMeetingSettings(await parseResponse(response));
}
