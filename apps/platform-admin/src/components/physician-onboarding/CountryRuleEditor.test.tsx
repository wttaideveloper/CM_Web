/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CountryRule } from "@ihp/physician-onboarding/types";
import { CountryRuleEditor } from "./CountryRuleEditor";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

const existingCountryRule: CountryRule = {
  country: "IN",
  country_name: "India",
  authority_label: "State Medical Council",
  number_label: "Medical registration number",
  number_pattern: null,
  requires_expiry: false,
  requires_license_document: true,
  requires_identity_document: false,
  extra_fields: [],
  requires_personal_id: true,
  id_types: [
    {
      code: "pan",
      label: "PAN Card",
      pattern: "[",
      example: "",
      requires_expiry: false,
      document_required: true,
    },
  ],
  active: false,
};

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

describe("CountryRuleEditor", () => {
  it("clarifies the applicant-facing licence label and names the country selector", async () => {
    await act(async () => {
      root?.render(
        <CountryRuleEditor
          onCancel={vi.fn()}
          onRequestSave={vi.fn()}
        />,
      );
    });

    const numberLabel = container?.querySelector<HTMLInputElement>(
      'input[placeholder="setup.placeholders.number"]',
    );
    expect(numberLabel?.getAttribute("aria-describedby")).toBe(
      "country-number-help",
    );
    expect(
      container?.querySelector("#country-number-help")?.textContent,
    ).toContain("setup.help.number");
    expect(
      container?.querySelector<HTMLInputElement>('[role="combobox"]')?.getAttribute("aria-label"),
    ).toBe("setup.countrySelectLabel");

    const numberPattern = container?.querySelector<HTMLInputElement>(
      'input[placeholder="setup.placeholders.numberPattern"]',
    );
    expect(numberPattern?.getAttribute("aria-describedby")).toBe(
      "country-number-pattern-help",
    );
    expect(
      container?.querySelector("#country-number-pattern-help")?.textContent,
    ).toContain("setup.help.numberPattern");
  });

  it("blocks saving an invalid advanced ID pattern", async () => {
    const onRequestSave = vi.fn();
    await act(async () => {
      root?.render(
        <CountryRuleEditor
          initial={existingCountryRule}
          onCancel={vi.fn()}
          onRequestSave={onRequestSave}
        />,
      );
    });

    await act(async () => {
      container
        ?.querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container?.querySelector('[role="alert"]')?.textContent).toBe(
      "setup.invalidIdPattern",
    );
    expect(onRequestSave).not.toHaveBeenCalled();
  });

  it.each([
    ["Python anchors", "\\A[A-Z]{5}\\Z"],
    ["Python named groups", "(?P<id>[A-Z]{5})"],
  ])("rejects non-portable %s in an ID pattern", async (_label, pattern) => {
    const onRequestSave = vi.fn();
    const ruleWithNonPortablePattern: CountryRule = {
      ...existingCountryRule,
      id_types: [
        {
          ...existingCountryRule.id_types[0],
          pattern,
          example: "ABCDE",
        },
      ],
    };

    await act(async () => {
      root?.render(
        <CountryRuleEditor
          initial={ruleWithNonPortablePattern}
          onCancel={vi.fn()}
          onRequestSave={onRequestSave}
        />,
      );
    });

    await act(async () => {
      container
        ?.querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container?.querySelector('[role="alert"]')?.textContent).toBe(
      "setup.invalidIdPattern",
    );
    expect(onRequestSave).not.toHaveBeenCalled();
  });

  it("blocks extra-field keys that do not match the backend key format", async () => {
    const onRequestSave = vi.fn();
    const ruleWithInvalidExtraFieldKey: CountryRule = {
      ...existingCountryRule,
      extra_fields: [
        { key: "StateCouncil", label: "State Council Name", required: true },
      ],
    };
    await act(async () => {
      root?.render(
        <CountryRuleEditor
          initial={ruleWithInvalidExtraFieldKey}
          onCancel={vi.fn()}
          onRequestSave={onRequestSave}
        />,
      );
    });

    await act(async () => {
      container
        ?.querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container?.querySelector('[role="alert"]')?.textContent).toBe(
      "setup.invalidExtraFields",
    );
    expect(onRequestSave).not.toHaveBeenCalled();
  });

  it("blocks a guided ID pattern when its example does not match", async () => {
    const onRequestSave = vi.fn();
    const ruleWithMismatchedExample: CountryRule = {
      ...existingCountryRule,
      id_types: [
        {
          ...existingCountryRule.id_types[0],
          pattern: "[A-Z]{5}[0-9]{4}[A-Z]{1}",
          example: "ABCDE12345",
        },
      ],
    };
    await act(async () => {
      root?.render(
        <CountryRuleEditor
          initial={ruleWithMismatchedExample}
          onCancel={vi.fn()}
          onRequestSave={onRequestSave}
        />,
      );
    });

    await act(async () => {
      container
        ?.querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container?.querySelector('[role="alert"]')?.textContent).toBe(
      "setup.invalidIdExample",
    );
    expect(onRequestSave).not.toHaveBeenCalled();
  });

  it("saves the generated pattern unchanged when the example matches", async () => {
    const onRequestSave = vi.fn();
    const ruleWithValidExample: CountryRule = {
      ...existingCountryRule,
      id_types: [
        {
          code: "pan",
          label: "PAN Card",
          pattern: "[A-Z]{5}[0-9]{4}[A-Z]{1}",
          example: "ABCDE1234F",
          requires_expiry: false,
          document_required: true,
        },
      ],
    };
    await act(async () => {
      root?.render(
        <CountryRuleEditor
          initial={ruleWithValidExample}
          onCancel={vi.fn()}
          onRequestSave={onRequestSave}
        />,
      );
    });

    await act(async () => {
      container
        ?.querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(onRequestSave).toHaveBeenCalledWith(
      "IN",
      expect.objectContaining({
        id_types: [
          expect.objectContaining({
            pattern: "[A-Z]{5}[0-9]{4}[A-Z]{1}",
            example: "ABCDE1234F",
          }),
        ],
      }),
    );
  });
});
