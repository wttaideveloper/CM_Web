/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import ProviderBookingsPanel from "./ProviderBookingsPanel";
import { getProviderAssignedServiceBookings, ServiceBookingApiError } from "../service-booking.service";

vi.mock("./ProviderBookingDetailsPanel", () => ({
  default: ({ bookingId, children }: { bookingId: string | null; children?: (booking: { status: string; allowed_statuses: string[] }) => React.ReactNode }) => <div data-testid="provider-booking-details">{bookingId ?? "No booking selected"}{bookingId ? children?.({ status: "confirmed", allowed_statuses: ["in_progress"] }) : null}</div>,
}));

vi.mock("../service-booking.service", async () => {
  const actual = await vi.importActual<typeof import("../service-booking.service")>("../service-booking.service");
  return {
    ...actual,
    getProviderAssignedServiceBookings: vi.fn(async (request: { page: number; pageSize?: number }) => ({
      items: request.page === 2 ? [] : [{
        id: "booking-1",
        status: "confirmed",
        payment_status: "paid",
        service_id: "service-1",
        service_name: "Nutrition consult",
        provider_id: "provider-1",
        provider_name: "Provider",
        enterprise_id: "enterprise-1",
        enterprise_name: "Enterprise",
        delivery_mode: "virtual",
        starts_at: "2026-11-17T09:00:00+05:30",
        ends_at: "2026-11-17T10:00:00+05:30",
        timezone: "Asia/Kolkata",
        participants: 1,
        amount: 125,
        currency: "USD",
        can_cancel: false,
        cancel_mode: null,
        can_reschedule: false,
        can_join: false,
        can_check_in: false,
        customer: { user_id: "customer-1", name: "Customer One", email: "customer@example.com", phone: null },
        created_at: "2026-11-10T09:00:00Z",
      }],
      total: 11,
      page: request.page,
      page_size: request.pageSize ?? 10,
    })),
  };
});

vi.mock("../services/service.service", () => ({
  getAllProviderAssignedServices: vi.fn(async () => [{ id: "service-1", service_name: "Nutrition consult" }]),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

beforeEach(() => {
  window.history.replaceState({}, "", "/admin/services");
});

function renderBookings() {
  container = document.createElement("div");
  document.body.appendChild(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(container);
  act(() => {
    root?.render(
      <QueryClientProvider client={queryClient}>
        <ProviderBookingsPanel enterpriseId="enterprise-1" providerUserId="provider-1" />
      </QueryClientProvider>,
    );
  });
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

describe("ProviderBookingsPanel", () => {
  it("opens a safe booking deep link from the Provider Services route", async () => {
    window.history.replaceState({}, "", "/admin/services?tab=bookings&booking_id=booking-1");
    renderBookings();
    await settle();

    expect(container?.querySelector('[data-testid="provider-booking-details"]')?.textContent).toContain("booking-1");
  });

  it("loads authorized booking data, renders customer/service fields, and opens details read-only", async () => {
    renderBookings();
    await settle();

    expect(container?.textContent).toContain("Customer One");
    expect(container?.textContent).toContain("Nutrition consult");
    expect(container?.textContent).toContain("Confirmed");
    expect(container?.textContent).toContain("$125.00");
    expect(container?.querySelector('select option[value="service-1"]')?.textContent).toBe("Nutrition consult");
    const bookingRow = container?.querySelector("tbody tr");
    expect(container?.querySelector(".overflow-x-auto table")?.className).toContain("min-w-[1180px]");
    expect(bookingRow?.querySelectorAll("td")[3]?.className).not.toContain("whitespace-nowrap");
    expect(bookingRow?.querySelectorAll("td")[3]?.textContent).toContain("Nov 17");
    expect(container?.textContent).not.toContain("Session actions");
    expect(container?.querySelector('[data-testid="provider-booking-details"]')).toBeNull();

    act(() => {
      const details = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "View details") as HTMLButtonElement;
      details.click();
    });
    expect(container?.querySelector('[data-testid="provider-booking-details"]')?.textContent).toContain("booking-1");
    expect(container?.textContent).toContain("Session actions");
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Start Session" && !(button as HTMLButtonElement).disabled)).toBe(true);
  });

  it("passes filters and pagination to the authorized list request without fetching per keystroke", async () => {
    renderBookings();
    await settle();
    const initialCalls = vi.mocked(getProviderAssignedServiceBookings).mock.calls.length;

    act(() => {
      const search = container?.querySelector('input[type="search"]') as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(search, "customer");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(vi.mocked(getProviderAssignedServiceBookings).mock.calls.length).toBe(initialCalls);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    const lastRequest = vi.mocked(getProviderAssignedServiceBookings).mock.calls.at(-1)?.[0];
    expect(lastRequest).toMatchObject({ search: "customer", page: 1 });

    act(() => {
      const status = container?.querySelectorAll("select")[1] as HTMLSelectElement;
      status.value = "confirmed";
      status.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    expect(vi.mocked(getProviderAssignedServiceBookings).mock.calls.at(-1)?.[0]).toMatchObject({ statusFilter: "confirmed", page: 1 });

    act(() => {
      const pageSize = container?.querySelector('select[aria-label="Page size"]') as HTMLSelectElement;
      pageSize.value = "20";
      pageSize.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    expect(vi.mocked(getProviderAssignedServiceBookings).mock.calls.at(-1)?.[0]).toMatchObject({ pageSize: 20, page: 1 });

    act(() => {
      const pageSize = container?.querySelector('select[aria-label="Page size"]') as HTMLSelectElement;
      pageSize.value = "10";
      pageSize.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();

    const next = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Next") as HTMLButtonElement;
    act(() => next.click());
    await settle();
    expect(vi.mocked(getProviderAssignedServiceBookings).mock.calls.at(-1)?.[0]).toMatchObject({ page: 2 });
    expect(container?.textContent).not.toContain("Service options are unavailable");
  });

  it("keeps empty and error states distinct", async () => {
    vi.mocked(getProviderAssignedServiceBookings).mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 10 });
    renderBookings();
    await settle();
    expect(container?.textContent).toContain("No bookings found");
    expect(container?.textContent).not.toContain("Unable to load bookings");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;

    vi.mocked(getProviderAssignedServiceBookings).mockReset().mockRejectedValue(new ServiceBookingApiError("Booking service unavailable", 403));
    renderBookings();
    await settle();
    expect(container?.textContent).toContain("Unable to load bookings");
    expect(container?.querySelector('[role="alert"]')).not.toBeNull();
  });
});
