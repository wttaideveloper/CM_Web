import type { ServiceBookingStatusFilter } from "./service-booking-management";
import {
  normalizeServiceBookingDetailResponse,
  normalizeServiceBookingCancellationRequestListResponse,
  normalizeServiceBookingHistoryResponse,
  normalizeServiceBookingListResponse,
  normalizeServiceBookingRescheduleListResponse,
  type ServiceBookingCancellationRequestListResponse,
  type ServiceBookingCancellationDecisionPayload,
  type ServiceBookingCancellationRejectionPayload,
  type ServiceBookingDetail,
  type ServiceBookingHistoryItem,
  type ServiceBookingListResponse,
  type ServiceBookingReschedule,
  type UpdateServiceBookingStatusPayload,
} from "./service-booking.models.ts";
import { normalizeServiceBookingMeetingResponse, type ServiceBookingMeeting } from "./service-booking-meeting.models.ts";

export * from "./service-booking.models.ts";
export * from "./service-booking-meeting.models.ts";

export const SERVICE_BOOKING_PAGE_SIZE = 10;

export type GetEnterpriseServiceBookingsRequest = {
  enterpriseId: string;
  search?: string;
  /** Supports the Enterprise labels and the provider's documented status values. */
  statusFilter: ServiceBookingStatusFilter | string;
  serviceId?: string;
  paymentStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  page: number;
  pageSize?: number;
};

/** Uses the same documented Service Booking filters on the authenticated Provider assignment collection. */
export type GetProviderAssignedServiceBookingsRequest = Omit<GetEnterpriseServiceBookingsRequest, "enterpriseId">;

export type GetEnterpriseServiceBookingCancellationRequestsRequest = {
  enterpriseId: string;
  page: number;
  pageSize?: number;
};

export type ServiceBookingRescheduleProposalPayload = {
  new_starts_at: string;
  reason: string;
};

export type ServiceBookingRescheduleDecisionPayload = {
  reason?: string;
};

/** Represents a safe, status-aware read failure from the Service Booking API. */
export class ServiceBookingApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly source: "backend" | "next";

  constructor(message: string, status: number, code: string | null = null, source: "backend" | "next" = "backend") {
    super(message);
    this.name = "ServiceBookingApiError";
    this.status = status;
    this.code = code;
    this.source = source;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function buildServiceBookingListQuery(request: GetProviderAssignedServiceBookingsRequest): string {
  const query = new URLSearchParams();
  const search = request.search?.trim();
  if (search) query.set("q", search);

  if (request.statusFilter === "upcoming") query.set("when", "upcoming");
  if (request.statusFilter && request.statusFilter !== "all" && request.statusFilter !== "upcoming") {
    query.set("status", request.statusFilter);
  }
  if (request.serviceId?.trim()) query.set("service_id", request.serviceId.trim());
  if (request.paymentStatus?.trim()) query.set("payment_status", request.paymentStatus.trim());
  if (request.dateFrom?.trim()) query.set("date_from", request.dateFrom.trim());
  if (request.dateTo?.trim()) query.set("date_to", request.dateTo.trim());

  query.set("page", String(Math.max(1, Math.floor(request.page))));
  query.set("page_size", String(Math.max(1, Math.floor(request.pageSize ?? SERVICE_BOOKING_PAGE_SIZE))));
  return query.toString();
}

/** Builds the documented Enterprise Service Booking list query parameters. */
export function buildEnterpriseServiceBookingsUrl(
  request: GetEnterpriseServiceBookingsRequest,
): string {
  const enterpriseId = request.enterpriseId.trim();
  if (!enterpriseId) {
    throw new Error("An enterprise ID is required to load Service Bookings.");
  }

  return `/api/v1/enterprises/${encodeURIComponent(enterpriseId)}/service-bookings?${buildServiceBookingListQuery(request)}`;
}

/** Builds the authenticated Provider-assigned Service Booking collection URL. */
export function buildProviderAssignedServiceBookingsUrl(
  request: GetProviderAssignedServiceBookingsRequest,
): string {
  return `/api/v1/service-bookings/assigned?${buildServiceBookingListQuery(request)}`;
}

/** Returns a stable React Query key scoped to the authenticated enterprise and list state. */
export function enterpriseServiceBookingsQueryKey(request: GetEnterpriseServiceBookingsRequest) {
  return [
    "enterprise-service-bookings",
    request.enterpriseId,
    request.search?.trim() ?? "",
    request.statusFilter,
    request.serviceId?.trim() ?? "",
    request.paymentStatus?.trim() ?? "",
    request.dateFrom?.trim() ?? "",
    request.dateTo?.trim() ?? "",
    request.page,
    request.pageSize ?? SERVICE_BOOKING_PAGE_SIZE,
  ] as const;
}

export function providerAssignedServiceBookingsQueryKey(request: GetProviderAssignedServiceBookingsRequest) {
  return [
    "provider-assigned-service-bookings",
    request.search?.trim() ?? "",
    request.statusFilter,
    request.serviceId?.trim() ?? "",
    request.paymentStatus?.trim() ?? "",
    request.dateFrom?.trim() ?? "",
    request.dateTo?.trim() ?? "",
    request.page,
    request.pageSize ?? SERVICE_BOOKING_PAGE_SIZE,
  ] as const;
}

function bookingPath(bookingId: string, suffix = ""): string {
  const normalizedBookingId = bookingId.trim();
  if (!normalizedBookingId) {
    throw new Error("A booking ID is required to load Service Booking data.");
  }

  return `/api/v1/service-bookings/${encodeURIComponent(normalizedBookingId)}${suffix}`;
}

/** Builds the documented read-only booking detail path. */
export function buildServiceBookingDetailUrl(bookingId: string): string {
  return bookingPath(bookingId);
}

/** Builds the documented read-only booking history path. */
export function buildServiceBookingHistoryUrl(bookingId: string): string {
  return bookingPath(bookingId, "/history");
}

/** Builds the privileged booking-level meeting details path. */
export function buildServiceBookingMeetingUrl(bookingId: string): string {
  return bookingPath(bookingId, "/meeting");
}

/** Builds the documented Enterprise Admin meeting generation/retry path. */
export function buildServiceBookingMeetingGenerateUrl(bookingId: string): string {
  return bookingPath(bookingId, "/meeting/generate");
}

/** Builds the booking-specific reschedule history path. */
export function buildServiceBookingReschedulesUrl(bookingId: string): string {
  return bookingPath(bookingId, "/reschedules");
}

/** Builds the Enterprise-scoped cancellation-request collection using backend query names. */
export function buildEnterpriseServiceBookingCancellationRequestsUrl(
  request: GetEnterpriseServiceBookingCancellationRequestsRequest,
): string {
  const enterpriseId = request.enterpriseId.trim();
  if (!enterpriseId) {
    throw new Error("An enterprise ID is required to load cancellation requests.");
  }

  const query = new URLSearchParams();
  query.set("page", String(Math.max(1, Math.floor(request.page))));
  query.set("page_size", String(Math.max(1, Math.floor(request.pageSize ?? SERVICE_BOOKING_PAGE_SIZE))));

  return `/api/v1/enterprises/${encodeURIComponent(enterpriseId)}/service-bookings/cancellation-requests?${query.toString()}`;
}

export function enterpriseServiceBookingCancellationRequestsQueryKey(
  request: GetEnterpriseServiceBookingCancellationRequestsRequest,
) {
  return [
    "enterprise-service-booking-cancellation-requests",
    request.enterpriseId,
    request.page,
    request.pageSize ?? SERVICE_BOOKING_PAGE_SIZE,
  ] as const;
}

/** Builds the documented booking status mutation path. */
export function buildServiceBookingStatusUrl(bookingId: string): string {
  return bookingPath(bookingId, "/status");
}

/** Builds the documented cancellation approval path. */
export function buildServiceBookingCancellationApprovalUrl(bookingId: string): string {
  return bookingPath(bookingId, "/cancellation/approve");
}

/** Builds the documented cancellation rejection path. */
export function buildServiceBookingCancellationRejectionUrl(bookingId: string): string {
  return bookingPath(bookingId, "/cancellation/reject");
}

/** Builds the booking-specific Enterprise Admin proposal path. */
export function buildServiceBookingRescheduleProposalUrl(bookingId: string): string {
  return bookingPath(bookingId, "/reschedule-proposals");
}

/** Builds the reschedule-record decision path for the supplied action. */
export function buildServiceBookingRescheduleDecisionUrl(
  rescheduleId: string,
  action: "accept" | "decline" | "withdraw",
): string {
  const normalizedId = rescheduleId.trim();
  if (!normalizedId) throw new Error("A reschedule ID is required.");
  return `/api/v1/service-bookings/reschedules/${encodeURIComponent(normalizedId)}/${action}`;
}

/** Builds the shared collection path used by the Enterprise Admin booking POST. */
export function buildServiceBookingCreateUrl(): string {
  return "/api/v1/service-bookings";
}

export async function readServiceBookingApiError(response: Response): Promise<ServiceBookingApiError> {
  const contentType = response.headers?.get("content-type") ?? "";
  let rawBody = "";
  let body: unknown = null;

  if (typeof response.text === "function") {
    rawBody = await response.text().catch(() => "");
    try {
      body = rawBody ? JSON.parse(rawBody) as unknown : null;
    } catch {
      body = null;
    }
  } else {
    body = await response.json().catch(() => null) as unknown;
  }

  if (
    response.status === 404 &&
    contentType.includes("text/html") &&
    /This page could not be found|NEXT_NOT_FOUND/i.test(rawBody)
  ) {
    return new ServiceBookingApiError(
      "The Enterprise Admin booking proxy route was not found.",
      response.status,
      "NEXT_ROUTE_NOT_FOUND",
      "next",
    );
  }

  const detail = isRecord(body) ? body.detail : undefined;
  const code = isRecord(detail) && typeof detail.code === "string" ? detail.code : null;
  const message = typeof detail === "string" && detail.trim()
    ? detail.trim().slice(0, 300)
    : isRecord(detail) && typeof detail.message === "string" && detail.message.trim()
      ? detail.message.trim().slice(0, 300)
      : rawBody.trim() && !contentType.includes("text/html")
        ? rawBody.trim().slice(0, 300)
      : `Unable to load Service Bookings (HTTP ${response.status}).`;

  return new ServiceBookingApiError(message, response.status, code);
}

async function getServiceBookingJson(bookingId: string, suffix: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(bookingPath(bookingId, suffix), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw await readServiceBookingApiError(response);
  }

  return response.json();
}

/** Loads one backend-paginated Enterprise Service Booking page with request cancellation support. */
export async function getEnterpriseServiceBookings(
  request: GetEnterpriseServiceBookingsRequest,
  signal?: AbortSignal,
): Promise<ServiceBookingListResponse> {
  const response = await fetch(buildEnterpriseServiceBookingsUrl(request), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw await readServiceBookingApiError(response);
  }

  return normalizeServiceBookingListResponse(await response.json());
}

/** Loads one backend-paginated Provider-assigned Service Booking page. */
export async function getProviderAssignedServiceBookings(
  request: GetProviderAssignedServiceBookingsRequest,
  signal?: AbortSignal,
): Promise<ServiceBookingListResponse> {
  const response = await fetch(buildProviderAssignedServiceBookingsUrl(request), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw await readServiceBookingApiError(response);
  }

  return normalizeServiceBookingListResponse(await response.json());
}

/** Loads every page for one Provider date range without converting partial pagination into a complete schedule. */
export async function getAllProviderAssignedServiceBookings(
  request: GetProviderAssignedServiceBookingsRequest,
  signal?: AbortSignal,
): Promise<ServiceBookingListResponse> {
  const firstPage = await getProviderAssignedServiceBookings({ ...request, page: 1 }, signal);
  const totalPages = Math.max(1, Math.ceil(firstPage.total / firstPage.page_size));
  const pages = [firstPage];

  for (let page = 2; page <= totalPages; page += 1) {
    pages.push(await getProviderAssignedServiceBookings({ ...request, page }, signal));
  }

  return {
    ...firstPage,
    items: pages.flatMap((page) => page.items),
  };
}

/** Loads one read-only Service Booking detail for the authenticated Enterprise context. */
export async function getServiceBookingDetail(
  bookingId: string,
  signal?: AbortSignal,
): Promise<ServiceBookingDetail> {
  return normalizeServiceBookingDetailResponse(await getServiceBookingJson(bookingId, "", signal));
}

/** Loads one read-only Service Booking status history. */
export async function getServiceBookingHistory(
  bookingId: string,
  signal?: AbortSignal,
): Promise<ServiceBookingHistoryItem[]> {
  return normalizeServiceBookingHistoryResponse(await getServiceBookingJson(bookingId, "/history", signal));
}

/** Loads booking-level meeting details for authorized Enterprise and Provider surfaces. */
export async function getServiceBookingMeeting(
  bookingId: string,
  signal?: AbortSignal,
): Promise<ServiceBookingMeeting> {
  return normalizeServiceBookingMeetingResponse(await getServiceBookingJson(bookingId, "/meeting", signal));
}

/** Creates or retries one booking meeting without invoking generation during reads. */
export async function generateServiceBookingMeeting(
  bookingId: string,
  signal?: AbortSignal,
): Promise<ServiceBookingMeeting> {
  const response = await fetch(buildServiceBookingMeetingGenerateUrl(bookingId), {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
  return normalizeServiceBookingMeetingResponse(await response.json());
}

/** Converts documented meeting-generation failures to safe, actionable UI copy. */
export function serviceBookingMeetingGenerationErrorMessage(error: unknown): string {
  if (!(error instanceof ServiceBookingApiError)) return "Meeting generation failed. The existing fallback remains available.";
  if (error.status === 401 || error.status === 403) return "You are not authorized to generate this booking meeting.";
  if (error.status === 409) return error.message || "Meeting generation is unavailable until a connected provider is selected.";
  if (error.status === 422) return "The booking meeting generation request was rejected by the backend.";
  return error.message || "Meeting generation failed. The existing fallback remains available.";
}

/** Loads the booking-specific reschedule records in backend order. */
export async function getServiceBookingReschedules(
  bookingId: string,
  signal?: AbortSignal,
): Promise<ServiceBookingReschedule[]> {
  return normalizeServiceBookingRescheduleListResponse(await getServiceBookingJson(bookingId, "/reschedules", signal));
}

/** Creates one Enterprise Admin proposal without interpreting an undocumented response body. */
export async function createServiceBookingRescheduleProposal(
  bookingId: string,
  payload: ServiceBookingRescheduleProposalPayload,
): Promise<void> {
  const newStartsAt = payload.new_starts_at.trim();
  const reason = payload.reason.trim();
  if (!newStartsAt) throw new Error("A proposed appointment time is required.");
  if (!reason) throw new Error("A reschedule reason is required.");

  const response = await fetch(buildServiceBookingRescheduleProposalUrl(bookingId), {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ new_starts_at: newStartsAt, reason }),
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
}

async function postServiceBookingRescheduleDecision(
  rescheduleId: string,
  action: "accept" | "decline" | "withdraw",
  payload: ServiceBookingRescheduleDecisionPayload = {},
): Promise<void> {
  const reason = payload.reason?.trim();
  const request: RequestInit = {
    method: "POST",
    cache: "no-store",
    credentials: "include",
  };
  if (reason) {
    request.headers = { "Content-Type": "application/json" };
    request.body = JSON.stringify({ reason });
  }

  const response = await fetch(buildServiceBookingRescheduleDecisionUrl(rescheduleId, action), request);
  if (!response.ok) throw await readServiceBookingApiError(response);
}

/** Accepts a pending customer reschedule request. */
export async function acceptServiceBookingReschedule(
  rescheduleId: string,
  payload: ServiceBookingRescheduleDecisionPayload = {},
): Promise<void> {
  return postServiceBookingRescheduleDecision(rescheduleId, "accept", payload);
}

/** Declines a pending customer reschedule request. */
export async function declineServiceBookingReschedule(
  rescheduleId: string,
  payload: ServiceBookingRescheduleDecisionPayload = {},
): Promise<void> {
  return postServiceBookingRescheduleDecision(rescheduleId, "decline", payload);
}

/** Withdraws a pending Enterprise Admin proposal. */
export async function withdrawServiceBookingReschedule(
  rescheduleId: string,
  payload: ServiceBookingRescheduleDecisionPayload = {},
): Promise<void> {
  return postServiceBookingRescheduleDecision(rescheduleId, "withdraw", payload);
}

/** Loads one backend-paginated Enterprise cancellation-request page. */
export async function getEnterpriseServiceBookingCancellationRequests(
  request: GetEnterpriseServiceBookingCancellationRequestsRequest,
  signal?: AbortSignal,
): Promise<ServiceBookingCancellationRequestListResponse> {
  const response = await fetch(buildEnterpriseServiceBookingCancellationRequestsUrl(request), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
  return normalizeServiceBookingCancellationRequestListResponse(await response.json());
}

/** Updates a booking status exactly once; callers must not retry this mutation automatically. */
export async function updateServiceBookingStatus(
  bookingId: string,
  payload: UpdateServiceBookingStatusPayload,
): Promise<ServiceBookingDetail> {
  const status = payload.status.trim();
  if (!status) throw new Error("A booking status is required.");

  const response = await fetch(buildServiceBookingStatusUrl(bookingId), {
    method: "PATCH",
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status,
      ...(payload.reason?.trim() ? { reason: payload.reason.trim() } : {}),
    }),
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
  return normalizeServiceBookingDetailResponse(await response.json());
}

async function postCancellationDecision(
  url: string,
  payload: ServiceBookingCancellationDecisionPayload | ServiceBookingCancellationRejectionPayload,
): Promise<ServiceBookingDetail> {
  const reason = payload.reason?.trim();
  const response = await fetch(url, {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reason ? { reason } : {}),
  });

  if (!response.ok) throw await readServiceBookingApiError(response);
  return normalizeServiceBookingDetailResponse(await response.json());
}

/** Approves a cancellation using only the documented optional reason field. */
export async function approveServiceBookingCancellation(
  bookingId: string,
  payload: ServiceBookingCancellationDecisionPayload = {},
): Promise<ServiceBookingDetail> {
  return postCancellationDecision(buildServiceBookingCancellationApprovalUrl(bookingId), payload);
}

/** Rejects a cancellation and requires the documented minimum reason length. */
export async function rejectServiceBookingCancellation(
  bookingId: string,
  payload: ServiceBookingCancellationRejectionPayload,
): Promise<ServiceBookingDetail> {
  const reason = payload.reason.trim();
  if (reason.length < 3) throw new Error("A rejection reason must contain at least 3 non-whitespace characters.");
  return postCancellationDecision(buildServiceBookingCancellationRejectionUrl(bookingId), { reason });
}

export function serviceBookingCancellationDecisionErrorMessage(error: unknown): string {
  if (!(error instanceof ServiceBookingApiError)) return "The cancellation decision could not be submitted. Try again.";
  if (error.source === "next" || error.code === "NEXT_ROUTE_NOT_FOUND") return "The Enterprise Admin cancellation proxy route was not found.";
  if (error.status === 400 || error.status === 422) return error.message || "The cancellation decision failed backend validation.";
  if (error.status === 401) return "Your session is no longer authorized to manage this cancellation.";
  if (error.status === 403) return "You are not authorized to manage this cancellation.";
  if (error.status === 404) return "This booking or cancellation request is no longer available.";
  if (error.status === 409) return error.message || "This cancellation request has already changed. Refresh before trying again.";
  return error.message || "The cancellation decision could not be submitted. Try again.";
}

/** Maps documented rescheduling conflicts to actionable Enterprise Admin copy. */
export function serviceBookingRescheduleErrorMessage(error: unknown): string {
  if (!(error instanceof ServiceBookingApiError)) return "The reschedule action could not be completed. Try again.";
  if (error.source === "next" || error.code === "NEXT_ROUTE_NOT_FOUND") return "The Service Booking proxy route was not found.";
  if (error.status === 401) return "Your session is no longer authorized to manage this reschedule.";
  if (error.status === 403 || error.code === "NOT_ALLOWED" || error.code === "SUPER_ADMIN_READ_ONLY") return "You are not authorized to manage this reschedule.";
  if (error.status === 404) return "This booking or reschedule is no longer available.";
  switch (error.code) {
    case "RESCHEDULE_NOT_ALLOWED": return "Rescheduling is not allowed for this booking.";
    case "RESCHEDULE_TOO_LATE": return "The reschedule request is too close to the original appointment.";
    case "RESCHEDULE_LIMIT_REACHED": return "The reschedule limit for this booking has been reached.";
    case "RESCHEDULE_ALREADY_OPEN": return "This booking already has an active reschedule.";
    case "RESCHEDULE_EXPIRED": return "This reschedule has expired.";
    case "RESCHEDULE_NOT_PENDING": return "This reschedule is no longer pending.";
    case "SLOT_FULL": return "The selected slot is full. Choose another slot.";
    case "SLOT_BLOCKED": return "The selected slot is blocked. Choose another slot.";
    case "SLOT_NOT_BOOKABLE": return "The selected slot is not bookable.";
    case "SLOT_NOT_OFFERED": return "The selected slot is no longer offered.";
    case "PROVIDER_UNAVAILABLE": return "The provider is unavailable for the selected slot.";
    case "SAME_TIME": return "Choose a different appointment time.";
    case "INVALID_STARTS_AT": return "The proposed appointment time is invalid.";
    case "REASON_REQUIRED": return "A reschedule reason is required.";
  }
  if (error.status === 409) return error.message || "The reschedule conflict must be resolved before trying again.";
  if (error.status === 400 || error.status === 422) {
    return error.message || "The reschedule details failed backend validation.";
  }
  return error.message || "The reschedule action could not be completed. Try again.";
}

export function serviceBookingStatusErrorMessage(error: unknown): string {
  if (!(error instanceof ServiceBookingApiError)) return "The booking status could not be updated. Try again.";
  if (error.source === "next" || error.code === "NEXT_ROUTE_NOT_FOUND") {
    return "The booking status proxy route was not found.";
  }
  if (error.status === 400 || error.status === 422) return error.message || "The status change failed backend validation.";
  if (error.status === 401) return "Your session is no longer authorized to update this booking.";
  if (error.status === 403) return "You are not authorized to update this booking.";
  if (error.status === 404) return "This booking is no longer available.";
  if (error.status === 409 && error.code === "INVALID_TRANSITION") return error.message || "This booking transition is no longer permitted. Reload and try again.";
  if (error.status === 409 && error.code === "PAYMENT_REQUIRED") return error.message || "This booking cannot be approved until payment requirements are satisfied.";
  if (error.status === 409) return error.message || "The booking status changed elsewhere. Reload and try again.";
  return error.message || "The booking status could not be updated. Try again.";
}
