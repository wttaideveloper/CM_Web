// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductOrder } from "../../types/product-order.types";
import { ShipOrderModal } from "./ShipOrderModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const order: ProductOrder = {
  id: "order-1",
  order_number: "ORD-1001",
  enterprise_id: "ent-1",
  customer_name: "Asha Rao",
  status: "confirmed",
  items: [],
  total_amount: 125.5,
  currency: "USD",
  created_at: "2026-01-02T03:04:05Z",
};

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

function setValue(element: HTMLInputElement | HTMLSelectElement, value: string): void {
  const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function inputs(): HTMLInputElement[] {
  return Array.from(container.querySelectorAll("input"));
}

function submitButton(): HTMLButtonElement {
  const button = container.querySelector('button[type="submit"]');
  if (!(button instanceof HTMLButtonElement)) throw new Error("Missing submit button");
  return button;
}

function render(options: { busy?: boolean } = {}) {
  const onClose = vi.fn();
  const onSubmit = vi.fn();
  act(() => {
    root.render(createElement(ShipOrderModal, { order, busy: options.busy ?? false, onClose, onSubmit }));
  });
  return { onClose, onSubmit };
}

describe("ShipOrderModal", () => {
  it("names the order and blocks submission until carrier and tracking are valid", () => {
    render();
    expect(container.textContent).toContain("Ship Order ORD-1001");
    expect(submitButton().disabled).toBe(true);

    act(() => setValue(inputs()[0], "BD123"));
    expect(submitButton().disabled).toBe(true);

    act(() => setValue(container.querySelector("select") as HTMLSelectElement, "FedEx"));
    expect(submitButton().disabled).toBe(false);
  });

  it("reports invalid tracking references and URLs inline", () => {
    render();
    act(() => setValue(inputs()[0], "!!"));
    expect(inputs()[0].getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain("Use 3–40 letters, numbers or dashes.");

    act(() => setValue(inputs()[0], "BD-123"));
    act(() => setValue(inputs()[1], "not-a-url"));
    expect(inputs()[1].getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain("Enter a valid http(s) link.");
    expect(submitButton().disabled).toBe(true);
  });

  it("submits trimmed carrier, tracking and tracking URL values", () => {
    const { onSubmit } = render();
    act(() => setValue(container.querySelector("select") as HTMLSelectElement, "UPS"));
    act(() => setValue(inputs()[0], "  1Z999  "));
    act(() => setValue(inputs()[1], "  https://track.example/1Z999  "));
    act(() => submitButton().click());

    expect(onSubmit).toHaveBeenCalledWith({
      carrier: "UPS",
      tracking: "1Z999",
      trackingUrl: "https://track.example/1Z999",
    });
  });

  it("stays open while busy and closes from the cancel action", () => {
    const { onClose, onSubmit } = render({ busy: true });
    expect(submitButton().textContent).toContain("Shipping...");
    expect(submitButton().disabled).toBe(true);

    const cancel = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Cancel");
    act(() => cancel?.click());
    expect(onClose).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
