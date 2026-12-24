// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import { PlatformAdminHeader } from "./PlatformAdminHeader";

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

describe("Platform Admin Integrations navigation", () => {
  it("enables the Integrations settings link to the existing route", () => {
    act(() => root.render(createElement(PlatformAdminHeader, {
      homeHref: "/",
      notificationsHref: "/notifications",
      profileHref: "/profile",
      onLogout: vi.fn(),
      onMenuClick: vi.fn(),
    })));

    const settingsButton = container.querySelector('button[aria-label="Settings"]');
    act(() => settingsButton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const integrationsLink = Array.from(container.querySelectorAll("a")).find((link) => link.textContent?.includes("settingsMenu.integrations"));
    expect(integrationsLink?.getAttribute("href")).toBe("/integrations");
  });
});
