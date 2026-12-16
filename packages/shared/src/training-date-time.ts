/** Shared, timezone-stable display formatting for Training schedule and enrolment values. */

const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "UTC",
});

/** Calendar and clock components extracted from a stored date/time string. */
interface WallClockParts {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  second?: number;
}

/** Date and optional clock-time inputs used to render one Training schedule. */
export interface TrainingScheduleParts {
  /** Training start date, optionally carrying its own time. */
  readonly startDate?: string | number | null;
  /** Separate start clock time, when the API stores date and time in different fields. */
  readonly startTime?: string | number | null;
  /** Training end date, optionally carrying its own time. */
  readonly endDate?: string | number | null;
  /** Separate end clock time, when the API stores date and time in different fields. */
  readonly endTime?: string | number | null;
}

const ISO_COMPONENTS = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[Tt ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?/;
const CLOCK_COMPONENTS = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?/;

function isCalendarDate(year: number, month: number, day: number): boolean {
  const utc = Date.UTC(year, month - 1, day);
  const candidate = new Date(utc);
  return candidate.getUTCFullYear() === year
    && candidate.getUTCMonth() === month - 1
    && candidate.getUTCDate() === day;
}

function parseWallClock(value: string | number | Date | null | undefined): WallClockParts | null {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) return null;
    return {
      year: value.getFullYear(),
      month: value.getMonth() + 1,
      day: value.getDate(),
      hour: value.getHours(),
      minute: value.getMinutes(),
      second: value.getSeconds(),
    };
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return parseWallClock(new Date(value));
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const iso = ISO_COMPONENTS.exec(trimmed);
  if (iso) {
    const [, year, month, day, hour, minute, second] = iso;
    const numericYear = Number(year);
    const numericMonth = Number(month);
    const numericDay = Number(day);
    if (!isCalendarDate(numericYear, numericMonth, numericDay)) return null;
    if (hour !== undefined && minute !== undefined) {
      const numericHour = Number(hour);
      const numericMinute = Number(minute);
      if (numericHour > 23 || numericMinute > 59) return null;
      return {
        year: numericYear,
        month: numericMonth,
        day: numericDay,
        hour: numericHour,
        minute: numericMinute,
        second: Number(second ?? 0),
      };
    }
    return { year: numericYear, month: numericMonth, day: numericDay };
  }

  const clock = CLOCK_COMPONENTS.exec(trimmed);
  if (clock) {
    const [, hour, minute, second] = clock;
    const numericHour = Number(hour);
    const numericMinute = Number(minute);
    if (numericHour > 23 || numericMinute > 59) return null;
    return { hour: numericHour, minute: numericMinute, second: Number(second ?? 0) };
  }
  return null;
}

function dateLabel(parts: WallClockParts): string | null {
  if (parts.year === undefined || parts.month === undefined || parts.day === undefined) return null;
  return DATE_FORMATTER.format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)));
}

function timeLabel(parts: WallClockParts): string | null {
  if (parts.hour === undefined || parts.minute === undefined) return null;
  return TIME_FORMATTER.format(new Date(Date.UTC(2000, 0, 1, parts.hour, parts.minute, parts.second ?? 0)));
}

function hasMeaningfulTime(parts: WallClockParts): boolean {
  return parts.hour !== undefined
    && (parts.hour !== 0 || parts.minute !== 0 || (parts.second ?? 0) !== 0);
}

function fallbackText(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim()) {
    const trimmed = value.trim();
    // Structured values that fail parsing are unusable dates, so never echo them back as display text.
    return ISO_COMPONENTS.test(trimmed) || CLOCK_COMPONENTS.test(trimmed) ? fallback : trimmed;
  }
  return fallback;
}

function combineParts(dateParts: WallClockParts | null, timeParts: WallClockParts | null): WallClockParts | null {
  if (!dateParts && !timeParts) return null;
  return {
    ...dateParts,
    hour: timeParts?.hour ?? dateParts?.hour,
    minute: timeParts?.minute ?? dateParts?.minute,
    second: timeParts?.second ?? dateParts?.second,
  };
}

/** Formats a date-only Training value as `19 Nov 2026`. */
export function formatTrainingDateOnly(
  value: string | number | Date | null | undefined,
  fallback = "—",
): string {
  if (value === null || value === undefined || value === "") return fallback;
  const parts = parseWallClock(value);
  if (!parts) return fallbackText(value, fallback);
  return dateLabel(parts) ?? fallbackText(value, fallback);
}

/** Formats a clock-only Training value as `3:00 PM`. */
export function formatTrainingTimeOnly(
  value: string | number | Date | null | undefined,
  fallback = "—",
): string {
  if (value === null || value === undefined || value === "") return fallback;
  const parts = parseWallClock(value);
  if (!parts) return fallbackText(value, fallback);
  return timeLabel(parts) ?? fallbackText(value, fallback);
}

/** Formats a stored Training value as `19 Nov 2026 · 3:00 PM`, omitting midnight times. */
export function formatTrainingDateTime(
  value: string | number | Date | null | undefined,
  fallback = "—",
): string {
  if (value === null || value === undefined || value === "") return fallback;
  const parts = parseWallClock(value);
  if (!parts) return fallbackText(value, fallback);
  const date = dateLabel(parts);
  const time = hasMeaningfulTime(parts) ? timeLabel(parts) : null;
  if (date && time) return `${date} · ${time}`;
  return date ?? time ?? fallbackText(value, fallback);
}

/** Formats a Training date with an optional separate clock field without changing the stored input value. */
export function formatTrainingDateTimeWithTime(
  dateValue: string | number | Date | null | undefined,
  timeValue: string | number | Date | null | undefined = null,
  fallback = "—",
): string {
  const dateParts = parseWallClock(dateValue);
  const timeParts = parseWallClock(timeValue);
  const combined = combineParts(dateParts, timeParts);
  if (!combined) {
    return formatTrainingDateTime(timeValue, fallback) === fallback
      ? fallback
      : formatTrainingDateTime(timeValue, fallback);
  }
  const date = dateLabel(combined);
  const time = hasMeaningfulTime(combined) ? timeLabel(combined) : null;
  if (date && time) return `${date} · ${time}`;
  return date ?? time ?? fallback;
}

/** Formats a Training schedule as a range, collapsing same-day schedules to one date. */
export function formatTrainingScheduleRange(schedule: TrainingScheduleParts, fallback = "—"): string {
  const start = formatTrainingDateTimeWithTime(schedule.startDate, schedule.startTime, "");
  const end = formatTrainingDateTimeWithTime(schedule.endDate, schedule.endTime, "");
  if (!start && !end) return fallback;
  if (!start || !end) return start || end;

  const startParts = combineParts(parseWallClock(schedule.startDate), parseWallClock(schedule.startTime));
  const endParts = combineParts(parseWallClock(schedule.endDate), parseWallClock(schedule.endTime));
  const sameDate = startParts && endParts
    && startParts.year === endParts.year
    && startParts.month === endParts.month
    && startParts.day === endParts.day;
  if (sameDate && startParts && endParts && hasMeaningfulTime(startParts) && hasMeaningfulTime(endParts)) {
    const date = dateLabel(startParts);
    const startTime = timeLabel(startParts);
    const endTime = timeLabel(endParts);
    if (date && startTime && endTime) return `${date} · ${startTime} – ${endTime}`;
  }
  return `${start} – ${end}`;
}

function normalizeValueKey(key: string): string {
  return key
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function firstValue(entries: ReadonlyArray<readonly [string, unknown]>, keys: readonly string[]): unknown {
  for (const key of keys) {
    const entry = entries.find(([candidate]) => candidate === key);
    if (entry && entry[1] !== null && entry[1] !== undefined && entry[1] !== "") return entry[1];
  }
  return null;
}

/** Formats configured/read-only Training values, including composite schedule objects. */
export function formatTrainingDateTimeValue(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined || value === "") return fallback;
  if (Array.isArray(value)) {
    const formatted = value
      .map((item) => formatTrainingDateTimeValue(item, ""))
      .filter(Boolean);
    return formatted.length ? formatted.join(", ") : fallback;
  }
  if (typeof value === "string" || typeof value === "number" || value instanceof Date) {
    return formatTrainingDateTime(value, fallback);
  }
  if (typeof value !== "object") return fallbackText(value, fallback);

  const entries = Object.entries(value as Record<string, unknown>)
    .map(([key, item]) => [normalizeValueKey(key), item] as const)
    .filter(([key]) => Boolean(key));
  const startDate = firstValue(entries, ["start_date", "start_date_time", "start_datetime", "starts_at", "start"]) as string | number | null;
  const endDate = firstValue(entries, ["end_date", "end_date_time", "end_datetime", "ends_at", "end"]) as string | number | null;
  if (startDate !== null || endDate !== null) {
    return formatTrainingScheduleRange({
      startDate,
      startTime: firstValue(entries, ["start_time", "time"]) as string | number | null,
      endDate,
      endTime: firstValue(entries, ["end_time"]) as string | number | null,
    }, fallback);
  }
  const dateValue = firstValue(entries, ["date", "value"]) as string | number | null;
  const timeValue = firstValue(entries, ["time"]) as string | number | null;
  if (dateValue !== null || timeValue !== null) {
    return formatTrainingDateTimeWithTime(dateValue, timeValue, fallback);
  }
  const formatted = entries
    .map(([, item]) => formatTrainingDateTimeValue(item, ""))
    .filter(Boolean);
  return formatted.length ? formatted.join(" · ") : fallback;
}
