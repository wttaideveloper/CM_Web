import type { ServiceBookingStatus } from "./service-booking.models.ts";

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CALENDAR_MAX_DAYS = 62;
const CALENDAR_MAX_ENTRIES = 3000;

/** Selects the local calendar range displayed by the Enterprise calendar. */
export type ServiceBookingCalendarView = "day" | "week" | "month";

/** Represents one backend-authorized Service Booking calendar entry. */
export type ServiceBookingCalendarEntry = {
  module: "service";
  id: string;
  reference: string;
  title: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  service_timezone: string;
  status: ServiceBookingStatus | string;
  stage: string;
  payment_status: string;
  provider_id: string | null;
  provider_name: string | null;
  customer_name: string | null;
  participants: number;
  delivery_mode: string;
  source: string;
  rescheduled: boolean;
  allowed_statuses: string[];
  detail_path: string;
};

/** Represents the complete non-paginated date-range calendar response. */
export type ServiceBookingCalendarResponse = {
  items: ServiceBookingCalendarEntry[];
  total: number;
  date_from: string;
  date_to: string;
  timezone: string;
  range_starts_at: string;
  range_ends_at: string;
};

const UPCOMING_EXCLUDED_STATUSES = new Set(["cancelled", "expired", "completed", "no_show", "no-show"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isValidCalendarDate(value: unknown): value is string {
  if (!isString(value)) return false;
  const match = value.match(CALENDAR_DATE_PATTERN);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
}

function isValidTimeZone(value: unknown): value is string {
  if (!isString(value) || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

function isValidTimestamp(value: unknown): value is string {
  return isString(value) && Number.isFinite(Date.parse(value));
}

function isUuid(value: unknown): value is string {
  return isString(value) && UUID_PATTERN.test(value);
}

function normalizeCalendarEntry(value: unknown): ServiceBookingCalendarEntry {
  if (!isRecord(value)) throw new Error("The Service Booking calendar response contains a malformed item.");

  if (
    value.module !== "service" ||
    !isUuid(value.id) ||
    !isString(value.reference) ||
    !isString(value.title) ||
    !isUuid(value.service_id) ||
    !isValidTimestamp(value.starts_at) ||
    !isValidTimestamp(value.ends_at) ||
    Date.parse(value.ends_at) <= Date.parse(value.starts_at) ||
    !isValidTimeZone(value.timezone) ||
    !isValidTimeZone(value.service_timezone) ||
    !isString(value.status) ||
    !value.status.trim() ||
    !isString(value.stage) ||
    !value.stage.trim() ||
    !isString(value.payment_status) ||
    !value.payment_status.trim() ||
    !isNullableString(value.provider_id) ||
    !isNullableString(value.provider_name) ||
    !isNullableString(value.customer_name) ||
    !isNonNegativeInteger(value.participants) ||
    !isString(value.delivery_mode) ||
    !isString(value.source) ||
    typeof value.rescheduled !== "boolean" ||
    !Array.isArray(value.allowed_statuses) ||
    !value.allowed_statuses.every((status) => isString(status) && status.trim().length > 0) ||
    !isString(value.detail_path) ||
    !value.detail_path.trim()
  ) {
    throw new Error("The Service Booking calendar response contains a malformed item.");
  }

  return {
    module: "service",
    id: value.id,
    reference: value.reference,
    title: value.title,
    service_id: value.service_id,
    starts_at: value.starts_at,
    ends_at: value.ends_at,
    timezone: value.timezone,
    service_timezone: value.service_timezone,
    status: value.status,
    stage: value.stage,
    payment_status: value.payment_status,
    provider_id: value.provider_id,
    provider_name: value.provider_name,
    customer_name: value.customer_name,
    participants: value.participants,
    delivery_mode: value.delivery_mode,
    source: value.source,
    rescheduled: value.rescheduled,
    allowed_statuses: [...value.allowed_statuses],
    detail_path: value.detail_path,
  };
}

/** Strictly normalizes a complete backend calendar response without truncating records. */
export function normalizeServiceBookingCalendarResponse(value: unknown): ServiceBookingCalendarResponse {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !isNonNegativeInteger(value.total) ||
    value.total > CALENDAR_MAX_ENTRIES ||
    value.items.length > CALENDAR_MAX_ENTRIES ||
    !isValidCalendarDate(value.date_from) ||
    !isValidCalendarDate(value.date_to) ||
    compareCalendarDates(value.date_from, value.date_to) > 0 ||
    getCalendarDateDistance(value.date_from, value.date_to) + 1 > CALENDAR_MAX_DAYS ||
    !isValidTimeZone(value.timezone) ||
    !isValidTimestamp(value.range_starts_at) ||
    !isValidTimestamp(value.range_ends_at) ||
    Date.parse(value.range_ends_at) <= Date.parse(value.range_starts_at)
  ) {
    throw new Error("The Service Booking calendar response is malformed.");
  }

  const items = value.items.map(normalizeCalendarEntry);
  if (items.length !== value.total) {
    throw new Error("The Service Booking calendar response total does not match its items.");
  }

  return {
    items,
    total: value.total,
    date_from: value.date_from,
    date_to: value.date_to,
    timezone: value.timezone,
    range_starts_at: value.range_starts_at,
    range_ends_at: value.range_ends_at,
  };
}

/** Compares two validated calendar dates using calendar-day arithmetic only. */
export function compareCalendarDates(left: string, right: string): number {
  return calendarDateOrdinal(left) - calendarDateOrdinal(right);
}

/** Returns the inclusive distance between two validated calendar dates. */
export function getCalendarDateDistance(from: string, to: string): number {
  return Math.abs(compareCalendarDates(from, to));
}

/** Moves a validated calendar date by a number of local calendar days. */
export function addCalendarDays(value: string, days: number): string {
  const match = value.match(CALENDAR_DATE_PATTERN);
  if (!match || !Number.isInteger(days)) throw new Error("A valid calendar date and whole-day offset are required.");
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

/** Moves a calendar view by one logical range while preserving a valid selected date. */
export function moveServiceBookingCalendarDate(view: ServiceBookingCalendarView, selectedDate: string, direction: -1 | 1): string {
  if (!isValidCalendarDate(selectedDate)) throw new Error("A valid selected calendar date is required.");
  if (view !== "month") return addCalendarDays(selectedDate, direction * (view === "week" ? 7 : 1));

  const match = selectedDate.match(CALENDAR_DATE_PATTERN);
  if (!match) throw new Error("A valid selected calendar date is required.");
  const year = Number(match[1]);
  const month = Number(match[2]) - 1 + direction;
  const day = Number(match[3]);
  const target = new Date(Date.UTC(year, month + 1, 0));
  const targetDay = Math.min(day, target.getUTCDate());
  return [target.getUTCFullYear(), String(target.getUTCMonth() + 1).padStart(2, "0"), String(targetDay).padStart(2, "0")].join("-");
}

/** Returns the inclusive backend request range for a calendar view. */
export function getServiceBookingCalendarRange(view: ServiceBookingCalendarView, selectedDate: string): { dateFrom: string; dateTo: string } {
  if (!isValidCalendarDate(selectedDate)) throw new Error("A valid selected calendar date is required.");
  const match = selectedDate.match(CALENDAR_DATE_PATTERN);
  if (!match) throw new Error("A valid selected calendar date is required.");
  const dayOfWeek = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
  const mondayOffset = (dayOfWeek + 6) % 7;

  if (view === "day") return { dateFrom: selectedDate, dateTo: selectedDate };
  if (view === "week") return { dateFrom: addCalendarDays(selectedDate, -mondayOffset), dateTo: addCalendarDays(selectedDate, 6 - mondayOffset) };

  const firstOfMonth = `${match[1]}-${match[2]}-01`;
  const daysInMonth = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).getUTCDate();
  const firstDayOfWeek = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)).getUTCDay();
  const firstMondayOffset = (firstDayOfWeek + 6) % 7;
  const weekCount = Math.ceil((firstMondayOffset + daysInMonth) / 7);
  return { dateFrom: addCalendarDays(firstOfMonth, -firstMondayOffset), dateTo: addCalendarDays(firstOfMonth, weekCount * 7 - firstMondayOffset - 1) };
}

/** Returns every displayed local calendar date in an inclusive range. */
export function listCalendarDates(dateFrom: string, dateTo: string): string[] {
  if (!isValidCalendarDate(dateFrom) || !isValidCalendarDate(dateTo) || compareCalendarDates(dateFrom, dateTo) > 0) return [];
  const dates: string[] = [];
  for (let date = dateFrom; compareCalendarDates(date, dateTo) <= 0; date = addCalendarDays(date, 1)) dates.push(date);
  return dates;
}

/** Returns local dates touched by an entry, deduplicated for the requested timezone. */
export function getCalendarEntryDateKeys(entry: Pick<ServiceBookingCalendarEntry, "starts_at" | "ends_at">, timeZone: string): string[] {
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const toDateKey = (value: string) => {
    const parts = formatter.formatToParts(new Date(value));
    const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
    return `${read("year")}-${read("month")}-${read("day")}`;
  };
  const start = toDateKey(entry.starts_at);
  const end = toDateKey(entry.ends_at);
  if (start === end) return [start];
  const endParts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(entry.ends_at));
  const readNumber = (type: string) => Number(endParts.find((part) => part.type === type)?.value ?? "-1");
  const exclusiveEnd = readNumber("hour") === 0 && readNumber("minute") === 0 && readNumber("second") === 0 ? addCalendarDays(end, -1) : end;
  return listCalendarDates(start, exclusiveEnd);
}

/** Returns the next eligible appointment for a selected local calendar date. */
export function getUpcomingCalendarEntry(
  entries: readonly ServiceBookingCalendarEntry[],
  selectedDate: string,
  timeZone: string,
  now = new Date(),
): ServiceBookingCalendarEntry | null {
  if (!isValidCalendarDate(selectedDate) || !isValidTimeZone(timeZone)) return null;

  const today = calendarDateInTimeZone(now, timeZone);
  if (compareCalendarDates(selectedDate, today) < 0) return null;

  return [...entries]
    .filter((entry) => !UPCOMING_EXCLUDED_STATUSES.has(entry.status.trim().toLowerCase()) && Date.parse(entry.ends_at) > now.getTime())
    .sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at) || Date.parse(left.ends_at) - Date.parse(right.ends_at) || left.id.localeCompare(right.id))[0] ?? null;
}

function calendarDateOrdinal(value: string): number {
  const match = value.match(CALENDAR_DATE_PATTERN);
  if (!match) throw new Error("A valid calendar date is required.");
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000;
}

function calendarDateInTimeZone(value: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${read("year")}-${read("month")}-${read("day")}`;
}
