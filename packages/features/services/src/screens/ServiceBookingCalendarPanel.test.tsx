/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import { ServiceBookingCalendarPanel } from "./ServiceBookingCalendarPanel";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
const navigation = vi.hoisted(() => ({ push: vi.fn(), searchParams: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/services/bookings",
  useRouter: () => ({ push: navigation.push }),
  useSearchParams: () => navigation.searchParams,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const calendarEntry = {
  module: "service" as const,
  id: "11111111-1111-4111-8111-111111111111",
  reference: "SB-123",
  title: "Wellness consultation",
  service_id: "22222222-2222-4222-8222-222222222222",
  starts_at: "2026-11-30T10:00:00+05:30",
  ends_at: "2026-11-30T11:00:00+05:30",
  timezone: "Asia/Kolkata",
  service_timezone: "Asia/Kolkata",
  status: "confirmed",
  stage: "confirmed",
  payment_status: "not_required",
  provider_id: "33333333-3333-4333-8333-333333333333",
  provider_name: "Provider One",
  customer_name: "Customer One",
  participants: 1,
  delivery_mode: "in_person",
  source: "customer",
  rescheduled: false,
  allowed_statuses: ["in_progress"],
  detail_path: "/admin/services/bookings?booking_id=11111111-1111-4111-8111-111111111111",
};
const calendarEntries = [
  calendarEntry,
  { ...calendarEntry, id: "11111111-1111-4111-8111-111111111112", reference: "SB-124", starts_at: "2026-11-30T09:00:00+05:30", ends_at: "2026-11-30T10:00:00+05:30" },
  { ...calendarEntry, id: "11111111-1111-4111-8111-111111111113", reference: "SB-125", starts_at: "2026-11-30T11:00:00+05:30", ends_at: "2026-11-30T12:00:00+05:30" },
  { ...calendarEntry, id: "11111111-1111-4111-8111-111111111114", reference: "SB-126", starts_at: "2026-11-30T12:00:00+05:30", ends_at: "2026-11-30T13:00:00+05:30" },
];

let root: Root | null = null;
let container: HTMLDivElement | null = null;
const queryCalls: Array<{ queryKey: readonly unknown[]; enabled?: boolean }> = [];
let calendarState: "data" | "loading" | "error" | "empty" = "data";
let providerState: "ok" | "forbidden" | "notFound" | "notApproved" | "suspended" | "inactive" | "unavailable" = "ok";

beforeEach(() => {
  queryCalls.length = 0;
  calendarState = "data";
  providerState = "ok";
  navigation.push.mockReset();
  navigation.searchParams = new URLSearchParams();
  vi.mocked(useQuery).mockImplementation(((options: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    queryCalls.push(options);
    if (options.queryKey[0] === "enterprise-service-booking-calendar-provider-options") {
      if (providerState === "forbidden") {
        return { data: undefined, error: new Error("PROVIDER_FORBIDDEN"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
      }
      if (providerState === "notFound") {
        return { data: undefined, error: new Error("ENTERPRISE_NOT_FOUND"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
      }
      if (providerState === "notApproved") {
        return { data: undefined, error: new Error("PROVIDER_NOT_APPROVED"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
      }
      if (providerState === "suspended") {
        return { data: undefined, error: new Error("PROVIDER_SUSPENDED"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
      }
      if (providerState === "inactive") {
        return { data: undefined, error: new Error("ENTERPRISE_INACTIVE"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
      }
      if (providerState === "unavailable") {
        return { data: undefined, error: new Error("PROVIDER_CHECK_UNAVAILABLE"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
      }
      return { data: [], error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() };
    }
    if (calendarState === "loading") return { data: undefined, error: null, isError: false, isFetching: true, isPending: true, refetch: vi.fn() };
    if (calendarState === "error") return { data: undefined, error: new Error("Calendar unavailable"), isError: true, isFetching: false, isPending: false, refetch: vi.fn() };
    if (calendarState === "empty") return { data: { items: [], total: 0, date_from: "2026-11-30", date_to: "2026-12-06", timezone: "Asia/Kolkata", range_starts_at: "2026-11-29T18:30:00Z", range_ends_at: "2026-12-06T18:30:00Z" }, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() };
    return {
      data: { items: calendarEntries, total: calendarEntries.length, date_from: "2026-11-30", date_to: "2026-12-06", timezone: "Asia/Kolkata", range_starts_at: "2026-11-29T18:30:00Z", range_ends_at: "2026-12-06T18:30:00Z" },
      error: null,
      isError: false,
      isFetching: false,
      isPending: false,
      refetch: vi.fn(),
    };
  }) as never);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
  vi.useRealTimers();
});

async function renderPanel(
  enabled = true,
  onSelectBooking = vi.fn(),
  providerOptionsLoader?: () => Promise<readonly { id: string; userId: string; fullName: string }[]>,
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<ServiceBookingCalendarPanel enterpriseId="enterprise-1" enabled={enabled} serviceOptions={[{ id: "service-1", enterprise_id: "enterprise-1", service_name: "Wellness consultation" } as never]} providerOptionsLoader={providerOptionsLoader} onSelectBooking={onSelectBooking} />);
  });
  return onSelectBooking;
}

describe("ServiceBookingCalendarPanel", () => {
  it("renders distinct 403 and 404 provider alerts with Retry", async () => {
    const loader = vi.fn(async () => []);
    providerState = "forbidden";
    await renderPanel(true, vi.fn(), loader);
    expect(container?.textContent).toContain("permission");
    const forbiddenRetry = Array.from(container?.querySelectorAll("button") ?? [])
      .find((button) => button.textContent === "Retry");
    expect(forbiddenRetry).toBeInstanceOf(HTMLButtonElement);

    await act(async () => root?.unmount());
    container?.remove();
    root = null;
    container = null;

    providerState = "notFound";
    await renderPanel(true, vi.fn(), loader);
    expect(container?.textContent).toContain("enterprise could not be found");
  });

  it("renders ineligible provider states without Retry", async () => {
    for (const state of ["notApproved", "suspended", "inactive"] as const) {
      providerState = state;
      await renderPanel(true, vi.fn(), async () => []);
      expect(container?.textContent).not.toContain("Retry");
      await act(async () => root?.unmount());
      container?.remove();
      root = null;
      container = null;
    }
  });

  it("does not query while the Calendar tab is inactive", async () => {
    await renderPanel(false);
    const calendarCall = queryCalls.find((call) => call.queryKey[0] === "enterprise-service-booking-calendar");
    expect(calendarCall?.enabled).toBe(false);
  });

  it("renders loading, empty and error states without exposing stale appointments", async () => {
    calendarState = "loading";
    await renderPanel();
    expect(container?.textContent).toContain("Loading Service appointments...");
    await act(async () => root?.unmount());
    container?.remove();
    root = null;
    container = null;

    calendarState = "empty";
    await renderPanel();
    expect(container?.textContent).toContain("No appointments match this calendar range and filters.");
    await act(async () => root?.unmount());
    container?.remove();
    root = null;
    container = null;

    calendarState = "error";
    await renderPanel();
    expect(container?.textContent).toContain("The Service Booking calendar could not be loaded. Try again.");
  });

  it("supports view navigation, filter changes and booking deep-link selection", async () => {
    const selectBooking = await renderPanel();
    expect(container?.textContent).toContain("Wellness consultation");
    expect(container?.textContent).toContain("+1 more appointments");
    const more = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "+1 more appointments") as HTMLButtonElement;
    await act(async () => more.click());
    expect(container?.querySelector('[aria-label="Appointments for 2026-11-30"]')).not.toBeNull();
    expect(navigation.push).toHaveBeenCalledWith(expect.stringContaining("calendar_view=day"), { scroll: false });
    expect(navigation.push).toHaveBeenCalledWith(expect.stringContaining("calendar_date=2026-11-30"), { scroll: false });
    const dayAppointments = Array.from(container?.querySelectorAll('[aria-label^="Open booking"]') ?? []).map((button) => button.textContent ?? "");
    expect(dayAppointments).toHaveLength(4);
    expect(dayAppointments[0]).toContain("9:00 AM");
    expect(dayAppointments[3]).toContain("12:00 PM");

    const week = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Week") as HTMLButtonElement;
    await act(async () => week.click());
    expect(container?.querySelector('[aria-pressed="true"]')?.textContent).toBe("Week");
    expect(container?.querySelector('[aria-label="Scrollable Service Booking week"]')?.className).toContain("overflow-x-auto");
    expect(container?.querySelector('[role="grid"][aria-label="Service Booking week"]')?.className).toContain("min-w-[720px]");
    expect(navigation.push).toHaveBeenCalledWith(expect.stringContaining("calendar_view=week"), { scroll: false });

    const serviceSelect = container?.querySelector("select") as HTMLSelectElement;
    Object.defineProperty(serviceSelect, "value", { value: "service-1", configurable: true });
    await act(async () => serviceSelect.dispatchEvent(new Event("change", { bubbles: true })));
    const latestCalendarCall = queryCalls.filter((call) => call.queryKey[0] === "enterprise-service-booking-calendar").at(-1);
    expect(latestCalendarCall?.queryKey).toContain("service-1");
    const clearFilters = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Clear filters") as HTMLButtonElement;
    await act(async () => clearFilters.click());
    const clearedCalendarCall = queryCalls.filter((call) => call.queryKey[0] === "enterprise-service-booking-calendar").at(-1);
    expect(clearedCalendarCall?.queryKey).not.toContain("service-1");

    const appointment = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.getAttribute("aria-label")?.includes("SB-123")) as HTMLButtonElement;
    await act(async () => appointment.click());
    expect(selectBooking).toHaveBeenCalledWith(calendarEntry.id);
  });

  it("shows the viewed period, timezone-aware Today and adjacent-month styling", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T06:00:00Z"));
    navigation.searchParams = new URLSearchParams("calendar_date=2026-12-01&calendar_view=month");
    await renderPanel();

    expect(container?.textContent).toContain("December 2026");
    expect(container?.querySelector('button[aria-current="date"]')?.getAttribute("aria-label")).toBe("Show appointments for Thu, Dec 3");
    expect(container?.querySelector('[data-calendar-date="2026-11-30"]')?.getAttribute("data-adjacent")).toBe("true");
    expect(container?.querySelector('[data-calendar-date="2026-12-01"]')?.getAttribute("data-adjacent")).toBe("false");

    const week = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Week") as HTMLButtonElement;
    await act(async () => week.click());
    expect(container?.textContent).toContain("Nov 30");
    expect(container?.textContent).toContain("Dec 6, 2026");
  });

  it("opens Day view from a date heading without opening a booking", async () => {
    const selectBooking = await renderPanel();
    const dateHeading = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Mon, Nov 30") as HTMLButtonElement;
    await act(async () => dateHeading.click());

    expect(container?.querySelector('[aria-label="Appointments for 2026-11-30"]')).not.toBeNull();
    expect(navigation.push).toHaveBeenCalledWith(expect.stringContaining("calendar_view=day"), { scroll: false });
    expect(selectBooking).not.toHaveBeenCalled();
  });
});
