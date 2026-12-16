import { formatNotificationDateTime } from "./backend-timestamp.ts";

/** Notification fields accepted by the Service Booking formatter. */
export interface ServiceBookingNotificationInput {
  notification_type?: string | null;
  category?: string | null;
  title?: string | null;
  body?: string | null;
  message?: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  booking_id?: string | null;
  service_id?: string | null;
  service_name?: string | null;
  starts_at?: string | null;
  delivery_mode?: string | null;
  status?: string | null;
  metadata?: Record<string, unknown> | null;
  data?: Record<string, unknown> | null;
}
/** Display-safe Service Booking notification details derived only from backend metadata. */
export interface ServiceBookingNotificationDetails {
  title: string;
  message: string;
  bookingId: string | null;
  serviceId: string | null;
  serviceName: string | null;
  status: string | null;
  appointment: string | null;
  deliveryMode: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function readNotificationData(notification: ServiceBookingNotificationInput): Record<string, unknown> {
  const envelope = {
    entity_type: notification.entity_type,
    entity_id: notification.entity_id,
    booking_id: notification.booking_id,
    service_id: notification.service_id,
    service_name: notification.service_name,
    starts_at: notification.starts_at,
    delivery_mode: notification.delivery_mode,
    status: notification.status,
  };
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};

  return {
    ...envelope,
    ...(isRecord(metadata.metadata) ? metadata.metadata : {}),
    ...(isRecord(metadata.data) ? metadata.data : {}),
    ...metadata,
    ...(isRecord(data.metadata) ? data.metadata : {}),
    ...(isRecord(data.data) ? data.data : {}),
    ...data,
  };
}

function normalizeDisplayText(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.length > 200 ? `${normalized.slice(0, 197)}...` : normalized;
}

function isAlreadyDisplayed(value: string | null, title: string, message: string): boolean {
  return Boolean(value && `${title} ${message}`.toLocaleLowerCase().includes(value.toLocaleLowerCase()));
}

/** Converts a backend enum into readable notification text without changing its value in metadata. */
export function formatServiceBookingValue(value: string | null): string | null {
  if (!value) return null;
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

/** Recognizes only notifications explicitly identified as Service Bookings by the backend. */
export function isServiceBookingNotification(notification: ServiceBookingNotificationInput): boolean {
  const data = readNotificationData(notification);
  return readNonEmptyString(data.entity_type)?.toLocaleLowerCase() === "service_booking";
}

/** Returns a booking identifier only when the backend explicitly identifies a Service Booking. */
export function getServiceBookingNotificationBookingId(
  notification: ServiceBookingNotificationInput,
): string | null {
  if (!isServiceBookingNotification(notification)) return null;

  const data = readNotificationData(notification);
  const bookingId = readNonEmptyString(data.booking_id) ?? readNonEmptyString(data.entity_id);
  return bookingId && isSafeServiceBookingId(bookingId) ? bookingId : null;
}

/** Accepts only route-safe booking identifiers and rejects path/query injection characters. */
export function isSafeServiceBookingId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/.test(value.trim());
}

/** Builds the Enterprise Service Booking management target without bypassing its route guard. */
export function buildServiceBookingNotificationTarget(
  notification: ServiceBookingNotificationInput,
): string | null {
  if (!isServiceBookingNotification(notification)) return null;

  const bookingId = getServiceBookingNotificationBookingId(notification);
  return bookingId
    ? `/admin/services/bookings?booking_id=${encodeURIComponent(bookingId)}`
    : "/admin/services/bookings";
}

/** Builds the existing Provider Services route without bypassing its booking scope. */
export function buildProviderServiceBookingNotificationTarget(
  notification: ServiceBookingNotificationInput,
): string | null {
  if (!isServiceBookingNotification(notification)) return null;

  const bookingId = getServiceBookingNotificationBookingId(notification);
  return bookingId
    ? `/admin/services?tab=bookings&booking_id=${encodeURIComponent(bookingId)}`
    : "/admin/services?tab=bookings";
}

/** Formats Service Booking notification content without inventing customer/provider details. */
export function formatServiceBookingNotificationDetails(
  notification: ServiceBookingNotificationInput,
): ServiceBookingNotificationDetails | null {
  if (!isServiceBookingNotification(notification)) return null;

  const data = readNotificationData(notification);
  const title = normalizeDisplayText(readNonEmptyString(notification.title)) ?? "Service booking update";
  const message =
    normalizeDisplayText(readNonEmptyString(notification.message) ?? readNonEmptyString(notification.body)) ??
    "A Service Booking notification was received.";
  const startsAt = readNonEmptyString(data.starts_at);
  const appointment = startsAt ? formatNotificationDateTime(startsAt) || null : null;
  const serviceName = normalizeDisplayText(readNonEmptyString(data.service_name));
  const status = formatServiceBookingValue(readNonEmptyString(data.status));
  const deliveryMode = formatServiceBookingValue(readNonEmptyString(data.delivery_mode));

  return {
    title,
    message,
    bookingId: getServiceBookingNotificationBookingId(notification),
    serviceId: readNonEmptyString(data.service_id),
    serviceName: isAlreadyDisplayed(serviceName, title, message) ? null : serviceName,
    status: isAlreadyDisplayed(status, title, message) ? null : status,
    appointment,
    deliveryMode: isAlreadyDisplayed(deliveryMode, title, message) ? null : deliveryMode,
  };
}
