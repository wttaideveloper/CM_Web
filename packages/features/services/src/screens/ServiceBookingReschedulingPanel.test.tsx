/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ServiceBookingDetail } from "../service-booking.models";

const mutate = vi.fn();
const invalidateQueries = vi.fn(() => Promise.resolve());
const mutationOptions: Array<{ mutationFn: () => unknown }> = [];
const queryOptions: Array<{ queryKey: readonly unknown[]; enabled?: boolean }> = [];
let rescheduleData: unknown[] = [];
let slotData = [
  { starts_at: "2026-12-04T09:00:00+05:30", ends_at: "2026-12-04T10:00:00+05:30", starts_at_display: null, available: false, available_seats: 0, capacity: 1, reason: "full" },
  { starts_at: "2026-12-04T10:30:00+05:30", ends_at: "2026-12-04T11:30:00+05:30", starts_at_display: null, available: true, available_seats: 1, capacity: 1, reason: null },
  { starts_at: "2026-12-04T11:30:00+05:30", ends_at: "2026-12-04T12:30:00+05:30", starts_at_display: null, available: true, available_seats: 2, capacity: 2, reason: null },
  { starts_at: "2026-12-04T12:30:00+05:30", ends_at: "2026-12-04T13:30:00+05:30", starts_at_display: null, available: false, available_seats: 0, capacity: 2, reason: "blocked" },
];

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn((options: { queryKey: readonly unknown[] }) => {
    queryOptions.push(options);
    if (options.queryKey[0] === "enterprise-service-booking-reschedules") {
      return { data: rescheduleData, isPending: false, isError: false, error: null, refetch: vi.fn() };
    }
    return {
      data: { time_zone: "Asia/Kolkata", days: [{ date: "2026-12-04", slots: slotData }] },
      isPending: false, isError: false, error: null,
    };
  }),
  useMutation: vi.fn((options: { mutationFn: () => unknown }) => {
    mutationOptions.push(options);
    return { mutate, isPending: false, isError: false, error: null, isSuccess: false };
  }),
  useQueryClient: vi.fn(() => ({ invalidateQueries })),
}));

vi.mock("../service-booking.service", async () => {
  const actual = await vi.importActual<typeof import("../service-booking.service")>("../service-booking.service");
  return {
    ...actual,
    getServiceBookingReschedules: vi.fn(async () => []),
    createServiceBookingRescheduleProposal: vi.fn(async () => undefined),
    acceptServiceBookingReschedule: vi.fn(async () => undefined),
    declineServiceBookingReschedule: vi.fn(async () => undefined),
    withdrawServiceBookingReschedule: vi.fn(async () => undefined),
  };
});

import { createServiceBookingRescheduleProposal } from "../service-booking.service";
import { formatServiceBookingRescheduleTimestamp, ServiceBookingReschedulingPanel } from "./ServiceBookingReschedulingPanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const booking = {
  id: "booking-1", status: "confirmed", payment_status: "not_required", service_id: "service-1", service_name: "Consultation",
  provider_id: "provider-1", provider_name: "Provider", enterprise_id: "enterprise-1", enterprise_name: "Enterprise", delivery_mode: "virtual",
  starts_at: "2026-12-04T09:00:00+05:30", ends_at: "2026-12-04T10:00:00+05:30", timezone: "Asia/Kolkata", participants: 1,
  amount: 0, currency: "INR", can_cancel: true, cancel_mode: "instant", can_reschedule: true, can_join: false, can_check_in: false,
  customer: { user_id: "customer-1", name: "Customer", email: null, phone: null }, created_at: "2026-12-01T08:00:00Z",
  duration_minutes: 60, venue: null, meeting: null, cancel_blocked_reason: null, join_blocked_reason: null,
  cancellation_policy_summary: "No custom rules.", cancellation_policy: null, hold_expires_at: null, cancellation: {}, payment_id: null,
  qr_payload: null, notes: null, allowed_statuses: [], created_by_role: "customer",
} as ServiceBookingDetail;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  mutate.mockReset();
  invalidateQueries.mockReset();
  mutationOptions.length = 0;
  queryOptions.length = 0;
  rescheduleData = [];
  slotData = [
    { starts_at: "2026-12-04T09:00:00+05:30", ends_at: "2026-12-04T10:00:00+05:30", starts_at_display: null, available: false, available_seats: 0, capacity: 1, reason: "full" },
    { starts_at: "2026-12-04T10:30:00+05:30", ends_at: "2026-12-04T11:30:00+05:30", starts_at_display: null, available: true, available_seats: 1, capacity: 1, reason: null },
    { starts_at: "2026-12-04T11:30:00+05:30", ends_at: "2026-12-04T12:30:00+05:30", starts_at_display: null, available: true, available_seats: 2, capacity: 2, reason: null },
    { starts_at: "2026-12-04T12:30:00+05:30", ends_at: "2026-12-04T13:30:00+05:30", starts_at_display: null, available: false, available_seats: 0, capacity: 2, reason: "blocked" },
  ];
  vi.mocked(createServiceBookingRescheduleProposal).mockReset();
});

function renderPanel(overrides: Partial<ServiceBookingDetail> = {}, enabled = true) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<ServiceBookingReschedulingPanel booking={{ ...booking, ...overrides }} enabled={enabled} />);
  });
}

describe("ServiceBookingReschedulingPanel", () => {
  it("formats history timestamps in the booking timezone and handles invalid values safely", () => {
    const formatted = formatServiceBookingRescheduleTimestamp("2026-12-04T10:11:00Z", "Asia/Kolkata", "Not available");
    expect(formatted).toContain("04 Dec 2026");
    expect(formatted).toContain("3:41 PM");
    expect(formatted).toContain("IST");
    expect(formatted).not.toContain("2026-12-04T10:11:00Z");
    expect(formatServiceBookingRescheduleTimestamp(null, "Asia/Kolkata", "Not available")).toBeNull();
    expect(formatServiceBookingRescheduleTimestamp("not-a-date", "Asia/Kolkata", "Not available")).toBe("Not available");
  });

  it("shows role-specific actions without allowing an Admin to accept its own proposal", () => {
    rescheduleData = [
      {
        id: "customer-request-1", booking_id: "booking-1", kind: "customer_request", status: "pending",
        old_starts_at: "2026-12-04T09:00:00+05:30", old_ends_at: "2026-12-04T10:00:00+05:30", new_starts_at: "2026-12-04T10:30:00+05:30", new_ends_at: "2026-12-04T11:30:00+05:30", reason: "Customer request", decision_reason: null, requested_by_role: "customer", decided_by_role: null, hold_expires_at: null, created_at: "2026-12-01T08:00:00Z", decided_at: null,
      },
      {
        id: "admin-proposal-1", booking_id: "booking-1", kind: "admin_proposal", status: "pending",
        old_starts_at: "2026-12-04T09:00:00+05:30", old_ends_at: "2026-12-04T10:00:00+05:30", new_starts_at: "2026-12-04T12:00:00+05:30", new_ends_at: "2026-12-04T13:00:00+05:30", reason: "Provider schedule adjustment", decision_reason: null, requested_by_role: "enterprise_admin", decided_by_role: null, hold_expires_at: "2026-12-04T09:30:00+05:30", created_at: "2026-12-01T08:00:00Z", decided_at: null,
      },
    ];
    renderPanel();

    expect(container?.textContent).toContain("Accept");
    expect(container?.textContent).toContain("Decline");
    expect(container?.textContent).toContain("Withdraw");
    expect(container?.textContent).toContain("The customer must accept or decline this proposal.");
    expect(Array.from(container?.querySelectorAll("button") ?? []).filter((button) => button.textContent === "Accept")).toHaveLength(1);
  });

  it("confirms customer decisions and hides actions for expired records or blocked bookings", () => {
    rescheduleData = [{
      id: "customer-request-1", booking_id: "booking-1", kind: "customer_request", status: "pending",
      old_starts_at: null, old_ends_at: null, new_starts_at: null, new_ends_at: null, reason: "Customer request", decision_reason: null,
      requested_by_role: "customer", decided_by_role: null, hold_expires_at: null, created_at: null, decided_at: null,
    }];
    renderPanel();
    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Accept") as HTMLButtonElement).click();
    });
    expect(mutate).not.toHaveBeenCalled();
    expect(container?.textContent).toContain("Accept this customer reschedule request?");
    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Confirm") as HTMLButtonElement).click();
    });
    expect(mutate).toHaveBeenCalledTimes(1);

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    rescheduleData = [{ ...rescheduleData[0] as object, status: "expired" }];
    renderPanel({ can_reschedule: false, reschedule_blocked_reason: "Reschedule window closed" });
    expect(container?.textContent).toContain("Reschedule window closed");
    expect(container?.textContent).not.toContain("Accept");
    expect(container?.textContent).not.toContain("Propose New Time");
  });

  it("requires a backend slot and reason before creating an Admin proposal", async () => {
    renderPanel({ active_reschedule: null });
    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Propose New Time") as HTMLButtonElement).click();
    });

    const slotButtons = Array.from(container?.querySelectorAll('button[aria-pressed]') ?? []) as HTMLButtonElement[];
    const fullSlot = slotButtons[0] as HTMLButtonElement;
    const slot = slotButtons[1] as HTMLButtonElement;
    const secondSlot = slotButtons[2] as HTMLButtonElement;
    const blockedSlot = slotButtons[3] as HTMLButtonElement;
    const initialSubmit = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Propose New Time") as HTMLButtonElement;
    expect(initialSubmit.disabled).toBe(true);
    act(() => initialSubmit.click());
    expect(mutate).not.toHaveBeenCalled();
    expect(fullSlot.disabled).toBe(true);
    expect(blockedSlot.disabled).toBe(true);
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.getAttribute("aria-pressed") === "true")).toBe(false);
    act(() => slot.click());
    expect(slot.getAttribute("aria-pressed")).toBe("true");
    expect(slot.className).toContain("bg-[#e8f6ee]");
    act(() => secondSlot.click());
    expect(slot.getAttribute("aria-pressed")).toBe("false");
    expect(secondSlot.getAttribute("aria-pressed")).toBe("true");
    const reason = container?.querySelector("textarea") as HTMLTextAreaElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    act(() => {
      setValue?.call(reason, "Provider schedule adjustment");
      reason.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const submit = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Propose New Time") as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    act(() => submit.click());
    expect(mutate).toHaveBeenCalledTimes(1);
    await act(async () => {
      await mutationOptions.at(-2)?.mutationFn();
    });
    expect(createServiceBookingRescheduleProposal).toHaveBeenCalledWith("booking-1", {
      new_starts_at: "2026-12-04T11:30:00+05:30",
      reason: "Provider schedule adjustment",
    });
  });

  it("invalidates the selected slot when the date changes", () => {
    renderPanel({ active_reschedule: null });
    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Propose New Time") as HTMLButtonElement).click();
    });
    act(() => {
      (Array.from(container?.querySelectorAll('button[aria-pressed]') ?? [])[1] as HTMLButtonElement).click();
    });
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.getAttribute("aria-pressed") === "true")).toBe(true);

    const date = container?.querySelector('input[type="date"]') as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      setValue?.call(date, "2026-12-05");
      date.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.getAttribute("aria-pressed") === "true")).toBe(false);
  });

  it("does not fetch reschedule history or slots while the Bookings tab is inactive", () => {
    renderPanel({}, false);

    expect(queryOptions.find((options) => options.queryKey[0] === "enterprise-service-booking-reschedules")?.enabled).toBe(false);
    expect(queryOptions.find((options) => options.queryKey[0] === "service-booking-slots")?.enabled).toBe(false);
  });
});
