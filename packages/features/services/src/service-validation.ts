import type {
  AvailabilityScheduleItem,
  ServiceBlockedPeriod,
  ServiceCancellationRules,
  ServiceDeliveryMode,
} from "./types/service.types";

/** Local schedule shape shared by the create and edit controls. */
export type ServiceScheduleDraft = {
  day: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
  slotLength: string;
};

/** Backend-compatible schedule input used by the pure validation utility. */
export type ServiceScheduleValidationEntry = {
  day?: string | null;
  is_available?: boolean | null;
  start_time?: string | null;
  end_time?: string | null;
  slot_length?: string | number | null;
};

export type ServiceScheduleValidationResult = {
  isValid: boolean;
  fieldErrors: Record<string, string>;
};

export type ServiceScheduleReviewRow = {
  day: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
  slotLength: string;
};

export type ServiceCancellationRulesDraft = {
  freeCancellationHours: string;
  refundPercentBefore: string;
  refundPercentAfter: string;
  allowRequestAfterWindow: "" | "true" | "false";
};

export type ServiceCancellationRulesValidationResult = {
  isValid: boolean;
  isConfigured: boolean;
  fieldErrors: Record<string, string>;
  rules?: ServiceCancellationRules;
};

export type ServiceBlockedPeriodDraft = {
  id: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  reason: string;
  preservedFields?: ServiceBlockedPeriod;
};

export type ServiceBlockedPeriodValidationResult = {
  isValid: boolean;
  fieldErrors: Record<string, string>;
};

const WEEKDAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const SERVICE_DELIVERY_MODES: readonly ServiceDeliveryMode[] = ["in_person", "virtual", "hybrid"];

function normalizedValue(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function scheduleErrorKey(day: string | null, index: number): string {
  return day?.toLowerCase() || `entry-${index}`;
}

function validatePositiveSlotLength(value: string | number | null | undefined): string | null {
  const normalized = typeof value === "number" ? String(value) : normalizedValue(value);
  const parsed = Number(normalized);

  if (!normalized || !Number.isFinite(parsed) || parsed <= 0) {
    return "Enter a positive slot duration in minutes.";
  }

  return null;
}

function parseTimeToMinutes(value: string): number | null {
  if (!TIME_PATTERN.test(value)) {
    return null;
  }

  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function parseSlotLength(value: string | number | null | undefined): number | null {
  const normalized = typeof value === "number" ? String(value) : normalizedValue(value);
  const parsed = Number(normalized);

  return normalized && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseNonNegativeInteger(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

/** Validates an optional integer setting while preserving empty as the backend default. */
export function validateOptionalNonNegativeInteger(
  value: string | number | null | undefined,
  label: string,
): string | null {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return null;
  const normalized = typeof value === "number" ? String(value) : value.trim();
  return parseNonNegativeInteger(normalized) === null
    ? `${label} must be a whole number of zero or greater.`
    : null;
}

/** Converts an empty advanced-availability field to the explicit backend default null. */
export function parseNullableNonNegativeInteger(value: string | number | null | undefined): number | null | undefined {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return null;
  const normalized = typeof value === "number" ? String(value) : value.trim();
  return parseNonNegativeInteger(normalized) ?? undefined;
}

function isDateOnlyValue(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return parsed.getUTCFullYear() === Number(match[1]) &&
    parsed.getUTCMonth() === Number(match[2]) - 1 &&
    parsed.getUTCDate() === Number(match[3]);
}

export function createEmptyBlockedPeriodDraft(id = "new-blocked-period"): ServiceBlockedPeriodDraft {
  return { id, startDate: "", endDate: "", startTime: "", endTime: "", reason: "" };
}

/** Converts persisted blocked periods into editable rows without dropping unknown backend fields. */
export function blockedPeriodDraftsFromPeriods(
  periods: readonly ServiceBlockedPeriod[] | null | undefined,
): ServiceBlockedPeriodDraft[] {
  if (!Array.isArray(periods)) return [];
  return periods.map((period, index) => ({
    id: `blocked-period-${index}-${period.start_date}-${period.start_time}`,
    startDate: period.start_date,
    endDate: period.end_date,
    startTime: period.start_time,
    endTime: period.end_time,
    reason: typeof period.reason === "string" ? period.reason : "",
    preservedFields: { ...period },
  }));
}

/** Validates explicit blocked date/time ranges; blank rows are invalid until completed or removed. */
export function validateServiceBlockedPeriods(
  periods: readonly ServiceBlockedPeriodDraft[],
): ServiceBlockedPeriodValidationResult {
  const fieldErrors: Record<string, string> = {};

  periods.forEach((period) => {
    const startDate = period.startDate.trim();
    const endDate = period.endDate.trim();
    const startTime = period.startTime.trim();
    const endTime = period.endTime.trim();
    const errors: string[] = [];

    if (!isDateOnlyValue(startDate)) errors.push("Enter a valid start date.");
    if (!isDateOnlyValue(endDate)) errors.push("Enter a valid end date.");
    if (isDateOnlyValue(startDate) && isDateOnlyValue(endDate) && endDate < startDate) {
      errors.push("End date cannot be before start date.");
    }
    if (!startTime) errors.push("Start time is required.");
    else if (!TIME_PATTERN.test(startTime)) errors.push("Start time must use HH:MM format.");
    if (!endTime) errors.push("End time is required.");
    else if (!TIME_PATTERN.test(endTime)) errors.push("End time must use HH:MM format.");
    if (startDate === endDate) {
      const startMinutes = parseTimeToMinutes(startTime);
      const endMinutes = parseTimeToMinutes(endTime);
      if (startMinutes !== null && endMinutes !== null && endMinutes <= startMinutes) {
        errors.push("End time must be later than start time.");
      }
    }

    if (errors.length > 0) fieldErrors[period.id] = errors.join(" ");
  });

  return { isValid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/** Serializes only editable fields while retaining unrecognized fields from stored periods. */
export function buildServiceBlockedPeriods(
  periods: readonly ServiceBlockedPeriodDraft[],
): ServiceBlockedPeriod[] {
  return periods.map((period) => {
    const preserved = period.preservedFields ? { ...period.preservedFields } : {};
    return {
      ...preserved,
      start_date: period.startDate.trim(),
      end_date: period.endDate.trim(),
      start_time: period.startTime.trim(),
      end_time: period.endTime.trim(),
      ...(period.reason.length > 0 || Object.prototype.hasOwnProperty.call(preserved, "reason")
        ? { reason: period.reason.length > 0 ? period.reason : null }
        : {}),
    };
  });
}

/** Creates an empty custom cancellation-rule form without inventing a preset. */
export function createEmptyCancellationRulesDraft(): ServiceCancellationRulesDraft {
  return {
    freeCancellationHours: "",
    refundPercentBefore: "",
    refundPercentAfter: "",
    allowRequestAfterWindow: "",
  };
}

/** Converts authorized Booking Settings values into the edit form representation. */
export function cancellationRulesDraftFromRules(
  rules: Partial<ServiceCancellationRules> | null | undefined,
): ServiceCancellationRulesDraft {
  return {
    freeCancellationHours: rules?.free_cancellation_hours == null ? "" : String(rules.free_cancellation_hours),
    refundPercentBefore: rules?.refund_percent_before == null ? "" : String(rules.refund_percent_before),
    refundPercentAfter: rules?.refund_percent_after == null ? "" : String(rules.refund_percent_after),
    allowRequestAfterWindow:
      rules?.allow_request_after_window === true
        ? "true"
        : rules?.allow_request_after_window === false
          ? "false"
          : "",
  };
}

function parseBoundedInteger(value: string, minimum: number, maximum: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

/** Validates custom cancellation rules against the confirmed Booking Settings bounds. */
export function validateCancellationRules(
  draft: ServiceCancellationRulesDraft,
): ServiceCancellationRulesValidationResult {
  const normalized = {
    freeCancellationHours: draft.freeCancellationHours.trim(),
    refundPercentBefore: draft.refundPercentBefore.trim(),
    refundPercentAfter: draft.refundPercentAfter.trim(),
    allowRequestAfterWindow: draft.allowRequestAfterWindow,
  };
  const isConfigured = Object.values(normalized).some((value) => value !== "");
  if (!isConfigured) return { isValid: true, isConfigured: false, fieldErrors: {} };

  const fieldErrors: Record<string, string> = {};
  const freeHours = parseBoundedInteger(normalized.freeCancellationHours, 0, 2160);
  const refundBefore = parseBoundedInteger(normalized.refundPercentBefore, 0, 100);
  const refundAfter = parseBoundedInteger(normalized.refundPercentAfter, 0, 100);

  if (freeHours === null) fieldErrors.freeCancellationHours = "Enter hours from 0 to 2160.";
  if (refundBefore === null) fieldErrors.refundPercentBefore = "Enter a refund percentage from 0 to 100.";
  if (refundAfter === null) fieldErrors.refundPercentAfter = "Enter a refund percentage from 0 to 100.";
  if (!normalized.allowRequestAfterWindow) fieldErrors.allowRequestAfterWindow = "Choose whether late requests are allowed.";

  if (Object.keys(fieldErrors).length > 0) {
    return { isValid: false, isConfigured: true, fieldErrors };
  }

  return {
    isValid: true,
    isConfigured: true,
    fieldErrors: {},
    rules: {
      free_cancellation_hours: freeHours,
      refund_percent_before: refundBefore,
      refund_percent_after: refundAfter,
      allow_request_after_window: normalized.allowRequestAfterWindow === "true",
    },
  };
}

/** Formats custom rules without claiming an unverified meaning for a zero-hour window. */
export function formatCancellationRulesSummary(
  rules: ServiceCancellationRules | null | undefined,
): string {
  if (!rules || Object.values(rules).every((value) => value === null)) {
    return "No custom cancellation rules configured; backend defaults may apply.";
  }

  const hours = rules.free_cancellation_hours == null ? "not specified" : `${rules.free_cancellation_hours} hours`;
  const before = rules.refund_percent_before == null ? "not specified" : `${rules.refund_percent_before}%`;
  const after = rules.refund_percent_after == null ? "not specified" : `${rules.refund_percent_after}%`;
  const lateRequest = rules.allow_request_after_window == null
    ? "not specified"
    : rules.allow_request_after_window ? "allowed" : "not allowed";
  return `Free-cancellation window: ${hours}. Refund before cutoff: ${before}. Refund after a late request: ${after}. Late requests: ${lateRequest}.`;
}

/** Validates only the delivery values supported by the confirmed backend contract. */
export function validateServiceDeliveryMode(value: string): string | null {
  return value === "" || SERVICE_DELIVERY_MODES.includes(value as ServiceDeliveryMode)
    ? null
    : "Choose a supported delivery mode.";
}

/** Validates a manually entered HTTP(S) meeting URL when one is supplied. */
export function validateMeetingUrl(value: string): string | null {
  const normalized = value.trim();
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return url.protocol === "http:" || url.protocol === "https:" ? null : "Enter an HTTP(S) meeting URL.";
  } catch {
    return "Enter a valid HTTP(S) meeting URL.";
  }
}

/** Validates the confirmed maximum meeting-provider length. */
export function validateMeetingProvider(value: string): string | null {
  return value.trim().length <= 30 ? null : "Meeting provider must be 30 characters or fewer.";
}

/** Validates the confirmed maximum meeting-instructions length. */
export function validateMeetingInstructions(value: string): string | null {
  return value.length <= 1000 ? null : "Meeting instructions must be 1000 characters or fewer.";
}

/** Validates the non-negative price accepted by the Service API. */
export function validateServicePrice(value: string | number | null | undefined): string | null {
  const normalized = typeof value === "number" ? String(value) : normalizedValue(value);
  const parsed = Number(normalized);

  if (!normalized || !Number.isFinite(parsed) || parsed < 0) {
    return "Enter a valid service price of zero or greater.";
  }

  return null;
}

/** Validates the positive duration accepted by the Service API. */
export function validateServiceDuration(value: string | number | null | undefined): string | null {
  const normalized = typeof value === "number" ? String(value) : normalizedValue(value);
  const parsed = Number(normalized);

  if (!normalized || !Number.isFinite(parsed) || parsed <= 0) {
    return "Enter a service duration greater than zero.";
  }

  return null;
}

/** Builds the unchanged API schedule shape from create/edit weekday state. */
export function buildServiceAvailabilitySchedule(
  days: readonly ServiceScheduleDraft[],
): AvailabilityScheduleItem[] {
  return days
    .filter((day) => day.enabled)
    .map((day) => ({
      day: day.day.toLowerCase(),
      is_available: true,
      start_time: day.startTime,
      end_time: day.endTime,
      slot_length: day.slotLength,
    }));
}

/** Builds the complete Monday-to-Sunday view used by the local Create review step. */
export function buildServiceScheduleReviewRows(
  days: readonly ServiceScheduleDraft[],
): ServiceScheduleReviewRow[] {
  const rows = [...days];
  return WEEKDAY_ORDER.map((weekday) => rows.find((day) => day.day.trim().toLowerCase() === weekday))
    .filter((day): day is ServiceScheduleDraft => Boolean(day))
    .map((day) => ({
      day: day.day,
      enabled: day.enabled,
      startTime: day.startTime.trim(),
      endTime: day.endTime.trim(),
      slotLength: day.slotLength.trim(),
    }));
}

/** Validates enabled schedule entries against the supported working-hour rules. */
export function validateServiceSchedule(
  entries: readonly ServiceScheduleValidationEntry[],
): ServiceScheduleValidationResult {
  const fieldErrors: Record<string, string> = {};

  entries.forEach((entry, index) => {
    if (entry.is_available === false) {
      return;
    }

    const day = normalizedValue(entry.day) || null;
    const errors: string[] = [];
    const startTime = normalizedValue(entry.start_time);
    const endTime = normalizedValue(entry.end_time);

    if (!day) {
      errors.push("Choose a day.");
    }

    if (!startTime) {
      errors.push("Start time is required.");
    } else if (!TIME_PATTERN.test(startTime)) {
      errors.push("Start time must use HH:MM format.");
    }

    if (!endTime) {
      errors.push("End time is required.");
    } else if (!TIME_PATTERN.test(endTime)) {
      errors.push("End time must use HH:MM format.");
    }

    const slotLengthError = validatePositiveSlotLength(entry.slot_length);
    if (slotLengthError) {
      errors.push(slotLengthError);
    }

    const startMinutes = parseTimeToMinutes(startTime);
    const endMinutes = parseTimeToMinutes(endTime);
    if (startMinutes !== null && endMinutes !== null) {
      const workingMinutes = endMinutes - startMinutes;
      if (workingMinutes <= 0) {
        errors.push("End time must be later than start time.");
      } else {
        const slotLength = parseSlotLength(entry.slot_length);
        if (slotLength !== null && slotLength > workingMinutes) {
          errors.push("Slot length cannot exceed the working period.");
        }
      }
    }

    if (errors.length > 0) {
      fieldErrors[scheduleErrorKey(day, index)] = errors.join(" ");
    }
  });

  return { isValid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/** Returns whether the persisted and current schedules differ without altering their payload shape. */
export function hasServiceAvailabilityScheduleChanged(
  initialSchedule: readonly AvailabilityScheduleItem[] | null | undefined,
  currentSchedule: readonly AvailabilityScheduleItem[],
): boolean {
  if (!initialSchedule) {
    return false;
  }

  if (initialSchedule.length !== currentSchedule.length) {
    return true;
  }

  return initialSchedule.some((initialEntry, index) => {
    const currentEntry = currentSchedule[index];
    return (
      !currentEntry ||
      initialEntry.day !== currentEntry.day ||
      initialEntry.is_available !== currentEntry.is_available ||
      initialEntry.start_time !== currentEntry.start_time ||
      initialEntry.end_time !== currentEntry.end_time ||
      initialEntry.slot_length !== currentEntry.slot_length
    );
  });
}

/** Validates optional maximum capacity using the backend integer contract. */
export function validateMaxParticipants(value: string | number | null | undefined): string | null {
  const normalized = typeof value === "number" ? String(value) : normalizedValue(value);

  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
    return "Maximum participants must be a positive whole number.";
  }

  return null;
}

/** Parses a validated optional maximum capacity for the existing payload shape. */
export function parseOptionalMaxParticipants(value: string): number | undefined {
  if (validateMaxParticipants(value)) {
    return undefined;
  }

  const normalized = value.trim();
  return normalized ? Number(normalized) : undefined;
}
