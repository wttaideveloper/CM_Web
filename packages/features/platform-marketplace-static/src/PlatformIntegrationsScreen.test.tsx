// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import PlatformIntegrationsScreen from "./PlatformIntegrationsScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("PlatformIntegrationsScreen", () => {
  it("preserves the original Shell integrations screen when rendered without children", () => {
    act(() => root.render(createElement(PlatformIntegrationsScreen)));

    expect(container.querySelector("h2")?.textContent).toBe("Integrations");
    expect(container.textContent).toContain("Connect third-party services to extend your platform capabilities.");
    expect(container.textContent).toContain("Microsoft Teams");
    expect(container.querySelectorAll("button")).toHaveLength(6);
  });

  it("renders the live Platform Admin dashboard shell and supplied panels", () => {
    act(() => root.render(createElement(PlatformIntegrationsScreen, {
      children: createElement("section", { "data-testid": "live-provider-panels" }, "Live readiness data"),
    })));

    expect(container.querySelector("h1")?.textContent).toBe("Integrations");
    expect(container.querySelector("[data-testid='live-provider-panels']")?.textContent).toBe("Live readiness data");
    expect(container.querySelector("h2")).toBeNull();
    expect(container.textContent).not.toContain("Connect third-party services to extend your platform capabilities.");
  });
});
