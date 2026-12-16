/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMutation, useQuery } from "@tanstack/react-query";

import { ServiceBookingActionControls } from "./ServiceBookingActionControls";

const queryState = vi.hoisted(() => ({ data: null as Record<string, unknown> | null }));
const mutationState = vi.hoisted(() => ({ options: null as Record<string, unknown> | null }));
const updateServiceBookingStatus = vi.hoisted(() => vi.fn());
const invalidateQueries = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: () => ({ invalidateQueries }),
}));
vi.mock("../service-booking.service", () => ({
  getServiceBookingDetail: vi.fn(),
  updateServiceBookingStatus,
  ServiceBookingApiError: class ServiceBookingApiError extends Error {
    status = 409;
    code = "INVALID_TRANSITION";
  },
  serviceBookingStatusErrorMessage: vi.fn(() => "The booking status could not be updated."),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const baseBooking = {
  id: "booking-1",
  status: "pending",
  payment_status: "not_required",
  service_id: "service-1",
  service_name: "Consultation",
  provider_id: null,
  provider_name: null,
  enterprise_id: "enterprise-1",
  enterprise_name: "Enterprise",
  delivery_mode: "in_person",
  starts_at: "2026-11-24T10:00:00Z",
  ends_at: "2026-11-24T10:30:00Z",
  timezone: "UTC",
  participants: 1,
  amount: 0,
  currency: "USD",
  can_cancel: true,
  cancel_mode: "request",
  can_reschedule: false,
  can_join: false,
  can_check_in: false,
  customer: { user_id: "customer-1", name: "Customer One", email: null, phone: null },
  created_at: "2026-11-23T08:00:00Z",
  duration_minutes: 30,
  venue: null,
  meeting: null,
  cancel_blocked_reason: null,
  join_blocked_reason: null,
  cancellation_policy_summary: "No custom rules.",
  cancellation_policy: null,
  hold_expires_at: null,
  cancellation: {},
  payment_id: null,
  qr_payload: null,
  notes: null,
  history: [],
  allowed_statuses: ["confirmed", "cancelled"],
  created_by_role: "customer",
  stage: "legacy_pending_approval",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  queryState.data = { ...baseBooking };
  mutationState.options = null;
  updateServiceBookingStatus.mockReset();
  invalidateQueries.mockReset();
  updateServiceBookingStatus.mockResolvedValue({ ...baseBooking, status: "confirmed" });
  vi.mocked(useQuery).mockImplementation(() => ({ data: queryState.data, isPending: false, isError: false, error: null }) as never);
  vi.mocked(useMutation).mockImplementation((options) => {
    mutationState.options = options as unknown as Record<string, unknown>;
    return {
      mutate: (variables?: unknown) => {
        const mutationFn = mutationState.options?.mutationFn as ((value?: unknown) => Promise<unknown>) | undefined;
        void mutationFn?.(variables).then((booking) => (mutationState.options?.onSuccess as ((value: unknown) => void) | undefined)?.(booking));
      },
      isPending: false,
      isError: false,
      error: null,
    } as never;
  });
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

async function renderControls() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<ServiceBookingActionControls bookingId="booking-1" />);
  });
}

async function renderDirectCancellationControls() {
  queryState.data = {
    ...baseBooking,
    status: "confirmed",
    stage: "confirmed",
    allowed_statuses: ["cancelled", "completed"],
  };
  await renderControls();
}

async function renderAttendanceControls() {
  queryState.data = {
    ...baseBooking,
    status: "confirmed",
    stage: "confirmed",
    allowed_statuses: ["in_progress", "completed", "no_show", "cancelled", "future_status"],
  };
  await renderControls();
}

function changeStatus(status: string) {
  const select = container?.querySelector("select");
  if (!(select instanceof HTMLSelectElement)) throw new Error("Status select was not rendered.");
  act(() => {
    select.value = status;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function clickButton(label: string) {
  const button = Array.from(container?.querySelectorAll("button") ?? []).find((candidate) => candidate.textContent === label);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`Button ${label} was not rendered.`);
  act(() => button.click());
  return button;
}

function setCancellationReason(value: string) {
  const textarea = container?.querySelector("textarea");
  if (!(textarea instanceof HTMLTextAreaElement)) throw new Error("Cancellation reason was not rendered.");
  act(() => {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    valueSetter?.call(textarea, value);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Service Booking lifecycle controls", () => {
  it("shows the neutral appointment-actions message when no transition is permitted", async () => {
    queryState.data = {
      ...baseBooking,
      status: "confirmed",
      stage: "confirmed",
      allowed_statuses: [],
    };
    await renderControls();

    expect(container?.textContent).toContain("No appointment actions are available right now. Available actions depend on the booking status and scheduled time.");
    expect(container?.querySelector("select")).toBeNull();
    expect(container?.textContent).not.toContain("Update status");
  });

  it("keeps legacy approval records visible without exposing approval actions", async () => {
    await renderControls();

    expect(container?.textContent).toContain("Legacy Pending Approval");
    expect(container?.textContent).toContain("original status and history");
    expect(container?.textContent).not.toContain("Approve Booking");
    expect(container?.textContent).not.toContain("Decline Booking");
    expect(updateServiceBookingStatus).not.toHaveBeenCalled();
  });

  it("shows backend-managed pending payment without approval actions", async () => {
    await renderControls();

    expect(container?.textContent).toContain("Legacy Pending Approval");
    expect(updateServiceBookingStatus).not.toHaveBeenCalled();

    queryState.data = { ...baseBooking, stage: null, payment_status: "unpaid", hold_expires_at: "2026-11-24T09:15:00Z" };
    await act(async () => root?.render(<ServiceBookingActionControls bookingId="booking-1" />));
    expect(container?.textContent).toContain("Awaiting Payment");
    expect(container?.textContent).not.toContain("Approve Booking");
    expect(container?.textContent).not.toContain("Decline Booking");
  });

  it("rejects an empty direct cancellation reason without mutating", async () => {
    await renderDirectCancellationControls();
    changeStatus("cancelled");
    clickButton("Update status");

    expect(container?.textContent).toContain("A cancellation reason is required.");
    const confirmButton = clickButton("Confirm status");
    expect(confirmButton.disabled).toBe(true);
    expect(updateServiceBookingStatus).not.toHaveBeenCalled();
  });

  it("rejects a whitespace-only direct cancellation reason", async () => {
    await renderDirectCancellationControls();
    changeStatus("cancelled");
    clickButton("Update status");
    setCancellationReason("   \t  ");

    expect(container?.textContent).toContain("A cancellation reason is required.");
    const confirmButton = clickButton("Confirm status");
    expect(confirmButton.disabled).toBe(true);
    expect(updateServiceBookingStatus).not.toHaveBeenCalled();
  });

  it("submits a valid direct cancellation reason using the existing status payload", async () => {
    await renderDirectCancellationControls();
    changeStatus("cancelled");
    clickButton("Update status");
    setCancellationReason("Customer requested cancellation");

    const confirmButton = clickButton("Confirm status");
    expect(confirmButton.disabled).toBe(false);
    await act(async () => {
      confirmButton.click();
      await Promise.resolve();
    });

    expect(updateServiceBookingStatus).toHaveBeenCalledWith("booking-1", {
      status: "cancelled",
      reason: "Customer requested cancellation",
    });
  });

  it("does not expose direct cancellation when the backend says it is unavailable", async () => {
    queryState.data = {
      ...baseBooking,
      status: "confirmed",
      stage: "confirmed",
      can_cancel: false,
      cancel_blocked_reason: "Provider cancellation is not authorized.",
      allowed_statuses: ["cancelled", "completed"],
    };
    await renderControls();

    expect(container?.querySelector('option[value="cancelled"]')).toBeNull();
    expect(container?.textContent).toContain("Mark Completed");
    expect(container?.textContent).toContain("Cancellation unavailable: Provider cancellation is not authorized.");
  });

  it("does not expose review cancellation for a completed cancellation", async () => {
    queryState.data = {
      ...baseBooking,
      status: "cancelled",
      stage: "cancelled",
      can_cancel: false,
      cancel_blocked_reason: "This booking is cancelled",
      allowed_statuses: [],
      cancellation: { reason: "Reason is given", cancelled_at: "2026-12-01T08:28:25Z" },
    };
    await renderControls();

    expect(container?.textContent).toContain("This booking is cancelled. No appointment actions are available.");
    expect(container?.textContent).not.toContain("Review cancellation");
  });

  it("shows review cancellation only for an authoritative pending request", async () => {
    queryState.data = {
      ...baseBooking,
      status: "cancellation_requested",
      stage: "cancellation_requested",
      allowed_statuses: [],
      cancellation: { request_status: "pending" },
    };
    await renderControls();

    expect(container?.textContent).not.toContain("Review cancellation");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    const reviewHandler = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(<ServiceBookingActionControls bookingId="booking-1" onReviewCancellation={reviewHandler} />);
    });
    expect(container?.textContent).toContain("Review cancellation");
  });

  it("leaves unrelated status transitions without a cancellation reason requirement", async () => {
    queryState.data = {
      ...baseBooking,
      status: "confirmed",
      stage: "confirmed",
      allowed_statuses: ["expired"],
    };
    await renderControls();
    changeStatus("expired");
    clickButton("Update status");

    expect(container?.querySelector("textarea")).toBeNull();
    const confirmButton = clickButton("Confirm status");
    expect(confirmButton.disabled).toBe(false);
    await act(async () => {
      confirmButton.click();
      await Promise.resolve();
    });

    expect(updateServiceBookingStatus).toHaveBeenCalledWith("booking-1", { status: "expired" });
  });

  it("shows only permitted attendance actions and excludes unknown statuses", async () => {
    await renderAttendanceControls();

    expect(container?.textContent).toContain("Start Session");
    expect(container?.textContent).toContain("Mark Completed");
    expect(container?.textContent).toContain("Mark No-show");
    expect(container?.textContent).not.toContain("Future Status");
  });

  it("starts a session using the exact permitted status without confirmation", async () => {
    await renderAttendanceControls();
    clickButton("Start Session");
    await act(async () => await Promise.resolve());

    expect(container?.textContent).not.toContain("Confirm status");
    expect(updateServiceBookingStatus).toHaveBeenCalledWith("booking-1", { status: "in_progress" });
  });

  it("confirms terminal attendance actions before submitting and refreshes history", async () => {
    await renderAttendanceControls();
    clickButton("Mark Completed");

    expect(updateServiceBookingStatus).not.toHaveBeenCalled();
    expect(container?.textContent).toContain("Confirm status");

    clickButton("Confirm status");
    await act(async () => await Promise.resolve());

    expect(updateServiceBookingStatus).toHaveBeenCalledWith("booking-1", { status: "completed" });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["enterprise-service-booking-detail", "booking-1"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["enterprise-service-booking-history", "booking-1"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["enterprise-service-bookings"] });
  });

  it("submits no-show only when the backend allowlist includes it", async () => {
    await renderAttendanceControls();
    clickButton("Mark No-show");
    expect(container?.textContent).toContain("Confirm status");
    clickButton("Confirm status");
    await act(async () => await Promise.resolve());

    expect(updateServiceBookingStatus).toHaveBeenCalledWith("booking-1", { status: "no_show" });
  });
});
