import { serviceBookingCopy } from "./service-booking-copy.en.ts";
import type { ServiceBookingDetail, ServiceBookingPaymentStatus } from "./service-booking.models.ts";

export type ServiceBookingStatusFilter = keyof typeof serviceBookingCopy.statusFilters;

export type ServiceBookingColumnKey = keyof typeof serviceBookingCopy.columns;

export const serviceBookingStatusFilters: readonly ServiceBookingStatusFilter[] = [
  "all",
  "upcoming",
  "completed",
  "cancelled",
];

export const serviceBookingPaymentStatusFilters: readonly ServiceBookingPaymentStatus[] = [
  "not_required",
  "unpaid",
  "paid",
  "refunded",
  "partially_refunded",
];

export const serviceBookingColumnKeys: readonly ServiceBookingColumnKey[] = [
  "reference",
  "customer",
  "service",
  "provider",
  "dateTime",
  "deliveryMode",
  "bookingStatus",
  "paymentStatus",
  "details",
];

const SERVICE_BOOKING_ATTENDANCE_STATUSES = ["in_progress", "completed", "no_show"] as const;
const SERVICE_BOOKING_SUPPORTED_ACTION_STATUSES = new Set([
  "pending",
  "pending_approval",
  "confirmed",
  "in_progress",
  "completed",
  "cancellation_requested",
  "cancelled",
  "no_show",
  "expired",
]);

export type ServiceBookingApprovalState = "awaiting_approval" | "awaiting_payment" | null;

/** Identifies records created under the retired Enterprise approval workflow. */
export function isServiceBookingLegacyApprovalRecord(
  booking: Pick<ServiceBookingDetail, "status" | "stage">,
): boolean {
  return booking.status === "pending_approval" || booking.stage === "legacy_pending_approval" || booking.stage === "pending_approval";
}

/** Classifies customer-created pending bookings without treating every pending record as approval work. */
export function getServiceBookingApprovalState(
  booking: Pick<ServiceBookingDetail, "status" | "stage" | "payment_status" | "hold_expires_at" | "created_by_role">,
): ServiceBookingApprovalState {
  if (booking.created_by_role !== "customer" || (booking.status !== "pending" && booking.status !== "pending_approval")) return null;

  if (booking.payment_status === "unpaid" && booking.hold_expires_at !== null) {
    return "awaiting_payment";
  }

  if (isServiceBookingLegacyApprovalRecord(booking) && (booking.payment_status === "not_required" || booking.payment_status === "paid") && booking.hold_expires_at === null) {
    return "awaiting_approval";
  }

  return null;
}

/** Enables approval controls only for transitions explicitly returned by the backend. */
export function getServiceBookingApprovalActions(
  booking: Pick<ServiceBookingDetail, "status" | "stage" | "payment_status" | "hold_expires_at" | "created_by_role" | "allowed_statuses">,
): { canApprove: boolean; canDecline: boolean; state: ServiceBookingApprovalState } {
  const state = getServiceBookingApprovalState(booking);
  const allowedStatuses = booking.allowed_statuses ?? [];

  return {
    state,
    canApprove: state === "awaiting_approval" && allowedStatuses.includes("confirmed"),
    canDecline: state === "awaiting_approval" && allowedStatuses.includes("cancelled"),
  };
}

/** Requires a backend-compatible decline reason before submitting the cancellation transition. */
export function isValidServiceBookingDeclineReason(reason: string): boolean {
  return reason.trim().length >= 3;
}

/** Requires a non-empty reason for a direct Enterprise cancellation without adding a backend length rule. */
export function isValidServiceBookingCancellationReason(reason: string): boolean {
  return reason.trim().length > 0;
}

const SAFE_SERVICE_BOOKING_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/;

/** Accepts only route-safe booking identifiers from a notification deep link. */
export function isSafeServiceBookingId(value: string | null | undefined): value is string {
  return typeof value === "string" && SAFE_SERVICE_BOOKING_ID_PATTERN.test(value.trim());
}

/** Reads a validated booking identifier from the frontend-only booking query parameter. */
export function readServiceBookingIdQueryParam(value: string | null): string | null {
  return isSafeServiceBookingId(value) ? value.trim() : null;
}

/** Returns the stable label for a supported booking status filter. */
export function getServiceBookingStatusLabel(filter: ServiceBookingStatusFilter): string {
  return serviceBookingCopy.statusFilters[filter];
}

/** Keeps status actions backend-authoritative; the frontend only removes the current status. */
export function getServiceBookingAllowedNextStatuses(currentStatus: string, allowedStatuses: readonly string[] | null | undefined): string[] {
  if (!allowedStatuses) return [];
  return [...new Set(allowedStatuses)].filter(
    (status) => status !== currentStatus && SERVICE_BOOKING_SUPPORTED_ACTION_STATUSES.has(status),
  );
}

/** Returns only the confirmed Enterprise attendance actions from the backend allowlist. */
export function getServiceBookingAttendanceStatuses(
  currentStatus: string,
  allowedStatuses: readonly string[] | null | undefined,
): string[] {
  if (!allowedStatuses) return [];
  return SERVICE_BOOKING_ATTENDANCE_STATUSES.filter(
    (status) => status !== currentStatus && allowedStatuses.includes(status),
  );
}

/** Returns true only while the backend still describes a cancellable pending request. */
export function isServiceBookingCancellationEligible(requestStatus: string, bookingStatus: string): boolean {
  return requestStatus === "pending" && bookingStatus === "cancellation_requested";
}

/** Paid or partially refunded bookings stay approval-blocked until refund integration is verified. */
export function isServiceBookingCancellationApprovalAllowed(paymentStatus: string): boolean {
  return paymentStatus !== "paid" && paymentStatus !== "partially_refunded";
}

/** Returns a safe empty-state message without implying that records were queried. */
export function getServiceBookingEmptyState(): { title: string; description: string } {
  return {
    title: serviceBookingCopy.emptyTitle,
    description: serviceBookingCopy.emptyDescription,
  };
}

/** Formats a future API page label without calculating totals that are not provided. */
export function getServiceBookingPageLabel(page: number): string {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  return serviceBookingCopy.pageLabel.replace("{{page}}", String(safePage));
}

/** Formats pagination metadata returned by the booking list endpoint. */
export function getServiceBookingPageSummary(page: number, total: number, pageSize: number): string {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeTotal = Number.isInteger(total) && total >= 0 ? total : 0;
  const safePageSize = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : 1;
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));

  return serviceBookingCopy.pageSummary
    .replace("{{page}}", String(safePage))
    .replace("{{totalPages}}", String(totalPages));
}

/** Formats documented enum values for readable, stable table labels. */
export function formatServiceBookingEnum(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Formats a booking appointment without changing the ISO values. */
export function formatServiceBookingAppointment(
  startsAt: string,
  endsAt: string,
  timezone: string,
  displayTimeZone: string | null | undefined = timezone,
): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const timezoneLabel = displayTimeZone ? ` (${displayTimeZone})` : "";
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return `${startsAt} – ${endsAt}${timezoneLabel}`;

  try {
    const dateFormatter = new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      ...(displayTimeZone ? { timeZone: displayTimeZone } : {}),
    });
    const timeFormatter = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      ...(displayTimeZone ? { timeZone: displayTimeZone } : {}),
    });
    return `${dateFormatter.format(start)} · ${timeFormatter.format(start)} – ${timeFormatter.format(end)}${timezoneLabel}`;
  } catch {
    return `${start.toLocaleDateString()} · ${start.toLocaleTimeString()} – ${end.toLocaleTimeString()}${timezoneLabel}`;
  }
}
