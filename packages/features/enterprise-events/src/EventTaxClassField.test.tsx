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

import EventTaxClassField from "./EventTaxClassField";

describe("EventTaxClassField", () => {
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

  it("renders backend tax classes and respects disabled state", () => {
    query.useQuery.mockReturnValue({
      data: {
        items: [
          { code: "event_ticket", name: "Event Ticket" },
          { code: "tax_exempt", name: "Tax Exempt" },
        ],
      },
    });

    act(() => {
      root.render(createElement(EventTaxClassField, { value: "event_ticket", onChange: vi.fn(), disabled: true }));
    });

    const select = container.querySelector<HTMLSelectElement>("#event-field-tax-class");
    expect(select?.value).toBe("event_ticket");
    expect(select?.disabled).toBe(true);
    expect(Array.from(select?.options ?? []).map((o) => o.value)).toEqual(["", "event_ticket", "tax_exempt"]);
  });

  it("does not invent tax classes when the catalog is empty", () => {
    query.useQuery.mockReturnValue({ data: { items: [] } });

    act(() => {
      root.render(createElement(EventTaxClassField, { value: "custom_event_class", onChange: vi.fn(), error: "Invalid tax class" }));
    });

    const select = container.querySelector<HTMLSelectElement>("#event-field-tax-class");
    const values = Array.from(select?.options ?? []).map((o) => o.value);
    expect(values).toContain("custom_event_class");
    expect(values).not.toContain("event_ticket");
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Invalid tax class");
  });
});
