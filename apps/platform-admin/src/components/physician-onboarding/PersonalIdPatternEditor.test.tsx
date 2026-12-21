/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PersonalIdPatternEditor } from "./PersonalIdPatternEditor";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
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

describe("PersonalIdPatternEditor", () => {
  it("creates a backend pattern from a guided format segment", async () => {
    const PatternHarness = () => {
      const [pattern, setPattern] = React.useState<string | null>(null);
      return (
        <PersonalIdPatternEditor
          pattern={pattern}
          onPatternChange={setPattern}
          onExampleChange={vi.fn()}
        />
      );
    };

    await act(async () => {
      root?.render(<PatternHarness />);
    });

    const addSegmentButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent?.includes("setup.addPatternSegment"));

    await act(async () => addSegmentButton?.click());

    expect(
      container?.querySelector('[role="status"]')?.textContent,
    ).toContain("1 setup.patternCharacters.uppercaseSingular");
  });
});
