/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PhysicianSetupScreen } from "./PhysicianSetupScreen";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("./ConsultationPolicyPanel", () => ({
  ConsultationPolicyPanel: () => null,
}));
vi.mock("./CountriesPanel", () => ({ CountriesPanel: () => null }));
vi.mock("./ProfessionsPanel", () => ({ ProfessionsPanel: () => null }));
vi.mock("./VerificationFeeTab", () => ({ VerificationFeeTab: () => null }));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

async function renderSetup() {
  await act(async () => root?.render(<PhysicianSetupScreen />));
}

function tabs() {
  return Array.from(
    container?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [],
  );
}

describe("PhysicianSetupScreen tabs", () => {
  it("supports selection and keyboard navigation with linked panels", async () => {
    await renderSetup();

    expect(
      tabs().find((tab) => tab.getAttribute("aria-selected") === "true")
        ?.textContent,
    ).toContain("setup.tabs.countries");
    const countriesTab = tabs()[2];
    await act(async () => {
      countriesTab?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });

    const feeTab = tabs()[3];
    expect(feeTab?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(feeTab);
    expect(
      container
        ?.querySelector('[role="tabpanel"]')
        ?.getAttribute("aria-labelledby"),
    ).toBe("physician-setup-tab-fee");

    await act(async () => {
      feeTab?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "End", bubbles: true }),
      );
    });
    expect(tabs()[3]?.getAttribute("aria-selected")).toBe("true");
  });

  it("wraps left navigation from the first tab to the last", async () => {
    await renderSetup();
    const firstTab = tabs()[0];

    await act(async () => {
      firstTab?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
      );
    });

    expect(tabs()[3]?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs()[3]);
  });
});
