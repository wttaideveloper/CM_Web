import {
  addCalendarDays,
  getServiceBookingCalendarRange,
  listCalendarDates,
  moveServiceBookingCalendarDate,
  type ServiceBookingCalendarView,
} from "./service-booking-calendar.models.ts";

const MODULES = ["service", "event", "training"] as const;
const SCOPES = ["business", "assigned", "platform"] as const;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type UnifiedCalendarModule = (typeof MODULES)[number];
export type UnifiedCalendarScope = (typeof SCOPES)[number];
export type UnifiedCalendarView = ServiceBookingCalendarView;

export type UnifiedCalendarAttendees = {
  registered: number | null;
  capacity: number | null;
  pending_payment: number | null;
  available: number | null;
};

export type UnifiedCalendarEntry = {
  id: string;
  module: UnifiedCalendarModule;
  kind: string;
  title: string;
  subtitle: string | null;
  starts_at: string;
  ends_at: string;
  timezone: string;
  source_timezone: string | null;
  status: string;
  color_key: string | null;
  delivery_mode: string | null;
  enterprise_id: string | null;
  provider_id: string | null;
  provider_name: string | null;
  attendees: UnifiedCalendarAttendees;
  meeting: Record<string, unknown> | null;
  service_id: string | null;
  booking_ids: string[];
  reference: string | null;
  customer_name: string | null;
  payment_status: string | null;
  event_id: string | null;
  session_id: string | null;
  training_id: string | null;
  detail_path: string | null;
};

export type UnifiedCalendarLegendItem = {
  key: string;
  label: string;
};

export type UnifiedCalendarLegend = UnifiedCalendarLegendItem[];

export type UnifiedCalendarFeed = {
  items: UnifiedCalendarEntry[];
  total: number;
  date_from: string;
  date_to: string;
  timezone: string;
  range_starts_at: string;
  range_ends_at: string;
  modules: UnifiedCalendarModule[];
  scope: UnifiedCalendarScope;
  legend: UnifiedCalendarLegend;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown, field: string): string;
function readString(value: unknown, field: string, nullable: true): string | null;
function readString(value: unknown, field: string, nullable = false): string | null {
  if ((value === null || value === undefined) && nullable) return null;
  if (typeof value !== "string" || !value.trim()) throw new Error(`Unified Calendar field ${field} is malformed.`);
  return value;
}

function readNullableString(value: unknown, field: string): string | null {
  return readString(value, field, true);
}

function readNullableNonNegativeInteger(value: unknown, field: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error(`Unified Calendar field ${field} is malformed.`);
  return value;
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isTimezone(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

function readAttendees(value: unknown): UnifiedCalendarAttendees {
  if (!isRecord(value)) throw new Error("Unified Calendar attendees are malformed.");
  return {
    registered: readNullableNonNegativeInteger(value.registered, "attendees.registered"),
    capacity: readNullableNonNegativeInteger(value.capacity, "attendees.capacity"),
    pending_payment: readNullableNonNegativeInteger(value.pending_payment, "attendees.pending_payment"),
    available: readNullableNonNegativeInteger(value.available, "attendees.available"),
  };
}

function readMeeting(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new Error("Unified Calendar meeting is malformed.");
  return { ...value };
}

function readLegend(value: unknown): UnifiedCalendarLegend {
  if (!Array.isArray(value)) throw new Error("Unified Calendar legend is malformed.");
  return value.map((item) => {
    if (!isRecord(item)) throw new Error("Unified Calendar legend is malformed.");
    return {
      key: readString(item.key, "legend.key"),
      label: readString(item.label, "legend.label"),
    };
  });
}

function normalizeEntry(value: unknown): UnifiedCalendarEntry {
  if (!isRecord(value)) throw new Error("Unified Calendar contains a malformed entry.");
  const module = value.module;
  if (!MODULES.includes(module as UnifiedCalendarModule)) throw new Error("Unified Calendar entry module is unsupported.");
  const normalizedModule = module as UnifiedCalendarModule;
  const startsAt = readString(value.starts_at, "starts_at");
  const endsAt = readString(value.ends_at, "ends_at");
  if (!isTimestamp(startsAt) || !isTimestamp(endsAt) || Date.parse(endsAt) <= Date.parse(startsAt)) throw new Error("Unified Calendar entry time range is malformed.");

  const serviceId = readNullableString(value.service_id, "service_id");
  const eventId = readNullableString(value.event_id, "event_id");
  const sessionId = readNullableString(value.session_id, "session_id");
  const trainingId = readNullableString(value.training_id, "training_id");
  const kind = readString(value.kind, "kind");
  if (normalizedModule === "service" && !serviceId) throw new Error("Unified Calendar Service entry identity is missing.");
  if (normalizedModule === "event" && !eventId) throw new Error("Unified Calendar Event entry identity is missing.");
  if (normalizedModule === "training" && (!trainingId || (kind !== "training" && !sessionId))) throw new Error("Unified Calendar Training entry identity is missing.");

  const rawBookingIds = value.booking_ids;
  const rawBookingIdList = rawBookingIds === null || rawBookingIds === undefined ? null : Array.isArray(rawBookingIds) ? rawBookingIds : null;
  const bookingIds = rawBookingIdList ? rawBookingIdList.filter((id): id is string => typeof id === "string" && Boolean(id.trim())) : null;
  if (normalizedModule === "service" && (!rawBookingIdList || !bookingIds || bookingIds.length !== rawBookingIdList.length)) throw new Error("Unified Calendar Service booking_ids are malformed.");

  return {
    id: readString(value.id, "id"),
    module: normalizedModule,
    kind,
    title: readString(value.title, "title"),
    subtitle: readNullableString(value.subtitle, "subtitle"),
    starts_at: startsAt,
    ends_at: endsAt,
    timezone: isTimezone(value.timezone) ? value.timezone : (() => { throw new Error("Unified Calendar timezone is malformed."); })(),
    source_timezone: value.source_timezone === null || value.source_timezone === undefined ? null : (isTimezone(value.source_timezone) ? value.source_timezone : (() => { throw new Error("Unified Calendar source_timezone is malformed."); })()),
    status: readString(value.status, "status"),
    color_key: readNullableString(value.color_key, "color_key"),
    delivery_mode: readNullableString(value.delivery_mode, "delivery_mode"),
    enterprise_id: readNullableString(value.enterprise_id, "enterprise_id"),
    provider_id: readNullableString(value.provider_id, "provider_id"),
    provider_name: readNullableString(value.provider_name, "provider_name"),
    attendees: readAttendees(value.attendees),
    meeting: readMeeting(value.meeting),
    service_id: serviceId,
    booking_ids: bookingIds ?? [],
    reference: readNullableString(value.reference, "reference"),
    customer_name: readNullableString(value.customer_name, "customer_name"),
    payment_status: readNullableString(value.payment_status, "payment_status"),
    event_id: eventId,
    session_id: sessionId,
    training_id: trainingId,
    detail_path: readNullableString(value.detail_path, "detail_path"),
  };
}

/** Strictly normalizes the complete, non-paginated Unified Calendar response. */
export function normalizeUnifiedCalendarFeed(value: unknown): UnifiedCalendarFeed {
  if (!isRecord(value)) throw new Error("The Unified Calendar response is malformed.");
  const rawItems = value.items;
  const rawTotal = value.total;
  if (!Array.isArray(rawItems) || typeof rawTotal !== "number" || !Number.isInteger(rawTotal) || rawTotal < 0 || rawTotal !== rawItems.length) throw new Error("The Unified Calendar response is malformed.");
  const total = rawTotal;
  if (!isDate(value.date_from) || !isDate(value.date_to) || value.date_from > value.date_to || !isTimezone(value.timezone) || !isTimestamp(value.range_starts_at) || !isTimestamp(value.range_ends_at) || Date.parse(value.range_ends_at) <= Date.parse(value.range_starts_at)) throw new Error("The Unified Calendar response range is malformed.");
  if (!Array.isArray(value.modules) || !value.modules.every((module) => MODULES.includes(module as UnifiedCalendarModule))) throw new Error("The Unified Calendar response modules are malformed.");
  if (!SCOPES.includes(value.scope as UnifiedCalendarScope)) throw new Error("The Unified Calendar response scope is unauthorized.");
  const legend = readLegend(value.legend);
  const items = rawItems.map(normalizeEntry);
  return {
    items,
    total,
    date_from: value.date_from,
    date_to: value.date_to,
    timezone: value.timezone,
    range_starts_at: value.range_starts_at,
    range_ends_at: value.range_ends_at,
    modules: [...new Set(value.modules)] as UnifiedCalendarModule[],
    scope: value.scope as UnifiedCalendarScope,
    legend,
  };
}

export function getUnifiedCalendarRange(view: UnifiedCalendarView, selectedDate: string) {
  return getServiceBookingCalendarRange(view, selectedDate);
}

export function moveUnifiedCalendarDate(view: UnifiedCalendarView, selectedDate: string, direction: -1 | 1) {
  return moveServiceBookingCalendarDate(view, selectedDate, direction);
}

export { listCalendarDates };

/** Returns the local calendar dates occupied by an entry using start-inclusive/end-exclusive semantics. */
export function getUnifiedCalendarEntryDateKeys(entry: Pick<UnifiedCalendarEntry, "starts_at" | "ends_at">, timeZone: string): string[] {
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const toDateKey = (value: string) => {
    const parts = formatter.formatToParts(new Date(value));
    const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
    return `${read("year")}-${read("month")}-${read("day")}`;
  };
  const startDate = toDateKey(entry.starts_at);
  const endDate = toDateKey(entry.ends_at);
  const endParts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(entry.ends_at));
  const readNumber = (type: string) => Number(endParts.find((part) => part.type === type)?.value ?? "-1");
  const exclusiveEndDate = readNumber("hour") === 0 && readNumber("minute") === 0 && readNumber("second") === 0 ? addCalendarDays(endDate, -1) : endDate;
  return listCalendarDates(startDate, exclusiveEndDate);
}
