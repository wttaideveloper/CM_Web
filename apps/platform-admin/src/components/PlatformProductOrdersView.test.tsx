// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ params: new URLSearchParams("enterprise=ent-1") }));
const captured = vi.hoisted(() => ({
  orders: undefined as { enterpriseId?: string; productId?: string; readOnly?: boolean } | undefined,
  enterpriseValue: undefined as string | undefined,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/products/orders",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => nav.params,
}));

vi.mock("@ihp/products", () => ({
  ProductOrdersScreen: (props: { enterpriseId?: string; productId?: string; readOnly?: boolean }) => {
    captured.orders = props;
    return null;
  },
}));

vi.mock("./EnterpriseSearchSelect", () => ({
  default: (props: { value: string }) => {
    captured.enterpriseValue = props.value;
    return null;
  },
}));

import { PlatformProductOrdersView } from "./PlatformProductOrdersView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  nav.params = new URLSearchParams("enterprise=ent-1");
  captured.orders = undefined;
  captured.enterpriseValue = undefined;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderView(productId?: string) {
  act(() => {
    root.render(createElement(PlatformProductOrdersView, { productId }));
  });
}

describe("PlatformProductOrdersView", () => {
  it("mounts the read-only fulfilment screen for the selected enterprise", () => {
    renderView("product-9");

    expect(captured.orders).toMatchObject({
      enterpriseId: "ent-1",
      productId: "product-9",
      readOnly: true,
    });
    expect(captured.enterpriseValue).toBe("ent-1");
  });

  it("shows every enterprise when the filter is absent", () => {
    nav.params = new URLSearchParams();
    renderView();

    expect(captured.orders).toMatchObject({ enterpriseId: undefined, readOnly: true });
    expect(captured.enterpriseValue).toBe("");
  });
});
