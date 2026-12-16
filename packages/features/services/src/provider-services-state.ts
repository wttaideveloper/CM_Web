import { readServiceBookingIdQueryParam } from "./service-booking-management";

export type ProviderScheduleView = "today" | "day" | "week";
export type ProviderServicesTab = "services" | "schedule" | "bookings";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Returns the current browser-local date in the date-input format. */
export function getProviderTodayDate(): string {
  const date = new Date();
  return formatProviderDate(date);
}

/** Returns a valid date-input value, or the current browser-local date. */
export function normalizeProviderDate(value: string | null | undefined): string {
  if (!value || !DATE_PATTERN.test(value)) return getProviderTodayDate();

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? value
    : getProviderTodayDate();
}

/** Moves a date-input value by a number of calendar days. */
export function shiftProviderDate(value: string, days: number): string {
  const [year, month, day] = normalizeProviderDate(value).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return formatProviderDate(date);
}

/** Formats a date for consistent, date-only UI labels without a timezone rollover. */
export function formatProviderDateLabel(value: string): string {
  const [year, month, day] = normalizeProviderDate(value).split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "short",
    weekday: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Reads safe Provider Services navigation state from the current URL. */
export function readProviderServicesUrlState(): {
  tab: ProviderServicesTab;
  view: ProviderScheduleView;
  date: string;
  bookingId: string | null;
} {
  if (typeof window === "undefined") {
    return { tab: "services", view: "today", date: getProviderTodayDate(), bookingId: null };
  }

  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  const view = params.get("view");
  return {
    tab: tab === "schedule" || tab === "bookings" ? tab : "services",
    view: view === "day" || view === "week" ? view : "today",
    date: normalizeProviderDate(params.get("date")),
    bookingId: readServiceBookingIdQueryParam(params.get("booking_id")),
  };
}

/** Updates Provider Services URL state without causing navigation or a data request. */
export function updateProviderServicesUrlState(
  values: Partial<{
    tab: ProviderServicesTab;
    view: ProviderScheduleView;
    date: string;
    bookingId?: string;
  }>,
  historyMode: "replace" | "push" = "replace",
): void {
  if (typeof window === "undefined") return;

  const url = new URL(window.location.href);
  Object.entries(values).forEach(([key, value]) => {
    const queryKey = key === "bookingId" ? "booking_id" : key;
    if (!value || (key === "tab" && value === "services") || (key === "view" && value === "today")) {
      url.searchParams.delete(queryKey);
    } else {
      url.searchParams.set(queryKey, value);
    }
  });
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  if (historyMode === "push") window.history.pushState(window.history.state, "", nextUrl);
  else window.history.replaceState(window.history.state, "", nextUrl);
}

function formatProviderDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
