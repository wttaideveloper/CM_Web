/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProviderServicesExperienceScreen from "./ProviderServicesExperienceScreen";

vi.mock("./ServicesListScreen", () => ({
  default: () => <div data-testid="services-list">Services list</div>,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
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
  it("keeps Services as the primary tab and exposes safe schedule and booking states", () => {
    renderExperience();

    expect(container?.querySelector('[data-testid="services-list"]')).not.toBeNull();
    expect(container?.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("Services");

    act(() => {
      (container?.querySelector('button[role="tab"]:nth-of-type(2)') as HTMLButtonElement)?.click();
    });
    expect(container?.textContent).toContain("Provider schedule is unavailable");
    expect(container?.textContent).toContain("Selected-date appointments");

    act(() => {
      (container?.querySelector('button[role="tab"]:nth-of-type(3)') as HTMLButtonElement)?.click();
    });
    expect(container?.textContent).toContain("Provider bookings are unavailable");
    expect(container?.querySelector('input[placeholder="Search by booking or customer"]')).not.toBeNull();
  });
});
