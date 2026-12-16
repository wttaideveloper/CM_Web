/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const detail = {
  id: "booking-1",
  status: "confirmed",
  payment_status: "paid",
  service_id: "service-1",
  service_name: "Nutrition consult",
  provider_id: "provider-1",
  provider_name: "Provider One",
  enterprise_id: "enterprise-1",
  enterprise_name: "Enterprise",
  delivery_mode: "virtual",
  starts_at: "2026-11-17T09:00:00+05:30",
  ends_at: "2026-11-17T10:00:00+05:30",
  timezone: "Asia/Kolkata",
  duration_minutes: 60,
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
  venue: null,
  meeting: { provider: "video", joins_at: null, available: false, url: null, passcode: null, instructions: null },
  cancel_blocked_reason: null,
  join_blocked_reason: null,
  cancellation_policy_summary: "Standard policy",
  cancellation_policy: null,
  hold_expires_at: null,
  cancellation: {},
  payment_id: null,
  qr_payload: null,
  notes: null,
  allowed_statuses: ["in_progress"],
  created_by_role: null,
};

vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false, isError: false, error: null, isSuccess: false })),
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
  useQuery: vi.fn((options: { queryKey: readonly unknown[] }) => options.queryKey[0] === "enterprise-service-booking-detail"
    ? { data: detail, isPending: false, isError: false, error: null, refetch: vi.fn() }
    : { data: [{ action: "confirmed", from_status: "pending", to_status: "confirmed", actor_name: "Enterprise Admin", actor_role: "tenant_owner", reason: "Approved", at: "2026-11-16T09:00:00Z" }], isPending: false, isError: false, error: null, refetch: vi.fn() }),
}));

import ProviderBookingDetailsPanel from "./ProviderBookingDetailsPanel";
import ProviderSessionActionsPanel from "./ProviderSessionActionsPanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

function renderDetails() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <ProviderBookingDetailsPanel bookingId="booking-1" onClearSelection={() => undefined}>
        {(booking) => <ProviderSessionActionsPanel booking={booking} />}
      </ProviderBookingDetailsPanel>,
    );
  });
}

describe("ProviderBookingDetailsPanel", () => {
  it("renders compact booking sections, optional fields and a readable history timeline", () => {
    renderDetails();

    expect(container?.textContent).toContain("Nutrition consult");
    expect(container?.textContent).toContain("Customer One");
    expect(container?.textContent).toContain("Booking History");
    expect(container?.textContent).toContain("Enterprise Admin");
    expect(container?.textContent).toContain("Additional information");
    expect(container?.textContent).not.toContain("Hold expires");
    expect(container?.textContent).toContain("Session actions");
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent?.includes("Start Session") && !(button as HTMLButtonElement).disabled)).toBe(true);
  });

  it("does not show session actions for a completed booking", () => {
    detail.status = "completed";
    detail.allowed_statuses = [];
    renderDetails();
    expect(container?.textContent).not.toContain("Session actions");
    detail.status = "confirmed";
    detail.allowed_statuses = ["in_progress"];
  });
});
