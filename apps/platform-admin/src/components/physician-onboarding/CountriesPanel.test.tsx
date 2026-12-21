/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CountriesPanel } from "./CountriesPanel";

vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@ihp/ui", () => ({
  ConfirmationDialog: () => null,
  StatusPill: () => null,
}));

vi.mock("./CountryRuleEditor", () => ({
  CountryRuleEditor: () => <div data-testid="country-rule-editor" />,
}));

vi.mock("./PhysicianSetupQueryError", () => ({
  PhysicianSetupQueryError: () => null,
}));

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

describe("CountriesPanel", () => {
  it("offers country rule configuration without a country-specific preset", async () => {
    await act(async () => root?.render(<CountriesPanel />));

    const buttons = Array.from(container?.querySelectorAll("button") ?? []);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.textContent).toContain("setup.addCountry");
    expect(
      buttons.some((button) => button.textContent?.toLowerCase().includes("india")),
    ).toBe(false);
  });
});
