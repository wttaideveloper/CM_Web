const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/;

export type ServiceBookingMeeting = {
  booking_id: string;
  virtual: boolean;
  /** Kept dynamic because the verified contract does not enumerate the full lifecycle enum. */
  status: string;
  /** Kept dynamic because the verified contract does not enumerate the full source enum. */
  link_source: string;
  meeting_link: string | null;
  provider: string | null;
  provider_label: string | null;
  passcode: string | null;
  dial_in: unknown;
  instructions: string | null;
  auto_generate: boolean;
  shared_with_slot: boolean;
  connection_status: string | null;
  last_error: string | null;
  attempts: number;
  needs_attention: boolean;
  generated_at: string | null;
  manual_fallback: string | null;
};

export type ServiceBookingMeetingGenerationAction = "generate" | "retry";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`The Service Booking meeting field ${field} is malformed.`);
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return requiredString(value, field);
}

function requiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") throw new Error(`The Service Booking meeting field ${field} is malformed.`);
  return value;
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error(`The Service Booking meeting field ${field} is malformed.`);
  return value;
}

function nullableTimestamp(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !ISO_TIMESTAMP_PATTERN.test(value) || !Number.isFinite(Date.parse(value))) throw new Error(`The Service Booking meeting field ${field} is malformed.`);
  return value;
}

/** Normalizes the privileged booking-level meeting response without inventing enum values. */
export function normalizeServiceBookingMeetingResponse(value: unknown): ServiceBookingMeeting {
  if (!isRecord(value)) throw new Error("The Service Booking meeting response is malformed.");
  return {
    booking_id: requiredString(value.booking_id, "booking_id"),
    virtual: requiredBoolean(value.virtual, "virtual"),
    status: requiredString(value.status, "status"),
    link_source: requiredString(value.link_source, "link_source"),
    meeting_link: nullableString(value.meeting_link, "meeting_link"),
    provider: nullableString(value.provider, "provider"),
    provider_label: nullableString(value.provider_label, "provider_label"),
    passcode: nullableString(value.passcode, "passcode"),
    dial_in: value.dial_in === undefined ? null : value.dial_in,
    instructions: nullableString(value.instructions, "instructions"),
    auto_generate: requiredBoolean(value.auto_generate, "auto_generate"),
    shared_with_slot: requiredBoolean(value.shared_with_slot, "shared_with_slot"),
    connection_status: nullableString(value.connection_status, "connection_status"),
    last_error: nullableString(value.last_error, "last_error"),
    attempts: nonNegativeInteger(value.attempts, "attempts"),
    needs_attention: requiredBoolean(value.needs_attention, "needs_attention"),
    generated_at: nullableTimestamp(value.generated_at, "generated_at"),
    manual_fallback: nullableString(value.manual_fallback, "manual_fallback"),
  };
}

/**
 * Chooses the documented Enterprise Admin action without replacing an existing
 * generated or manual meeting link.
 */
export function getServiceBookingMeetingGenerationAction(
  value: Record<string, unknown> | null | undefined,
): ServiceBookingMeetingGenerationAction | null {
  if (!value) return null;

  const meetingLink = typeof value.meeting_link === "string" && value.meeting_link.trim()
    ? value.meeting_link.trim()
    : typeof value.url === "string" && value.url.trim()
      ? value.url.trim()
      : null;
  if (meetingLink) return null;

  const status = typeof value.status === "string" ? value.status.trim().toLowerCase() : "";
  const needsAttention = value.needs_attention === true;
  if (needsAttention || status === "failed" || status === "error") return "retry";
  if (status === "" || status === "none" || status === "manual") return "generate";
  return null;
}
