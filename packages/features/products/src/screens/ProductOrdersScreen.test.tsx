// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductOrder } from "../types/product-order.types";

const nav = vi.hoisted(() => ({ params: new URLSearchParams() }));
const service = vi.hoisted(() => ({
  listProductOrders: vi.fn(),
  getProductOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
  approveOrderCancellation: vi.fn(),
  approveOrderRefund: vi.fn(),
  rejectOrderCancellation: vi.fn(),
  rejectOrderRefund: vi.fn(),
}));
const detail = vi.hoisted(() => ({ orderId: "", readOnly: false }));

vi.mock("next/navigation", () => ({ useSearchParams: () => nav.params }));
vi.mock("../services/product-order.service", () => service);
vi.mock("./product-orders/ProductOrderDetailModal", () => ({
  ProductOrderDetailModal: (props: { order: ProductOrder; readOnly: boolean }) => {
    detail.orderId = props.order.id;
    detail.readOnly = props.readOnly;
    return null;
  },
}));

import ProductOrdersScreen from "./ProductOrdersScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const order: ProductOrder = {
  id: "order-1",
  order_number: "ORD-1001",
  enterprise_id: "ent-1",
  customer_name: "Asha Rao",
  customer_email: "asha@example.test",
  status: "confirmed",
  items: [],
  item_count: 0,
  total_amount: 125.5,
  currency: "USD",
  created_at: "2026-01-02T03:04:05Z",
};

let container: HTMLDivElement;
let root: Root;
let frameCallbacks: FrameRequestCallback[];
let originalRequestFrame: typeof window.requestAnimationFrame;
let originalCancelFrame: typeof window.cancelAnimationFrame;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  nav.params = new URLSearchParams();
  service.listProductOrders.mockResolvedValue({ items: [order] });
  service.getProductOrder.mockResolvedValue(order);
  detail.orderId = "";
  detail.readOnly = false;
  frameCallbacks = [];
  originalRequestFrame = window.requestAnimationFrame;
  originalCancelFrame = window.cancelAnimationFrame;
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
    frameCallbacks.push(callback);
    return frameCallbacks.length;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = (() => {}) as typeof window.cancelAnimationFrame;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.querySelectorAll('[role="menu"]').forEach((menu) => menu.remove());
  window.requestAnimationFrame = originalRequestFrame;
  window.cancelAnimationFrame = originalCancelFrame;
});

async function renderScreen(readOnly = true) {
  await act(async () => {
    root.render(createElement(ProductOrdersScreen, { enterpriseId: "ent-1", readOnly }));
    await Promise.resolve();
    await Promise.resolve();
  });
}

function flushFrame(): void {
  act(() => {
    frameCallbacks.splice(0).forEach((callback) => callback(0));
  });
}

describe("ProductOrdersScreen", () => {
  it("renders read-only fulfilment controls for internal users", async () => {
    await renderScreen(true);

    expect(container.textContent).toContain("Read-only fulfilment overview across all enterprises.");
    expect(service.listProductOrders).toHaveBeenCalledWith({
      enterpriseId: "ent-1",
      productId: undefined,
      page: 1,
      pageSize: 100,
    });

    const trigger = container.querySelector('[aria-label="Order actions for ORD-1001"]');
    if (!(trigger instanceof HTMLButtonElement)) throw new Error("Missing actions trigger");
    act(() => trigger.click());
    flushFrame();

    const items = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    expect(items.map((item) => item.textContent?.trim())).toEqual(["View details"]);
  });

  it("opens the order referenced by the order_id deep link", async () => {
    nav.params = new URLSearchParams("order_id=order-9");
    service.getProductOrder.mockResolvedValue({ ...order, id: "order-9", order_number: "ORD-1009" });

    await renderScreen(true);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(service.getProductOrder).toHaveBeenCalledWith("order-9");
    expect(detail.orderId).toBe("order-9");
    expect(detail.readOnly).toBe(true);
  });
});
