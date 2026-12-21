/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ServiceBookingCancellationRequest } from "../service-booking.models";
import { approveServiceBookingCancellation, rejectServiceBookingCancellation } from "../service-booking.service";
import { ServiceBookingCancellationDecisionControls } from "./ServiceBookingCancellationDecisionControls";

const mutate = vi.fn();
const invalidateQueries = vi.fn(() => Promise.resolve());
const mutationOptions: Array<{ mutationFn: () => Promise<unknown> }> = [];
let mutationState = { isPending: false, isError: false, error: null as unknown };

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn(() => ({ data: null, isPending: false, isError: false, error: null })),
  useMutation: vi.fn((options: { mutationFn: () => Promise<unknown> }) => {
    mutationOptions.push(options);
    return { ...mutationState, mutate };
  }),
  useQueryClient: vi.fn(() => ({ invalidateQueries })),
}));

vi.mock("../service-booking.service", async () => {
  const actual = await vi.importActual<typeof import("../service-booking.service")>("../service-booking.service");
  return {
    ...actual,
    approveServiceBookingCancellation: vi.fn(async () => ({ status: "cancelled" })),
    rejectServiceBookingCancellation: vi.fn(async () => ({ status: "confirmed" })),
    getServiceBookingDetail: vi.fn(async () => null),
  };
});

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const request = (payment_status: "not_required" | "paid" = "not_required"): ServiceBookingCancellationRequest => ({
  id: "request-1",
  booking_id: "booking-1",
  reference: "BK-0001",
  customer: { user_id: "customer-1", name: "Customer", email: null, phone: null },
  service_id: "service-1",
  service_name: "Consultation",
  provider_id: "provider-1",
  provider_name: "Provider",
  starts_at: "2026-12-04T09:00:00+05:30",
  ends_at: "2026-12-04T10:00:00+05:30",
  timezone: "Asia/Kolkata",
  reason: "Customer request",
  requested_at: "2026-12-01T08:00:00Z",
  request_status: "pending",
  booking_status: "cancellation_requested",
  payment_status,
  refund_status: payment_status === "paid" ? "none" : null,
  can_cancel: false,
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function renderControls(item = request()) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<ServiceBookingCancellationDecisionControls request={item} onOpenBooking={vi.fn()} />));
}

beforeEach(() => {
  mutationOptions.length = 0;
  mutationState = { isPending: false, isError: false, error: null };
  mutate.mockReset();
  invalidateQueries.mockReset();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

describe("ServiceBookingCancellationDecisionControls", () => {
  it("requires a non-empty rejection reason and sends the trimmed reason", async () => {
    renderControls();
    const reject = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Reject") as HTMLButtonElement;
    act(() => reject.click());
    const confirm = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Confirm status") as HTMLButtonElement;
    act(() => confirm.click());
    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("reason");
    expect(mutate).not.toHaveBeenCalled();

    const textarea = container?.querySelector("textarea") as HTMLTextAreaElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    act(() => {
      setValue?.call(textarea, "  Customer changed plans  ");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.dispatchEvent(new Event("change", { bubbles: true }));
    });
    act(() => confirm.click());
    expect(mutate).toHaveBeenCalledTimes(1);
    await expect(mutationOptions.at(-1)?.mutationFn()).resolves.toEqual({ status: "confirmed" });
    expect(rejectServiceBookingCancellation).toHaveBeenCalledWith("booking-1", { reason: "Customer changed plans" });
  });

  it("keeps paid cancellation approval disabled while allowing a rejection decision", () => {
    renderControls(request("paid"));
    const buttons = Array.from(container?.querySelectorAll("button") ?? []) as HTMLButtonElement[];
    const approve = buttons.find((button) => button.textContent === "Approve");
    const reject = buttons.find((button) => button.textContent === "Reject");
    expect(approve?.disabled).toBe(true);
    expect(reject?.disabled).toBe(false);
    expect(container?.textContent).toContain("paid");
  });

  it("keeps both decisions available for a free existing request when can_cancel is false", () => {
    renderControls(request());
    const buttons = Array.from(container?.querySelectorAll("button") ?? []) as HTMLButtonElement[];
    const approve = buttons.find((button) => button.textContent === "Approve");
    const reject = buttons.find((button) => button.textContent === "Reject");
    expect(approve?.disabled).toBe(false);
    expect(reject?.disabled).toBe(false);
  });

  it("uses the existing approval payload and refreshes related queries after success", async () => {
    renderControls();
    const approve = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Approve") as HTMLButtonElement;
    act(() => approve.click());
    const confirm = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Confirm status") as HTMLButtonElement;
    act(() => confirm.click());
    await mutationOptions.at(-1)?.mutationFn();
    expect(approveServiceBookingCancellation).toHaveBeenCalledWith("booking-1", {});
    expect(mutate).toHaveBeenCalledTimes(1);
  });
});
