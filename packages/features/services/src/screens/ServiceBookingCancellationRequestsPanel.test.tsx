/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ServiceBookingCancellationRequest } from "../service-booking.models";
import { ServiceBookingCancellationRequestsPanel } from "./ServiceBookingCancellationRequestsPanel";

const refetch = vi.fn();
const queryOptions: Array<{ queryKey: readonly unknown[]; enabled?: boolean }> = [];
const queryState = {
  data: undefined as { items: ServiceBookingCancellationRequest[]; total: number; page: number; page_size: number } | undefined,
  error: null as unknown,
  isError: false,
  isFetching: false,
  isPending: true,
};

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn((options: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    queryOptions.push(options);
    return { ...queryState, refetch };
  }),
}));

vi.mock("../service-booking.service", () => ({
  enterpriseServiceBookingCancellationRequestsQueryKey: (request: { enterpriseId: string; page: number }) => ["enterprise-service-booking-cancellation-requests", request.enterpriseId, request.page],
  getEnterpriseServiceBookingCancellationRequests: vi.fn(),
  ServiceBookingApiError: class ServiceBookingApiError extends Error {},
}));

vi.mock("./ServiceBookingCancellationDecisionControls", () => ({
  ServiceBookingCancellationDecisionControls: ({ request }: { request: ServiceBookingCancellationRequest }) => (
    <div data-testid={`decision-${request.id}`}>{request.request_status === "pending" ? "Approve Reject" : "Processed"}</div>
  ),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const request = (id: string, status: "pending" | "approved" | "rejected" = "pending"): ServiceBookingCancellationRequest => ({
  id,
  booking_id: `booking-${id}`,
  reference: `BK-${id}`,
  customer: { user_id: `customer-${id}`, name: "Customer", email: null, phone: null },
  service_id: "service-1",
  service_name: "Consultation",
  provider_id: "provider-1",
  provider_name: "Provider",
  starts_at: "2026-12-04T09:00:00+05:30",
  ends_at: "2026-12-04T10:00:00+05:30",
  timezone: "Asia/Kolkata",
  reason: "Customer request",
  requested_at: "2026-12-01T08:00:00Z",
  request_status: status,
  booking_status: "confirmed",
  payment_status: "not_required",
  refund_status: null,
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function renderPanel() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<ServiceBookingCancellationRequestsPanel enterpriseId="enterprise-1" onOpenBooking={vi.fn()} />));
}

beforeEach(() => {
  queryOptions.length = 0;
  refetch.mockReset();
  queryState.data = undefined;
  queryState.error = null;
  queryState.isError = false;
  queryState.isFetching = false;
  queryState.isPending = true;
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

describe("ServiceBookingCancellationRequestsPanel", () => {
  it("renders loading, empty and error states", () => {
    renderPanel();
    expect(container?.querySelector('[role="status"]')?.textContent).toContain("Loading");

    queryState.isPending = false;
    queryState.data = { items: [], total: 0, page: 1, page_size: 10 };
    act(() => root?.render(<ServiceBookingCancellationRequestsPanel enterpriseId="enterprise-1" onOpenBooking={vi.fn()} />));
    expect(container?.textContent).toContain("No cancellation requests");

    queryState.data = undefined;
    queryState.isError = true;
    queryState.error = new Error("backend failure");
    act(() => root?.render(<ServiceBookingCancellationRequestsPanel enterpriseId="enterprise-1" onOpenBooking={vi.fn()} />));
    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");
    expect(refetch).not.toHaveBeenCalled();
  });

  it("renders pending actions, processed rows and paginates the server response", () => {
    queryState.isPending = false;
    queryState.data = { items: [request("one"), request("two", "approved")], total: 11, page: 1, page_size: 10 };
    renderPanel();

    expect(container?.querySelector("[data-testid='decision-one']")?.textContent).toContain("Approve Reject");
    expect(container?.querySelector("[data-testid='decision-two']")?.textContent).toBe("Processed");
    expect(container?.textContent).toContain("Page 1");
    const next = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Next") as HTMLButtonElement;
    act(() => next.click());
    expect(queryOptions.at(-1)?.queryKey).toContain(2);
  });
});
