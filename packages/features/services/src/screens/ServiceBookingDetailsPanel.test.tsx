/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ServiceBookingDetail } from "../service-booking.models";
import { ServiceBookingDetailsPanel } from "./ServiceBookingDetailsPanel";

const queryOptions: Array<{ queryKey: readonly unknown[]; enabled?: boolean }> = [];
let detail = {} as ServiceBookingDetail;

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn((options: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    queryOptions.push(options);
    if (options.queryKey[0] === "enterprise-service-booking-history") {
      return { data: [], error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() };
    }
    return { data: detail, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() };
  }),
}));

vi.mock("../service-booking.service", () => ({
  getServiceBookingDetail: vi.fn(),
  getServiceBookingHistory: vi.fn(),
  ServiceBookingApiError: class ServiceBookingApiError extends Error {},
}));

const reschedulingProps: Array<{ enabled?: boolean }> = [];
vi.mock("./ServiceBookingReschedulingPanel", () => ({
  ServiceBookingReschedulingPanel: (props: { enabled?: boolean }) => {
    reschedulingProps.push(props);
    return <section aria-label="rescheduling">Rescheduling</section>;
  },
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const makeDetail = (status: ServiceBookingDetail["status"]): ServiceBookingDetail => ({
  id: "booking-1",
  status,
  payment_status: status === "cancelled" ? "refunded" : "paid",
  service_id: "service-1",
  service_name: "Consultation",
  provider_id: "provider-1",
  provider_name: "Provider",
  enterprise_id: "enterprise-1",
  enterprise_name: "Enterprise",
  delivery_mode: "virtual",
  starts_at: "2026-12-04T09:00:00+05:30",
  ends_at: "2026-12-04T10:00:00+05:30",
  timezone: "Asia/Kolkata",
  participants: 1,
  amount: 100,
  currency: "INR",
  can_cancel: status === "confirmed",
  cancel_mode: status === "confirmed" ? "instant" : null,
  can_reschedule: status === "confirmed",
  can_join: false,
  can_check_in: false,
  customer: { user_id: "customer-1", name: "Customer", email: "customer@example.com", phone: null },
  created_at: "2026-12-01T08:00:00Z",
  duration_minutes: 60,
  venue: null,
  meeting: null,
  cancel_blocked_reason: null,
  join_blocked_reason: null,
  cancellation_policy_summary: "Configured policy",
  cancellation_policy: null,
  hold_expires_at: null,
  cancellation: status === "cancelled" ? { reason: "Customer request" } : {},
  payment_id: "payment-1",
  qr_payload: null,
  notes: null,
  allowed_statuses: status === "confirmed" ? ["in_progress", "cancelled"] : [],
  created_by_role: "customer",
  reference: "SB-BOOKING1",
  stage: status,
  source: "customer",
  refund_status: status === "cancelled" ? "refunded" : null,
  history: [{ action: "status_changed", from_status: null, to_status: status, actor_role: "customer", actor_name: "Customer", reason: status === "cancelled" ? "Customer request" : null, at: "2026-12-01T08:00:00Z" }],
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function renderPanel(enabled = true) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<ServiceBookingDetailsPanel bookingId="booking-1" enabled={enabled} onClearSelection={vi.fn()} />));
}

beforeEach(() => {
  queryOptions.length = 0;
  reschedulingProps.length = 0;
  detail = makeDetail("confirmed");
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

describe("ServiceBookingDetailsPanel", () => {
  it("renders confirmed details, payment/refund separation, history and rescheduling", () => {
    renderPanel();
    expect(container?.textContent).toContain("Confirmed");
    expect(container?.textContent).toContain("Payment status");
    expect(container?.textContent).toContain("Payment ID");
    expect(container?.textContent).toContain("Booking History");
    expect(container?.querySelector('[aria-label="rescheduling"]')).not.toBeNull();
    expect(reschedulingProps.at(-1)?.enabled).toBe(true);
  });

  it("renders cancelled and expired states with nullable fields safely", () => {
    detail = makeDetail("cancelled");
    detail.customer = { user_id: null, name: null, email: null, phone: null };
    detail.currency = null;
    detail.payment_id = null;
    detail.refund_status = "refunded";
    renderPanel();
    expect(container?.textContent).toContain("Cancelled");
    expect(container?.textContent).toContain("Refunded");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    detail = makeDetail("expired");
    renderPanel();
    expect(container?.textContent).toContain("Expired");
  });

  it("passes inactive-tab state to rescheduling and disables its queries", () => {
    renderPanel(false);
    expect(reschedulingProps.at(-1)?.enabled).toBe(false);
    expect(queryOptions.find((options) => options.queryKey[0] === "enterprise-service-booking-detail")?.enabled).toBe(false);
    expect(queryOptions.find((options) => options.queryKey[0] === "enterprise-service-booking-history")?.enabled).toBe(false);
  });
});
