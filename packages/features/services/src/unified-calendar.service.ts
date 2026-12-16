import { normalizeUnifiedCalendarFeed, type UnifiedCalendarFeed, type UnifiedCalendarModule } from "./unified-calendar.models.ts";

export type UnifiedCalendarRole = "enterprise" | "provider";
export type GetUnifiedCalendarRequest = {
  role: UnifiedCalendarRole;
  enterpriseId?: string;
  dateFrom: string;
  dateTo: string;
  timezone?: string;
  modules?: readonly UnifiedCalendarModule[];
  providerId?: string;
  serviceId?: string;
  eventId?: string;
  trainingId?: string;
  includeCancelled?: boolean;
};

export class UnifiedCalendarApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "UnifiedCalendarApiError";
  }
}

const MODULES = new Set<UnifiedCalendarModule>(["service", "event", "training"]);

/** Builds the single documented Unified Calendar GET path with role-aware filters. */
export function buildUnifiedCalendarUrl(request: GetUnifiedCalendarRequest): string {
  if (!request.dateFrom || !request.dateTo) throw new Error("A calendar date range is required.");
  const query = new URLSearchParams({ date_from: request.dateFrom, date_to: request.dateTo });
  if (request.timezone?.trim()) query.set("timezone", request.timezone.trim());
  const modules = request.modules?.filter((module) => MODULES.has(module));
  if (modules?.length) query.set("modules", modules.join(","));
  if (request.role === "enterprise") {
    if (!request.enterpriseId?.trim()) throw new Error("An enterprise ID is required for the Enterprise Calendar.");
    query.set("enterprise_id", request.enterpriseId.trim());
    if (request.providerId?.trim()) query.set("provider_id", request.providerId.trim());
  }
  if (request.serviceId?.trim()) query.set("service_id", request.serviceId.trim());
  if (request.eventId?.trim()) query.set("event_id", request.eventId.trim());
  if (request.trainingId?.trim()) query.set("training_id", request.trainingId.trim());
  if (request.includeCancelled) query.set("include_cancelled", "true");
  return `/api/v1/calendar?${query.toString()}`;
}

export function unifiedCalendarQueryKey(request: GetUnifiedCalendarRequest) {
  return ["unified-calendar", request.role, request.enterpriseId ?? "", request.dateFrom, request.dateTo, request.timezone ?? "", request.modules?.join(",") ?? "", request.providerId ?? "", request.serviceId ?? "", request.eventId ?? "", request.trainingId ?? "", request.includeCancelled ?? false] as const;
}

export async function getUnifiedCalendar(request: GetUnifiedCalendarRequest, signal?: AbortSignal): Promise<UnifiedCalendarFeed> {
  const response = await fetch(buildUnifiedCalendarUrl(request), { method: "GET", credentials: "include", cache: "no-store", signal });
  if (!response.ok) {
    let payload: { code?: unknown; detail?: unknown; message?: unknown } = {};
    try { payload = await response.json() as typeof payload; } catch { /* preserve status-only error */ }
    const message = typeof payload.detail === "string" ? payload.detail : typeof payload.message === "string" ? payload.message : "The Unified Calendar could not be loaded.";
    throw new UnifiedCalendarApiError(response.status, typeof payload.code === "string" ? payload.code : null, message);
  }
  let feed: UnifiedCalendarFeed;
  try {
    feed = normalizeUnifiedCalendarFeed(await response.json());
  } catch {
    throw new UnifiedCalendarApiError(502, "INVALID_RESPONSE", "The Unified Calendar returned malformed data.");
  }
  const expectedScope = request.role === "provider" ? "assigned" : "business";
  if (feed.scope !== expectedScope) throw new UnifiedCalendarApiError(403, "UNEXPECTED_SCOPE", "The calendar response scope does not match the authorized role.");
  return feed;
}

export function unifiedCalendarErrorMessage(error: unknown, role: UnifiedCalendarRole): string {
  if (!(error instanceof UnifiedCalendarApiError)) return "The Unified Calendar could not be loaded. Try again.";
  if (error.status === 401) return "Your session is no longer authorized to view the Unified Calendar.";
  if (error.status === 403) return role === "provider" ? "You are not authorized to view your assigned calendar." : "You are not authorized to view this enterprise calendar.";
  if (error.code === "INVALID_RESPONSE") return "The Unified Calendar returned an invalid response. Try again later.";
  if (error.code === "RANGE_TOO_LONG") return "Choose a calendar range of 62 days or fewer.";
  if (error.code === "TOO_MANY_ENTRIES") return "Too many calendar entries match this range. Choose a narrower range or filter.";
  if (error.code === "INVALID_TIMEZONE") return "The selected calendar timezone is not supported.";
  return error.message;
}
