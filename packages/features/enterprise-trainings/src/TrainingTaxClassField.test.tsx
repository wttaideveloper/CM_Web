// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => ({ useQuery: vi.fn() }));
const commerce = vi.hoisted(() => ({ getTaxClasses: vi.fn() }));

vi.mock("@tanstack/react-query", () => query);
vi.mock("@ihp/commerce", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ihp/commerce")>()),
  ...commerce,
}));

import TrainingTaxClassField from "./TrainingTaxClassField";

describe("TrainingTaxClassField", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it("renders backend tax classes and calls onChange", () => {
    query.useQuery.mockReturnValue({
      data: {
        items: [
          { code: "digital_service", name: "Digital Service" },
          { code: "professional_service", name: "Professional Service" },
        ],
      },
    });
    const onChange = vi.fn();

    act(() => {
      root.render(createElement(TrainingTaxClassField, { value: "digital_service", onChange }));
    });

    const select = container.querySelector<HTMLSelectElement>("#training-field-tax-class");
    expect(select?.value).toBe("digital_service");
    expect(Array.from(select?.options ?? []).map((o) => o.value)).toEqual(["", "digital_service", "professional_service"]);
  });

  it("does not invent tax classes when the catalog is unavailable", () => {
    query.useQuery.mockReturnValue({ data: undefined, isPending: true });

    act(() => {
      root.render(createElement(TrainingTaxClassField, { value: "legacy_training_tax", onChange: vi.fn(), error: "Required" }));
    });

    const select = container.querySelector<HTMLSelectElement>("#training-field-tax-class");
    const values = Array.from(select?.options ?? []).map((o) => o.value);
    expect(values).toContain("legacy_training_tax");
    expect(values).not.toContain("digital_service");
    expect(select?.disabled).toBe(true);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Required");
  });
});
