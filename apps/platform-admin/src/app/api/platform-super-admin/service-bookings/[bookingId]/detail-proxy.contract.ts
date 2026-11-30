const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Accepts only UUID booking identifiers for the Super Admin detail routes. */
export function isValidSuperAdminBookingId(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Builds only the documented read-only booking detail/history upstream paths. */
export function buildSuperAdminBookingDetailPath(bookingId: string, history = false): string | null {
  if (!isValidSuperAdminBookingId(bookingId)) return null;
  return `/api/v1/service-bookings/${encodeURIComponent(bookingId)}${history ? "/history" : ""}`;
}
