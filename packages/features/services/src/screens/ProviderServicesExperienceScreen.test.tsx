/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProviderServicesExperienceScreen from "./ProviderServicesExperienceScreen";

vi.mock("./ProviderMyServicesScreen", () => ({
  default: () => <div data-testid="provider-assigned-services">My Assigned Services</div>,
}));

vi.mock("./ProviderBookingsPanel", () => ({
  default: () => <div data-testid="provider-bookings">My Bookings</div>,
}));

vi.mock("./ProviderSchedulePanel", () => ({
  default: () => <div data-testid="provider-schedule">My Schedule</div>,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  window.history.replaceState({}, "", "/admin/services");
  root = null;
  container = null;
  vi.clearAllMocks();
});

function renderExperience() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <ProviderServicesExperienceScreen
        enterpriseId="enterprise-1"
        providerUserId="provider-1"
        detailHrefBase="/admin/services"
      />,
    );
  });
}

describe("ProviderServicesExperienceScreen", () => {
  it("keeps Services as the primary tab and exposes schedule and booking states", () => {
    renderExperience();

    expect(container?.querySelector('[data-testid="provider-assigned-services"]')).not.toBeNull();
    expect(container?.querySelector('[data-testid="services-list"]')).toBeNull();
    expect(container?.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("Services");

    act(() => {
      (container?.querySelector('button[role="tab"]:nth-of-type(2)') as HTMLButtonElement)?.click();
    });
    expect(container?.textContent).toContain("My Schedule");
    expect(container?.querySelector('[data-testid="provider-schedule"]')).not.toBeNull();

    act(() => {
      (container?.querySelector('button[role="tab"]:nth-of-type(3)') as HTMLButtonElement)?.click();
    });
    expect(container?.textContent).toContain("My Bookings");
    expect(container?.querySelector('[data-testid="provider-bookings"]')).not.toBeNull();
  });

  it("opens the tab requested by the Provider Services URL", () => {
    window.history.replaceState({}, "", "/admin/services?tab=bookings");
    renderExperience();

    expect(container?.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("My Bookings");
    expect(container?.querySelector('[data-testid="provider-bookings"]')).not.toBeNull();
  });
});
