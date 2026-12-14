import { readServiceBookingApiError, ServiceBookingApiError } from "./service-booking.service";
import {
  normalizeServiceBookingCalendarResponse,
  type ServiceBookingCalendarResponse,
} from "./service-booking-calendar.models.ts";

/** Describes the documented date-range and allowlisted calendar filters. */
export type GetEnterpriseServiceBookingCalendarRequest = {
  enterpriseId: string;
  dateFrom: string;
  dateTo: string;
  timezone?: string;
  providerId?: string;
  serviceId?: string;
  statuses?: readonly string[];
  includeCancelled?: boolean;
};

export type GetProviderServiceBookingCalendarRequest = Omit<GetEnterpriseServiceBookingCalendarRequest, "enterpriseId" | "providerId">;

/** Builds the documented Enterprise Service Booking calendar URL using allowlisted filters. */
export function buildEnterpriseServiceBookingCalendarUrl(request: GetEnterpriseServiceBookingCalendarRequest): string {
  const enterpriseId = request.enterpriseId.trim();
  if (!enterpriseId) throw new Error("An enterprise ID is required to load the Service Booking calendar.");
  if (!request.dateFrom || !request.dateTo) throw new Error("A calendar date range is required.");

  const query = new URLSearchParams({ date_from: request.dateFrom, date_to: request.dateTo });
  if (request.timezone?.trim()) query.set("timezone", request.timezone.trim());
  if (request.providerId?.trim()) query.set("provider_id", request.providerId.trim());
  if (request.serviceId?.trim()) query.set("service_id", request.serviceId.trim());
  const statuses = request.statuses?.map((status) => status.trim()).filter(Boolean);
  if (statuses?.length) query.set("status", statuses.join(","));
  if (request.includeCancelled) query.set("include_cancelled", "true");

  return `/api/v1/enterprises/${encodeURIComponent(enterpriseId)}/service-bookings/calendar?${query.toString()}`;
}

/** Builds the authenticated Provider-assigned calendar URL without accepting a provider_id filter. */
export function buildProviderServiceBookingCalendarUrl(request: GetProviderServiceBookingCalendarRequest): string {
  if (!request.dateFrom || !request.dateTo) throw new Error("A calendar date range is required.");
  const query = new URLSearchParams({ date_from: request.dateFrom, date_to: request.dateTo });
  if (request.timezone?.trim()) query.set("timezone", request.timezone.trim());
  if (request.serviceId?.trim()) query.set("service_id", request.serviceId.trim());
  const statuses = request.statuses?.map((status) => status.trim()).filter(Boolean);
  if (statuses?.length) query.set("status", statuses.join(","));
  if (request.includeCancelled) query.set("include_cancelled", "true");
  return `/api/v1/service-bookings/assigned/calendar?${query.toString()}`;
}

/** Returns a query key scoped to every calendar range and backend-supported filter. */
export function enterpriseServiceBookingCalendarQueryKey(request: GetEnterpriseServiceBookingCalendarRequest) {
  return [
    "enterprise-service-booking-calendar",
    request.enterpriseId,
    request.dateFrom,
    request.dateTo,
    request.timezone ?? "",
    request.providerId ?? "",
    request.serviceId ?? "",
    request.statuses?.join(",") ?? "",
    request.includeCancelled ?? false,
  ] as const;
}

export function providerServiceBookingCalendarQueryKey(request: GetProviderServiceBookingCalendarRequest) {
  return [
    "provider-service-booking-calendar",
    request.dateFrom,
    request.dateTo,
    request.timezone ?? "",
    request.serviceId ?? "",
    request.statuses?.join(",") ?? "",
    request.includeCancelled ?? false,
  ] as const;
}

/** Loads and strictly normalizes one complete Enterprise Service Booking calendar range. */
export async function getEnterpriseServiceBookingCalendar(
  request: GetEnterpriseServiceBookingCalendarRequest,
  signal?: AbortSignal,
): Promise<ServiceBookingCalendarResponse> {
  const response = await fetch(buildEnterpriseServiceBookingCalendarUrl(request), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
  return normalizeServiceBookingCalendarResponse(await response.json());
}

export async function getProviderServiceBookingCalendar(
  request: GetProviderServiceBookingCalendarRequest,
  signal?: AbortSignal,
): Promise<ServiceBookingCalendarResponse> {
  const response = await fetch(buildProviderServiceBookingCalendarUrl(request), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
  return normalizeServiceBookingCalendarResponse(await response.json());
}

/** Maps calendar-specific backend errors to contextual UI copy without exposing raw response data. */
export function serviceBookingCalendarErrorMessage(error: unknown, scope: "enterprise" | "provider" = "enterprise"): string {
  if (!(error instanceof ServiceBookingApiError)) return "The Service Booking calendar could not be loaded. Try again.";
  if (error.status === 401) return "Your session is no longer authorized to view the Service Booking calendar.";
  if (error.status === 403) return scope === "provider" ? "You are not authorized to view your assigned Service calendar." : "You are not authorized to view this enterprise calendar.";
  if (error.status === 422 && error.code === "RANGE_TOO_LONG") return "Choose a narrower calendar date range.";
  if (error.status === 422 && error.code === "TOO_MANY_ENTRIES") return "Too many bookings match this range. Choose a narrower range or add a filter.";
  return error.message || "The Service Booking calendar could not be loaded. Try again.";
}
