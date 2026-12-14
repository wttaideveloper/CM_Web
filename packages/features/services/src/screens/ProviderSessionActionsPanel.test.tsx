/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
const invalidateQueries = vi.fn();
type MutationVariables = { status: "in_progress" | "completed" | "no_show" };
type MutationOptions = { mutationFn: (variables: MutationVariables) => unknown; onSuccess?: () => unknown };
let mutationOptions: MutationOptions | null = null;
let mutationState = { isPending: false, isError: false, error: null as unknown, isSuccess: false };

vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn((options: MutationOptions) => {
    mutationOptions = options;
    return { mutate, ...mutationState };
  }),
  useQueryClient: vi.fn(() => ({ invalidateQueries })),
}));

vi.mock("../service-booking.service", async () => {
  const actual = await vi.importActual<typeof import("../service-booking.service")>("../service-booking.service");
  return {
    ...actual,
    updateServiceBookingStatus: vi.fn(),
  };
});

import ProviderSessionActionsPanel from "./ProviderSessionActionsPanel";
import { updateServiceBookingStatus } from "../service-booking.service";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  mutate.mockReset();
  invalidateQueries.mockReset();
  mutationOptions = null;
  mutationState = { isPending: false, isError: false, error: null, isSuccess: false };
  vi.mocked(updateServiceBookingStatus).mockReset();
});

function renderPanel(allowedStatuses: string[] | null, status = "confirmed") {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<ProviderSessionActionsPanel booking={{ id: "booking-1", status, allowed_statuses: allowedStatuses }} />);
  });
}

describe("ProviderSessionActionsPanel", () => {
  it("renders only the exact attendance statuses returned by the backend", () => {
    renderPanel(["in_progress", "completed", "no_show", "cancelled", "future_status"]);

    expect(container?.textContent).toContain("Start Session");
    expect(container?.textContent).toContain("Complete Session");
    expect(container?.textContent).toContain("Mark No-show");
    expect(container?.textContent).not.toContain("Cancel");
    expect(container?.textContent).not.toContain("future_status");
  });

  it("submits Start Session with the existing optional attendance reason", async () => {
    renderPanel(["in_progress"]);

    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent?.includes("Start Session")) as HTMLButtonElement).click();
    });

    expect(mutate).toHaveBeenCalledWith({ status: "in_progress" });
    expect(mutationOptions).not.toBeNull();

    await act(async () => {
      await mutationOptions?.mutationFn({ status: "in_progress" });
    });
    expect(updateServiceBookingStatus).toHaveBeenCalledWith("booking-1", { status: "in_progress", reason: "Session started" });
  });

  it("requires confirmation for terminal attendance actions", () => {
    renderPanel(["completed", "no_show"]);

    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent?.includes("Complete Session")) as HTMLButtonElement).click();
    });
    expect(mutate).not.toHaveBeenCalled();
    expect(container?.textContent).toContain("Confirm session action");

    act(() => {
      (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Confirm") as HTMLButtonElement).click();
    });
    expect(mutate).toHaveBeenCalledWith({ status: "completed" });
  });

  it("renders no actions when the backend does not authorize attendance", () => {
    renderPanel(["cancelled", "unknown_status"]);
    expect(container?.textContent).toBe("");
  });

  it("keeps terminal bookings action-free even if a stale allowlist is present", () => {
    renderPanel(["in_progress"], "completed");
    expect(container?.textContent).toBe("");
  });

  it("shows backend mutation errors without inventing a successful transition", () => {
    mutationState = { isPending: false, isError: true, error: new Error("Appointment has not started"), isSuccess: false };
    renderPanel(["in_progress"]);

    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("booking status could not be updated");
    expect(container?.textContent).toContain("Start Session");
    expect(updateServiceBookingStatus).not.toHaveBeenCalled();
    expect(invalidateQueries).not.toHaveBeenCalled();
  });

  it("refreshes Provider detail, history and assigned-booking queries after success", async () => {
    renderPanel(["in_progress"]);

    await act(async () => {
      await mutationOptions?.onSuccess?.();
    });

    expect(invalidateQueries).toHaveBeenNthCalledWith(1, { queryKey: ["enterprise-service-booking-detail", "booking-1"] });
    expect(invalidateQueries).toHaveBeenNthCalledWith(2, { queryKey: ["enterprise-service-booking-history", "booking-1"] });
    expect(invalidateQueries).toHaveBeenNthCalledWith(3, { queryKey: ["provider-assigned-service-bookings"] });
    expect(invalidateQueries).toHaveBeenNthCalledWith(4, { queryKey: ["provider-service-booking-calendar"] });
    expect(invalidateQueries).toHaveBeenNthCalledWith(5, { queryKey: ["unified-calendar", "provider"] });
  });
});
