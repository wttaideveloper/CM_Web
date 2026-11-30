/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ServiceBookingOperationsPanel from "./ServiceBookingOperationsPanel";

const mutationState = vi.hoisted(() => ({ options: null as Record<string, unknown> | null, reset: vi.fn(), mutate: vi.fn() }));
const invalidateQueries = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const getServicesPage = vi.hoisted(() => vi.fn());
const createEnterpriseServiceBooking = vi.hoisted(() => vi.fn());
const onBookingCreated = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries }),
  useQuery: vi.fn((options: { queryKey: readonly unknown[] }) => {
    if (options.queryKey[0] === "enterprise-bookable-services") {
      return { data: { items: [{ id: "service-1", enterprise_id: "enterprise-1", service_name: "Consultation", service_price: 0, price: 0 }], total: 1 }, isPending: false, isError: false, error: null, refetch: vi.fn() };
    }
    if (options.queryKey[0] === "service-booking-settings") {
      return { data: { booking_enabled: true, time_zone: "Asia/Kolkata", provider_user_id: "provider-1", provider_name: "Provider", delivery_modes: ["virtual"], max_participants: 1, venue_instructions: null, meeting_provider: null, meeting_url: null, meeting_instructions: null, meeting_passcode: null, cancellation_policy: null }, isPending: false, isError: false, error: null, refetch: vi.fn() };
    }
    const date = String(options.queryKey[2] ?? "2026-11-29");
    return { data: { time_zone: "Asia/Kolkata", bookable: true, reason: null, capacity: 1, days: [{ date, slots: [{ starts_at: "2026-11-29T10:00:00+05:30", ends_at: "2026-11-29T11:00:00+05:30", starts_at_display: null, available: true, available_seats: 1, capacity: 1, reason: null }] }] }, isPending: false, isError: false, error: null, refetch: vi.fn() };
  }),
  useMutation: vi.fn((options: Record<string, unknown>) => {
    mutationState.options = options;
    return { mutate: mutationState.mutate, reset: mutationState.reset, isPending: false, isError: false, error: null };
  }),
}));

vi.mock("../services/service.service", () => ({ getServicesPage }));
vi.mock("../service-booking-operations.service", () => ({
  createEnterpriseServiceBooking,
  getServiceBookingSettings: vi.fn(),
  getServiceBookingSlots: vi.fn(),
  serviceBookingCreationErrorMessage: vi.fn(() => "Booking failed."),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mutationState.options = null;
  mutationState.reset.mockReset();
  mutationState.mutate.mockReset();
  invalidateQueries.mockReset();
  getServicesPage.mockReset();
  createEnterpriseServiceBooking.mockReset();
  onBookingCreated.mockReset();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

function renderPanel() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<ServiceBookingOperationsPanel enterpriseId="enterprise-1" onBookingCreated={onBookingCreated} />);
  });
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("ServiceBookingOperationsPanel", () => {
  it("resets the manual booking form only after successful creation and preserves the backend ID", async () => {
    renderPanel();

    const service = container?.querySelector("select") as HTMLSelectElement;
    act(() => {
      service.value = "service-1";
      service.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const slot = container?.querySelector('button[aria-pressed="false"]') as HTMLButtonElement;
    act(() => slot.click());
    setInputValue(container?.querySelector('input[required]') as HTMLInputElement, "Test customer");
    setInputValue(container?.querySelector('textarea') as HTMLTextAreaElement, "Test booking notes");

    expect((container?.querySelector("select") as HTMLSelectElement).value).toBe("service-1");
    expect((container?.querySelector('input[required]') as HTMLInputElement).value).toBe("Test customer");
    expect((container?.querySelector('button[aria-pressed="true"]') as HTMLButtonElement)).not.toBeNull();

    await act(async () => {
      await (mutationState.options?.onSuccess as ((booking: { id: string; status: string }) => void))({ id: "booking-created-1", status: "confirmed" });
    });

    expect((container?.querySelector("select") as HTMLSelectElement).value).toBe("");
    expect((container?.querySelector('input[required]') as HTMLInputElement).value).toBe("");
    expect((container?.querySelector('textarea') as HTMLTextAreaElement).value).toBe("");
    expect(container?.querySelector('button[aria-pressed="true"]')).toBeNull();
    expect(container?.textContent).toContain("Booking booking-created-1 was created with status confirmed.");
    expect(container?.textContent).not.toContain("Select an available slot");
    expect(onBookingCreated).toHaveBeenCalledWith("booking-created-1");
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["enterprise-service-bookings", "enterprise-1"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["service-booking-slots", "service-1"] });
  });

  it("does not clear unfinished data when no successful mutation has occurred", () => {
    renderPanel();

    const service = container?.querySelector("select") as HTMLSelectElement;
    act(() => {
      service.value = "service-1";
      service.dispatchEvent(new Event("change", { bubbles: true }));
    });
    setInputValue(container?.querySelector('input[required]') as HTMLInputElement, "Keep this data");
    setInputValue(container?.querySelector('textarea') as HTMLTextAreaElement, "Keep these notes");

    expect((container?.querySelector('input[required]') as HTMLInputElement).value).toBe("Keep this data");
    expect((container?.querySelector('textarea') as HTMLTextAreaElement).value).toBe("Keep these notes");
    expect(mutationState.options?.onSuccess).toBeTypeOf("function");
    expect(onBookingCreated).not.toHaveBeenCalled();
  });
});
