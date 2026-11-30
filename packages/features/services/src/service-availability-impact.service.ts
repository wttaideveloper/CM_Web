import { authenticatedFetch } from "@ihp/auth";

import { hasServiceAvailabilityScheduleChanged } from "./service-validation.ts";
import type { AvailabilityScheduleItem, ServiceBlockedPeriod } from "./types/service.types";

const SERVICES_API_BASE = "/api/v1/services";

export type AvailabilityImpactChange = {
  availability?: AvailabilityScheduleItem[] | null;
  max_participants?: number | null;
  duration_minutes?: number | null;
  blocked_periods?: ServiceBlockedPeriod[] | null;
};

export type ServiceAvailabilityImpactBooking = {
  id: string;
  reference: string;
  status: string;
  stage: string;
  starts_at: string;
  customer_name: string;
  participants: number;
  payment_status: string;
  reasons: string[];
};

export type ServiceAvailabilityImpactResponse = {
  affected_count: number;
  bookings: ServiceAvailabilityImpactBooking[];
  note: string;
};

export type BuildAvailabilityImpactChangeInput = {
  initialAvailability: readonly AvailabilityScheduleItem[] | null | undefined;
  currentAvailability: readonly AvailabilityScheduleItem[];
  initialMaxParticipants: number | null | undefined;
  currentMaxParticipants: number | null;
  initialDurationMinutes: number | null | undefined;
  currentDurationMinutes: number | null;
  initialBlockedPeriods?: readonly ServiceBlockedPeriod[] | null;
  currentBlockedPeriods?: readonly ServiceBlockedPeriod[] | null;
};

export class ServiceAvailabilityImpactApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ServiceAvailabilityImpactApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function areBlockedPeriodsEqual(
  initial: readonly ServiceBlockedPeriod[] | null | undefined,
  current: readonly ServiceBlockedPeriod[] | null | undefined,
): boolean {
  return JSON.stringify(initial ?? null) === JSON.stringify(current ?? null);
}

function readErrorMessage(body: unknown, status: number): string {
  if (!isRecord(body)) return `Availability impact preview failed (HTTP ${status}).`;

  if (typeof body.detail === "string" && body.detail.trim()) return body.detail.trim().slice(0, 300);
  if (isRecord(body.detail) && typeof body.detail.message === "string" && body.detail.message.trim()) {
    return body.detail.message.trim().slice(0, 300);
  }
  if (typeof body.message === "string" && body.message.trim()) return body.message.trim().slice(0, 300);
  return `Availability impact preview failed (HTTP ${status}).`;
}

/** Builds the impact endpoint without changing the existing Service PUT path. */
export function buildServiceAvailabilityImpactUrl(
  serviceId: string,
  apiBase: string = SERVICES_API_BASE,
): string {
  const normalizedId = serviceId.trim();
  if (!normalizedId) throw new Error("A service ID is required for an availability impact preview.");

  return `${apiBase.replace(/\/+$/, "")}/${encodeURIComponent(normalizedId)}/availability-impact`;
}

/** Builds only the changed fields supported by the current Service Edit form. */
export function buildServiceAvailabilityImpactChange({
  initialAvailability,
  currentAvailability,
  initialMaxParticipants,
  currentMaxParticipants,
  initialDurationMinutes,
  currentDurationMinutes,
  initialBlockedPeriods,
  currentBlockedPeriods,
}: BuildAvailabilityImpactChangeInput): AvailabilityImpactChange {
  const change: AvailabilityImpactChange = {};

  if (hasServiceAvailabilityScheduleChanged(initialAvailability, currentAvailability)) {
    change.availability = currentAvailability.map((entry) => ({ ...entry }));
  }

  if ((initialMaxParticipants ?? null) !== currentMaxParticipants) {
    change.max_participants = currentMaxParticipants;
  }

  if ((initialDurationMinutes ?? null) !== currentDurationMinutes) {
    change.duration_minutes = currentDurationMinutes;
  }

  if (!areBlockedPeriodsEqual(initialBlockedPeriods, currentBlockedPeriods)) {
    change.blocked_periods = currentBlockedPeriods?.map((period) => ({ ...period })) ?? null;
  }

  return change;
}

/** Returns a stable key used to prevent a preview from being reused after edits. */
export function serviceAvailabilityImpactChangeKey(change: AvailabilityImpactChange): string | null {
  return Object.keys(change).length > 0 ? JSON.stringify(change) : null;
}

/** Validates the documented impact response without dropping malformed bookings. */
export function normalizeServiceAvailabilityImpactResponse(value: unknown): ServiceAvailabilityImpactResponse {
  if (!isRecord(value) || !isNonNegativeInteger(value.affected_count) || !Array.isArray(value.bookings) || typeof value.note !== "string") {
    throw new Error("The availability impact response is malformed.");
  }

  const bookings = value.bookings.map((booking) => {
    if (
      !isRecord(booking) ||
      typeof booking.id !== "string" ||
      typeof booking.reference !== "string" ||
      typeof booking.status !== "string" ||
      typeof booking.stage !== "string" ||
      typeof booking.starts_at !== "string" ||
      typeof booking.customer_name !== "string" ||
      !isNonNegativeInteger(booking.participants) ||
      typeof booking.payment_status !== "string" ||
      !isStringArray(booking.reasons)
    ) {
      throw new Error("The availability impact response contains a malformed booking.");
    }

    return {
      id: booking.id,
      reference: booking.reference,
      status: booking.status,
      stage: booking.stage,
      starts_at: booking.starts_at,
      customer_name: booking.customer_name,
      participants: booking.participants,
      payment_status: booking.payment_status,
      reasons: [...booking.reasons],
    };
  });

  return {
    affected_count: value.affected_count,
    bookings,
    note: value.note,
  };
}

/** Requests a read-only availability impact preview through the existing authenticated gateway. */
export async function getServiceAvailabilityImpact(
  serviceId: string,
  change: AvailabilityImpactChange,
  signal?: AbortSignal,
  apiBase: string = SERVICES_API_BASE,
): Promise<ServiceAvailabilityImpactResponse> {
  const response = await authenticatedFetch(buildServiceAvailabilityImpactUrl(serviceId, apiBase), {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null) as unknown;
    throw new ServiceAvailabilityImpactApiError(readErrorMessage(body, response.status), response.status);
  }

  return normalizeServiceAvailabilityImpactResponse(await response.json());
}

export function serviceAvailabilityImpactErrorMessage(error: unknown): string {
  if (error instanceof ServiceAvailabilityImpactApiError && error.status === 422) {
    return error.message || "The availability impact preview could not be validated.";
  }
  if (error instanceof ServiceAvailabilityImpactApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return "The availability impact preview could not be loaded. Retry before saving.";
}
