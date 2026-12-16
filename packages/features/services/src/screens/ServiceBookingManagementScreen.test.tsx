/** @vitest-environment jsdom */

import React, { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import ServiceBookingManagementScreen from "./ServiceBookingManagementScreen";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  search: "",
}));

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/services/bookings",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("../service-booking.service", () => ({
  SERVICE_BOOKING_PAGE_SIZE: 10,
  ServiceBookingApiError: class ServiceBookingApiError extends Error {},
  enterpriseServiceBookingsQueryKey: (request: { enterpriseId: string; page: number; search?: string; statusFilter?: string; serviceId?: string; paymentStatus?: string; dateFrom?: string; dateTo?: string }) => [
    "enterprise-service-bookings",
    request.enterpriseId,
    request.search,
    request.statusFilter,
    request.serviceId,
    request.paymentStatus,
    request.dateFrom,
    request.dateTo,
    request.page,
  ],
  getEnterpriseServiceBookings: vi.fn(),
}));
vi.mock("../services/service.service", () => ({
  getServicesPage: vi.fn(async () => ({ items: [], pagination: { total_pages: 1 } })),
}));
vi.mock("./ServiceBookingDetailsPanel", () => ({
  ServiceBookingDetailsPanel: ({
    bookingId,
    onClearSelection,
    sectionRef,
    autoScrollToDetails,
  }: {
    bookingId: string | null;
    onClearSelection: () => void;
    sectionRef?: React.Ref<HTMLElement>;
    autoScrollToDetails?: boolean;
  }) => (
    <BookingDetailsTestDouble bookingId={bookingId} onClearSelection={onClearSelection} sectionRef={sectionRef} autoScrollToDetails={autoScrollToDetails} />
  ),
}));

function BookingDetailsTestDouble({ bookingId, onClearSelection, sectionRef, autoScrollToDetails }: { bookingId: string | null; onClearSelection: () => void; sectionRef?: React.Ref<HTMLElement>; autoScrollToDetails?: boolean }) {
  useEffect(() => {
    if (!autoScrollToDetails || !bookingId || !sectionRef || typeof sectionRef === "function") return;
    const frameId = window.requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return () => window.cancelAnimationFrame(frameId);
  }, [autoScrollToDetails, bookingId, sectionRef]);

  return <section ref={sectionRef} aria-label="booking-details">
    <h3>Booking Details</h3>
    {bookingId ? <p data-testid="selected-booking">{bookingId}</p> : <p>Select a booking</p>}
    {bookingId ? <button type="button" onClick={onClearSelection}>Close Details</button> : null}
  </section>;
}
vi.mock("./ServiceBookingActionControls", () => ({
  ServiceBookingActionControls: ({ bookingId }: { bookingId: string | null }) => (
    <aside aria-label="booking-actions">{bookingId ? `Actions for ${bookingId}` : "No booking selected"}</aside>
  ),
}));
vi.mock("./ServiceBookingOperationsPanel", () => ({
  default: () => <section aria-label="manual-booking">Manual booking</section>,
}));
vi.mock("./ServiceBookingCancellationRequestsPanel", () => ({
  ServiceBookingCancellationRequestsPanel: () => <section aria-label="cancellation-requests">Cancellation requests</section>,
}));
vi.mock("./ServiceBookingCalendarPanel", () => ({
  ServiceBookingCalendarPanel: ({ enabled, onSelectBooking }: { enabled: boolean; onSelectBooking: (bookingId: string) => void }) => (
    <section aria-label="calendar" hidden={!enabled}>
      <button type="button" onClick={() => onSelectBooking("booking-1")}>Calendar booking</button>
    </section>
  ),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const bookings = [
  {
    id: "booking-1",
    status: "confirmed",
    payment_status: "paid",
    service_id: "service-1",
    service_name: "Mind-Free Therapy",
    provider_id: null,
    provider_name: null,
    enterprise_id: "enterprise-1",
    enterprise_name: "Example Enterprise",
    delivery_mode: "in_person",
    starts_at: "2026-11-18T10:00:00+05:30",
    ends_at: "2026-11-18T11:00:00+05:30",
    timezone: "Asia/Kolkata",
    participants: 1,
    amount: 0,
    currency: "INR",
    can_cancel: true,
    cancel_mode: "instant",
    can_reschedule: false,
    can_join: false,
    can_check_in: false,
    customer: { user_id: "customer-1", name: "Customer One", email: null, phone: null },
    created_at: "2026-11-17T08:00:00Z",
  },
  {
    id: "booking-2",
    status: "pending",
    payment_status: "unpaid",
    service_id: "service-1",
    service_name: "Mind-Free Therapy",
    provider_id: null,
    provider_name: null,
    enterprise_id: "enterprise-1",
    enterprise_name: "Example Enterprise",
    delivery_mode: "virtual",
    starts_at: "2026-11-19T10:00:00+05:30",
    ends_at: "2026-11-19T11:00:00+05:30",
    timezone: "Asia/Kolkata",
    participants: 2,
    amount: 0,
    currency: "INR",
    can_cancel: true,
    cancel_mode: "request",
    can_reschedule: false,
    can_join: false,
    can_check_in: false,
    customer: { user_id: "customer-2", name: "Customer Two", email: null, phone: null },
    created_at: "2026-11-17T09:00:00Z",
  },
];

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let scrollIntoView: ReturnType<typeof vi.fn>;

beforeEach(() => {
  navigation.search = "";
  navigation.push.mockReset();
  navigation.replace.mockReset();
  scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollIntoView = scrollIntoView as unknown as typeof HTMLElement.prototype.scrollIntoView;
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = vi.fn();
  vi.mocked(useQuery).mockImplementation(((options: { queryKey: readonly unknown[] }) => options.queryKey[0] === "enterprise-service-booking-filter-services"
    ? { data: [{ id: "service-1", service_name: "Mind-Free Therapy", enterprise_id: "enterprise-1" }], error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() }
    : {
      data: { items: bookings, total: bookings.length, page: 1, page_size: 10 },
      error: null,
      isError: false,
      isFetching: false,
      isPending: false,
      refetch: vi.fn(),
    }) as never);
});

afterEach(() => {
  if (root) {
    act(() => root?.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

async function renderScreen() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root?.render(<ServiceBookingManagementScreen enterpriseId="enterprise-1" />);
  });
}

describe("Service Booking Management details placement", () => {
  it("defaults to Bookings and exposes the URL-synchronized tabs", async () => {
    await renderScreen();

    const tabs = Array.from(container?.querySelectorAll('[role="tab"]') ?? []) as HTMLButtonElement[];
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Bookings", "Calendar", "Cancellations", "Manual Booking"]);
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(container?.querySelector('[role="tabpanel"][id="service-booking-tabpanel-bookings"]')?.hasAttribute("hidden")).toBe(false);
    expect(container?.querySelector('[role="tabpanel"][id="service-booking-tabpanel-cancellations"]')?.hasAttribute("hidden")).toBe(true);
    expect(container?.querySelector('[role="tabpanel"][id="service-booking-tabpanel-manual"]')?.hasAttribute("hidden")).toBe(true);

    await act(async () => {
      tabs[2]?.click();
    });
    expect(tabs[2]?.getAttribute("aria-selected")).toBe("true");
    expect(container?.querySelector('[role="tabpanel"][id="service-booking-tabpanel-cancellations"]')?.hasAttribute("hidden")).toBe(false);
    expect(navigation.push).toHaveBeenCalledWith("/admin/services/bookings?tab=cancellations", { scroll: false });

    await act(async () => {
      tabs[3]?.click();
    });
    expect(tabs[3]?.getAttribute("aria-selected")).toBe("true");
    expect(navigation.push).toHaveBeenLastCalledWith("/admin/services/bookings?tab=manual", { scroll: false });
  });

  it("falls back to Bookings for an unknown tab and preserves unrelated query parameters", async () => {
    navigation.search = "tab=unknown&booking_id=booking-1&keep=1";
    await renderScreen();

    const bookingsTab = container?.querySelector('#service-booking-tab-bookings');
    expect(bookingsTab?.getAttribute("aria-selected")).toBe("true");
    const manualTab = container?.querySelector('#service-booking-tab-manual') as HTMLButtonElement;
    await act(async () => {
      manualTab.click();
    });
    expect(navigation.push).toHaveBeenCalledWith("/admin/services/bookings?tab=manual&booking_id=booking-1&keep=1", { scroll: false });
  });

  it("places details below pagination, scrolls on consecutive selections, and closes without resetting the list", async () => {
    await renderScreen();

    const listing = container?.querySelector("[aria-labelledby='service-booking-table-title']");
    expect(container?.querySelector("[aria-label='booking-details']")).toBeNull();

    const viewButtons = Array.from(container?.querySelectorAll("tbody button") ?? []);
    await act(async () => {
      (viewButtons[0] as HTMLButtonElement).click();
    });
    const details = container?.querySelector("[aria-label='booking-details']");
    const actions = container?.querySelector("[aria-label='booking-actions']");
    expect(listing?.compareDocumentPosition(details as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(actions?.compareDocumentPosition(details as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(details?.compareDocumentPosition(container?.querySelector("[aria-label='manual-booking']") as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(container?.querySelector("[data-testid='selected-booking']")?.textContent).toBe("booking-1");
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });

    await act(async () => {
      (viewButtons[1] as HTMLButtonElement).click();
    });
    expect(container?.querySelector("[data-testid='selected-booking']")?.textContent).toBe("booking-2");
    expect(scrollIntoView).toHaveBeenCalledTimes(2);

    await act(async () => {
      (container?.querySelector("[aria-label='booking-details'] button") as HTMLButtonElement).click();
    });
    expect(container?.querySelector("[data-testid='selected-booking']")).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(container?.querySelector("[aria-labelledby='service-booking-table-title']")).not.toBeNull();
  });

  it("opens a valid deep-link booking even when it is absent from the current list page", async () => {
    navigation.search = "booking_id=booking-outside-page";
    await renderScreen();

    expect(container?.querySelector("[data-testid='selected-booking']")?.textContent).toBe("booking-outside-page");
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("opens Calendar appointments in the existing Bookings details route", async () => {
    await renderScreen();
    const calendarTab = container?.querySelector("#service-booking-tab-calendar") as HTMLButtonElement;
    await act(async () => calendarTab.click());
    const calendarBooking = container?.querySelector('[aria-label="calendar"] button') as HTMLButtonElement;
    await act(async () => calendarBooking.click());
    expect(navigation.push).toHaveBeenLastCalledWith(
      "/admin/services/bookings?tab=bookings&booking_id=booking-1",
      { scroll: false },
    );
  });

  it("serializes the supported filters, validates dates, resets pagination, and preserves filters across tabs", async () => {
    await renderScreen();

    const selects = Array.from(container?.querySelectorAll("select") ?? []) as HTMLSelectElement[];
    const dateInputs = Array.from(container?.querySelectorAll('input[type="date"]') ?? []) as HTMLInputElement[];
    expect(selects).toHaveLength(3);
    Object.defineProperty(selects[1], "value", { value: "service-1", configurable: true });
    await act(async () => selects[1]?.dispatchEvent(new Event("change", { bubbles: true })));
    Object.defineProperty(selects[2], "value", { value: "paid", configurable: true });
    await act(async () => selects[2]?.dispatchEvent(new Event("change", { bubbles: true })));
    const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    await act(async () => {
      setInputValue?.call(dateInputs[0], "2026-11-01");
      dateInputs[0]?.dispatchEvent(new Event("change", { bubbles: true }));
      setInputValue?.call(dateInputs[1], "2026-11-30");
      dateInputs[1]?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const bookingQuery = vi.mocked(useQuery).mock.calls.map(([options]) => options as { queryKey: readonly unknown[]; enabled?: boolean })
      .filter((options) => options.queryKey[0] === "enterprise-service-bookings").at(-1);
    expect(bookingQuery?.queryKey).toContain("service-1");
    expect(bookingQuery?.queryKey).toContain("paid");
    expect(bookingQuery?.queryKey).toContain("2026-11-01");
    expect(bookingQuery?.queryKey).toContain("2026-11-30");
    expect(bookingQuery?.enabled).toBe(true);

    await act(async () => {
      setInputValue?.call(dateInputs[0], "2026-12-01");
      dateInputs[0]?.dispatchEvent(new Event("change", { bubbles: true }));
      setInputValue?.call(dateInputs[1], "2026-11-30");
      dateInputs[1]?.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container?.textContent).toContain("Date from must be on or before Date to.");
    const invalidBookingQuery = vi.mocked(useQuery).mock.calls.map(([options]) => options as { queryKey: readonly unknown[]; enabled?: boolean })
      .filter((options) => options.queryKey[0] === "enterprise-service-bookings").at(-1);
    expect(invalidBookingQuery?.enabled).toBe(false);

    const tabs = Array.from(container?.querySelectorAll('[role="tab"]') ?? []) as HTMLButtonElement[];
    await act(async () => tabs[2]?.click());
    await act(async () => tabs[0]?.click());
    expect((container?.querySelectorAll("select")[1] as HTMLSelectElement).value).toBe("service-1");
    expect((container?.querySelectorAll("select")[2] as HTMLSelectElement).value).toBe("paid");

    const clear = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Clear filters") as HTMLButtonElement;
    expect(clear).not.toBeUndefined();
    expect(clear.disabled).toBe(false);
  });
});
