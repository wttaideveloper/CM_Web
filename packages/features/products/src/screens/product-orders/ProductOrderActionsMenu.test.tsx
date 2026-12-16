// @vitest-environment jsdom

import axe from "axe-core";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductOrder, ProductOrderStatus } from "../../types/product-order.types";
import { ProductOrderActionsMenu } from "./ProductOrderActionsMenu";
import type { ProductOrderActions } from "./ProductOrdersTable";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** jsdom has no canvas implementation, so axe cannot compute colour contrast here. */
const AXE_OPTIONS = { rules: { "color-contrast": { enabled: false } } };

function makeOrder(status: ProductOrderStatus): ProductOrder {
  return {
    id: "order-1",
    order_number: "ORD-1001",
    enterprise_id: "ent-1",
    customer_name: "Asha Rao",
    customer_email: "asha@example.test",
    status,
    items: [],
    total_amount: 125.5,
    currency: "USD",
    created_at: "2026-01-02T03:04:05Z",
  };
}

function makeActions(): ProductOrderActions {
  return {
    onView: vi.fn(),
    onAdvance: vi.fn(),
    onShip: vi.fn(),
    onCancel: vi.fn(),
    onApproveCancel: vi.fn(),
    onRejectCancel: vi.fn(),
  };
}

let container: HTMLDivElement;
let root: Root;
let frameCallbacks: FrameRequestCallback[];
let originalRequestFrame: typeof window.requestAnimationFrame;
let originalCancelFrame: typeof window.cancelAnimationFrame;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  originalRequestFrame = window.requestAnimationFrame;
  originalCancelFrame = window.cancelAnimationFrame;
  frameCallbacks = [];
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
    frameCallbacks.push(callback);
    return frameCallbacks.length;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = (() => {}) as typeof window.cancelAnimationFrame;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.requestAnimationFrame = originalRequestFrame;
  window.cancelAnimationFrame = originalCancelFrame;
});

function renderMenu(
  status: ProductOrderStatus,
  options: { readOnly?: boolean; busy?: boolean; actions?: ProductOrderActions } = {},
): ProductOrderActions {
  const actions = options.actions ?? makeActions();
  act(() => root.unmount());
  root = createRoot(container);
  act(() => {
    root.render(createElement(ProductOrderActionsMenu, {
      order: makeOrder(status),
      readOnly: options.readOnly,
      busy: options.busy,
      actions,
    }));
  });
  return actions;
}

function flushFrame(): void {
  act(() => {
    frameCallbacks.splice(0).forEach((callback) => callback(0));
  });
}

function trigger(): HTMLButtonElement {
  const button = container.querySelector("button");
  if (!(button instanceof HTMLButtonElement)) throw new Error("Missing actions trigger");
  return button;
}

function menu(): HTMLElement {
  const element = document.body.querySelector('[role="menu"]');
  if (!(element instanceof HTMLElement)) throw new Error("Missing portal menu");
  return element;
}

function items(): HTMLButtonElement[] {
  return Array.from(menu().querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
}

function itemByLabel(label: string): HTMLButtonElement {
  const item = items().find((candidate) => candidate.textContent?.trim() === label);
  if (!item) throw new Error(`Missing menu item: ${label}`);
  return item;
}

function openMenu(): void {
  act(() => trigger().click());
  flushFrame();
}

describe("ProductOrderActionsMenu", () => {
  it("renders one accessible three-dots trigger per row", async () => {
    renderMenu("confirmed");

    expect(trigger().getAttribute("aria-label")).toBe("Order actions for ORD-1001");
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().querySelector("svg")).not.toBeNull();
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    expect((await axe.run(container, AXE_OPTIONS)).violations).toEqual([]);
  });

  it("groups confirmed-order lifecycle actions and routes them to the right handlers", () => {
    const actions = renderMenu("confirmed");
    openMenu();

    expect(items().map((item) => item.textContent?.trim())).toEqual([
      "View details", "Process", "Ship", "Cancel order",
    ]);
    expect(menu().querySelectorAll('[role="separator"]')).toHaveLength(2);
    expect(itemByLabel("Cancel order").className).toContain("text-[#b42318]");
    expect(itemByLabel("Ship").className).toContain("text-[#1f6a58]");

    act(() => itemByLabel("View details").click());
    expect(actions.onView).toHaveBeenCalledWith(makeOrder("confirmed"));
    expect(document.body.querySelector('[role="menu"]')).toBeNull();

    openMenu();
    act(() => itemByLabel("Process").click());
    expect(actions.onAdvance).toHaveBeenCalledWith(makeOrder("confirmed"), "processing");

    openMenu();
    act(() => itemByLabel("Ship").click());
    expect(actions.onShip).toHaveBeenCalledWith(makeOrder("confirmed"));

    openMenu();
    act(() => itemByLabel("Cancel order").click());
    expect(actions.onCancel).toHaveBeenCalledWith(makeOrder("confirmed"));
  });

  it("shows only the actions valid for the order status and honours read-only mode", () => {
    renderMenu("shipped");
    openMenu();
    expect(items().map((item) => item.textContent?.trim())).toEqual(["View details", "Mark Delivered"]);

    renderMenu("cancelled");
    openMenu();
    expect(items().map((item) => item.textContent?.trim())).toEqual(["View details"]);

    renderMenu("confirmed", { readOnly: true });
    openMenu();
    expect(items().map((item) => item.textContent?.trim())).toEqual(["View details"]);
  });

  it("offers cancellation review actions for cancellation-requested orders", () => {
    const actions = renderMenu("cancellation_requested");
    openMenu();

    expect(items().map((item) => item.textContent?.trim())).toEqual([
      "View details", "Approve Cancel", "Reject Cancellation",
    ]);
    expect(itemByLabel("Reject Cancellation").className).toContain("text-[#b42318]");

    act(() => itemByLabel("Approve Cancel").click());
    expect(actions.onApproveCancel).toHaveBeenCalledWith(makeOrder("cancellation_requested"));

    openMenu();
    act(() => itemByLabel("Reject Cancellation").click());
    expect(actions.onRejectCancel).toHaveBeenCalledWith(makeOrder("cancellation_requested"));
  });

  it("closes on outside click and Escape while restoring trigger focus", () => {
    renderMenu("pending");
    openMenu();
    act(() => document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
    expect(document.body.querySelector('[role="menu"]')).toBeNull();

    openMenu();
    itemByLabel("View details").focus();
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("opens from the keyboard and cycles through items with arrow keys", () => {
    renderMenu("confirmed");
    act(() => trigger().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })));
    flushFrame();

    expect(document.activeElement).toBe(items()[0]);
    for (const key of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp"]) {
      act(() => menu().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
    }
    expect(document.activeElement).toBe(items()[2]);
  });

  it("keeps the trigger disabled while a transition is busy", () => {
    renderMenu("pending", { busy: true });
    expect(trigger().disabled).toBe(true);
    act(() => trigger().click());
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
  });

  it("has no axe violations while the portal menu is open", async () => {
    renderMenu("confirmed");
    openMenu();
    expect((await axe.run(menu(), AXE_OPTIONS)).violations).toEqual([]);
  });
});
