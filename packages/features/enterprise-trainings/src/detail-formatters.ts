import {
  formatTrainingDateOnly,
  formatTrainingDateTime as formatSharedTrainingDateTime,
  formatTrainingDateTimeWithTime,
  formatTrainingTimeOnly,
} from "@ihp/shared";

/** Converts empty nullable scalar values into a consistent detail-page label. */
export function displayValue(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "Not provided";
  }
  return String(value);
}

/** Humanizes snake_case / kebab-case backend values for display. */
export function humanizeLabel(value: string): string {
  const normalized = value.trim().replace(/[_-]+/g, " ");
  return normalized ? normalized.replace(/\b\w/g, (character) => character.toUpperCase()) : "Not provided";
}

/** Formats a datetime, preserving backend-provided local wall-clock times. */
export function formatDetailDateTime(value: string | null | undefined): string {
  return formatSharedTrainingDateTime(value, "Not provided");
}

/** Finds the timestamp from supported moderation-history response field names. */
export function getTrainingModerationTimestamp(record: Record<string, unknown>): string | null {
  const timestampFields = [
    "created_at",
    "performed_at",
    "timestamp",
    "createdAt",
    "performedAt",
    "reviewed_at",
    "changed_at",
    "created_on",
    "updated_at",
    "updated_on",
    "updatedAt",
    "action_at",
    "actionAt",
    "date_time",
    "datetime",
    "reviewed_on",
    "activity_at",
    "occurred_at",
    "event_at",
    "decision_at",
  ];

  for (const field of timestampFields) {
    const value = record[field];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      const date = new Date(value);
      if (Number.isFinite(date.getTime())) return date.toISOString();
    }
  }

  for (const field of ["metadata", "details", "audit", "event"]) {
    const nested = record[field];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const timestamp = getTrainingModerationTimestamp(nested as Record<string, unknown>);
      if (timestamp) return timestamp;
    }
  }

  return null;
}

/** Returns the date-only portion of a datetime. */
export function formatDetailDate(value: string | null | undefined): string {
  return formatTrainingDateOnly(value, "Not provided");
}

/** Formats the Training schedule date without timezone conversion, preserving the date selected by the owner. */
export function formatTrainingScheduleDate(value: string | null | undefined): string {
  return formatTrainingDateOnly(value, "Not provided");
}

/** Formats an API time value for the Training schedule while preserving unrecognized legacy values. */
export function formatTrainingScheduleTime(value: string | null | undefined): string {
  return formatTrainingTimeOnly(value, "Not provided");
}

/** Combines a schedule date with an optional separate time without altering either stored value. */
export function formatTrainingScheduleDateTime(
  dateValue: string | null | undefined,
  timeValue: string | null | undefined,
): string {
  return formatTrainingDateTimeWithTime(dateValue, timeValue, "Not provided");
}

/** Formats a decimal price string with its currency without IEEE-754 floating-point drift. */
export function formatDetailPrice(price: string | null | undefined, currency: string | null | undefined): string {
  const trimmed = price?.trim();
  if (!trimmed) {
    return "Not provided";
  }
  const code = currency?.trim().toUpperCase();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    return code ? `${trimmed} ${code}` : trimmed;
  }
  const [, sign, intPart, fracPart] = match;
  const formattedInt = intPart!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const exactDecimal = fracPart !== undefined ? `${sign}${formattedInt}.${fracPart}` : `${sign}${formattedInt}`;
  return code ? `${exactDecimal} ${code}` : exactDecimal;
}

/** Training-specific datetime/price aliases kept for reader clarity. */
export const formatTrainingDateTime = formatDetailDateTime;
export const formatTrainingDate = formatDetailDate;
export const formatTrainingPrice = formatDetailPrice;

/** Program-specific datetime/price aliases kept for reader clarity. */
export const formatProgramDateTime = formatDetailDateTime;
export const formatProgramDate = formatDetailDate;
export const formatProgramPrice = formatDetailPrice;
