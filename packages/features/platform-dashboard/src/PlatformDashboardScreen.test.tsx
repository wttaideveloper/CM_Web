// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    createElement("a", { href, ...props }, children),
}));
vi.mock("@ihp/products", () => ({
  getProducts: () => Promise.resolve([]),
}));
vi.mock("@ihp/enterprises", () => ({
  getEnterprises: () => Promise.resolve([]),
}));

import PlatformDashboardScreen from "./PlatformDashboardScreen";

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

describe("PlatformDashboardScreen", () => {
  it("provides an accessible, controlled revenue year select", async () => {
    await act(async () => {
      root.render(createElement(PlatformDashboardScreen, {
        enterprisesLoader: () => Promise.resolve([]),
        profileLoader: () => Promise.resolve({ fullName: "Super Admin" }),
        pendingApplicationsLoader: () => Promise.resolve([]),
        approvalActivityLoader: () => Promise.resolve([]),
      }));
      await Promise.resolve();
    });

    const select = container.querySelector("#platform-revenue-year") as HTMLSelectElement | null;
    expect(select).not.toBeNull();
    expect(container.querySelector('label[for="platform-revenue-year"]')?.textContent).toBe("Revenue year");
    expect(select?.value).toBe("2026");

    act(() => {
      if (select) {
        select.value = "2025";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    expect(select?.value).toBe("2025");
  });
});
