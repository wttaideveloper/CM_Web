/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProviderBookingsPanel from "./ProviderBookingsPanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

function renderBookings() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<ProviderBookingsPanel providerUserId="provider-1" />);
  });
}

describe("ProviderBookingsPanel", () => {
  it("keeps filters local, resets them, and makes no booking API request", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderBookings();

    const search = container?.querySelector('input[type="search"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(search, "customer");
      search.dispatchEvent(new Event("input", { bubbles: true }));
      (container?.querySelectorAll("select")[1] as HTMLSelectElement).value = "completed";
      (container?.querySelectorAll("select")[1] as HTMLSelectElement).dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(search.value).toBe("customer");
    expect(container?.textContent).toContain("Provider bookings are unavailable");
    expect(fetchSpy).not.toHaveBeenCalled();

    act(() => {
      (container?.querySelector('button[type="button"]:not([disabled])') as HTMLButtonElement)?.click();
    });

    expect((container?.querySelector('input[type="search"]') as HTMLInputElement)?.value).toBe("");
    expect((container?.querySelectorAll("select")[1] as HTMLSelectElement)?.value).toBe("all");
  });

  it("keeps session actions disabled until provider booking authorization exists", () => {
    renderBookings();

    const actionButtons = Array.from(container?.querySelectorAll("button") ?? []).filter((button) => ["Start Session", "Complete Session", "Mark No-show"].includes(button.textContent ?? ""));
    expect(actionButtons).toHaveLength(3);
    expect(actionButtons.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });
});
