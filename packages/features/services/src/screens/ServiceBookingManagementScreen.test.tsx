/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import ServiceBookingManagementScreen from "./ServiceBookingManagementScreen";

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  search: "",
}));

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/services/bookings",
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("../service-booking.service", () => ({
  SERVICE_BOOKING_PAGE_SIZE: 10,
  ServiceBookingApiError: class ServiceBookingApiError extends Error {},
  enterpriseServiceBookingsQueryKey: (request: { enterpriseId: string; page: number }) => [
    "enterprise-service-bookings",
    request.enterpriseId,
    request.page,
  ],
  getEnterpriseServiceBookings: vi.fn(),
}));
vi.mock("./ServiceBookingDetailsPanel", () => ({
  ServiceBookingDetailsPanel: ({
    bookingId,
    onClearSelection,
    sectionRef,
  }: {
    bookingId: string | null;
    onClearSelection: () => void;
    sectionRef?: React.Ref<HTMLElement>;
  }) => (
    <section ref={sectionRef} aria-label="booking-details">
      <h3>Booking Details</h3>
      {bookingId ? <p data-testid="selected-booking">{bookingId}</p> : <p>Select a booking</p>}
      {bookingId ? <button type="button" onClick={onClearSelection}>Close Details</button> : null}
    </section>
  ),
}));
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
  navigation.replace.mockReset();
  scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollIntoView = scrollIntoView as unknown as typeof HTMLElement.prototype.scrollIntoView;
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = vi.fn();
  vi.mocked(useQuery).mockReturnValue({
    data: { items: bookings, total: bookings.length, page: 1, page_size: 10 },
    error: null,
    isError: false,
    isFetching: false,
    isPending: false,
    refetch: vi.fn(),
  } as never);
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
  it("places details below pagination, scrolls on consecutive selections, and closes without resetting the list", async () => {
    await renderScreen();

    const listing = container?.querySelector("[aria-labelledby='service-booking-table-title']");
    const details = container?.querySelector("[aria-label='booking-details']");
    expect(listing?.compareDocumentPosition(details as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(details?.compareDocumentPosition(container?.querySelector("[aria-label='manual-booking']") as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    const viewButtons = Array.from(container?.querySelectorAll("tbody button") ?? []);
    await act(async () => {
      (viewButtons[0] as HTMLButtonElement).click();
    });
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
});
