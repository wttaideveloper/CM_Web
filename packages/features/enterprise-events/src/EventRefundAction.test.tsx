// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import EventRefundAction from "./EventRefundAction";

describe("EventRefundAction", () => {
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
  });

  it("routes admins to shared Refund Management and qualifies module-only status", () => {
    act(() => {
      root.render(createElement(EventRefundAction, { target: "order", refundState: "refund_requested" }));
    });

    const link = container.querySelector<HTMLAnchorElement>("a");
    expect(link?.getAttribute("href")).toBe("/admin/finance/refunds");
    expect(link?.getAttribute("aria-label")).toBe("Manage order refunds");
    expect(container.textContent).toContain("Event order status: refund requested");
    expect(container.textContent).toContain("does not confirm money was returned");
    expect(container.querySelector("button")).toBeNull();
  });

  it("shows the shared management link without inventing refund status", () => {
    act(() => {
      root.render(createElement(EventRefundAction, {}));
    });

    expect(container.querySelector("a")?.getAttribute("href")).toBe("/admin/finance/refunds");
    expect(container.querySelector('[role="note"]')).toBeNull();
  });

  it("filters shared Refund Management by the event payment ID", () => {
    act(() => {
      root.render(createElement(EventRefundAction, { target: "order", paymentId: "payment/id 123" }));
    });

    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "/admin/finance/refunds?payment_id=payment%2Fid%20123",
    );
  });
});
