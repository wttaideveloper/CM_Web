/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import PlatformServiceBookingOverview from "./PlatformServiceBookingOverview";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("@ihp/auth", () => ({ authenticatedFetch: vi.fn() }));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  vi.mocked(useQuery).mockImplementation((options) => {
    const queryKey = Array.isArray(options.queryKey) ? options.queryKey : [];
    if (queryKey[1] === "service-booking-summary") {
      return {
        data: { total: 6, by_stage: { confirmed: 1, expired: 4, completed: 1 }, refunds: {}, exceptions: { refund_pending: 0, legacy_pending_approval: 0 } },
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
      } as never;
    }
    return {
      data: { items: [], total: 0, page: 1, page_size: 20 },
      isPending: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    } as never;
  });
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

async function renderOverview() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root?.render(<PlatformServiceBookingOverview />));
}

describe("Platform Service Booking summary presentation", () => {
  it("renders backend total, dynamic stages and explicit exception values", async () => {
    await renderOverview();
    expect(container?.textContent).toContain("Total bookings");
    expect(container?.textContent).toContain("6");
    expect(container?.textContent).toContain("Confirmed");
    expect(container?.textContent).toContain("Expired");
    expect(container?.textContent).toContain("Exception · Refund Pending");
    expect(container?.textContent).toContain("Exception · Legacy Pending Approval");
    expect(container?.textContent).toContain("Platform-wide summary");
  });

  it("keeps summary errors independent from the booking list", async () => {
    vi.mocked(useQuery).mockImplementation((options) => {
      const queryKey = Array.isArray(options.queryKey) ? options.queryKey : [];
      return {
        data: queryKey[1] === "service-booking-summary" ? undefined : { items: [], total: 0, page: 1, page_size: 20 },
        isPending: false,
        isError: queryKey[1] === "service-booking-summary",
        isFetching: false,
        refetch: vi.fn(),
      } as never;
    });
    await renderOverview();
    expect(container?.textContent).toContain("Booking summary is unavailable");
    expect(container?.textContent).toContain("No bookings found");
  });

  it("opens read-only details and history without rendering meeting credentials", async () => {
    const booking = {
      id: "123e4567-e89b-12d3-a456-426614174000",
      reference: "SB-1A2B3C4D5E",
      status: "confirmed",
      stage: "confirmed",
      source: "customer",
      payment_status: "paid",
      refund_status: null,
      service_id: "123e4567-e89b-12d3-a456-426614174001",
      service_name: "Wellness consultation",
      provider_id: null,
      provider_name: "Provider One",
      enterprise_id: "123e4567-e89b-12d3-a456-426614174002",
      enterprise_name: "Example Enterprise",
      delivery_mode: "virtual",
      starts_at: "2026-11-27T10:00:00+05:30",
      ends_at: "2026-11-27T11:00:00+05:30",
      timezone: "Asia/Kolkata",
      participants: 1,
      amount: 800,
      currency: "INR",
      can_cancel: false,
      cancel_mode: null,
      can_reschedule: false,
      can_join: false,
      can_check_in: false,
      customer: { user_id: null, name: "Customer One", email: null, phone: null },
      created_at: null,
    };
    const detail = { ...booking, duration_minutes: 60, venue: null, meeting: { provider: "Teams", url: "https://meeting.example", passcode: "secret" }, payment_id: null, refund_amount: null, cancellation: null, cancellation_policy: null, cancellation_policy_summary: null, hold_expires_at: null, notes: null, allowed_statuses: null, created_by_role: null, history: [{ action: "confirmed", from_status: "pending", to_status: "confirmed", actor_role: "admin", actor_name: "Admin", reason: null, at: "2026-11-24T15:17:00+05:30" }] };
    vi.mocked(useQuery).mockImplementation((options) => {
      const queryKey = Array.isArray(options.queryKey) ? options.queryKey : [];
      if (queryKey[1] === "service-booking-summary") return { data: { total: 1, by_stage: { confirmed: 1 }, refunds: {}, exceptions: {} }, isPending: false, isError: false, isFetching: false, refetch: vi.fn() } as never;
      if (queryKey[1] === "service-booking-detail") return { data: detail, isPending: false, isError: false, isFetching: false, refetch: vi.fn() } as never;
      if (queryKey[1] === "service-booking-history") return { data: undefined, isPending: false, isError: false, isFetching: false, refetch: vi.fn() } as never;
      return { data: { items: [booking], total: 1, page: 1, page_size: 20 }, isPending: false, isError: false, isFetching: false, refetch: vi.fn() } as never;
    });
    await renderOverview();
    await act(async () => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "View details") as HTMLButtonElement).click();
    });
    expect(container?.textContent).toContain("Booking details");
    expect(container?.textContent).toContain("Booking history");
    expect(container?.textContent).toContain("Admin");
    expect(container?.textContent).not.toContain("meeting.example");
    expect(container?.textContent).not.toContain("secret");
    expect(container?.textContent).not.toContain("Approve");
    expect(Array.from(container?.querySelectorAll("button") ?? []).map((button) => button.textContent).join(" ")).not.toMatch(/Approve|Decline|Cancel|Reschedule|Complete|No-show|Record Payment|Issue Refund/);
  });
});
