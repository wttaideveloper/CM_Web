// @vitest-environment jsdom

import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ params: new URLSearchParams() }));
const captured = vi.hoisted(() => ({
  ordersProductId: undefined as string | undefined,
  review: undefined as Record<string, unknown> | undefined,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/products",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => nav.params,
}));

vi.mock("@ihp/platform-marketplace-static", () => ({
  PlatformModuleReviewsTab: (props: Record<string, unknown>) => {
    captured.review = props;
    return null;
  },
}));

vi.mock("./PlatformProductOrdersView", () => ({
  PlatformProductOrdersView: (props: { productId?: string }) => {
    captured.ordersProductId = props.productId;
    return null;
  },
}));

import { PlatformCatalogManagement } from "./PlatformCatalogManagement";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  nav.params = new URLSearchParams();
  captured.ordersProductId = undefined;
  captured.review = undefined;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderModule(itemId: string | null = null) {
  const props: ComponentProps<typeof PlatformCatalogManagement> = {
    module: "product",
    itemId,
    children: createElement("div", null, "catalogue"),
  };
  act(() => {
    root.render(createElement(PlatformCatalogManagement, props));
  });
}

describe("Platform product catalogue deep links", () => {
  it("renders the read-only catalogue at /products", () => {
    renderModule();
    expect(container.textContent).toContain("catalogue");
    expect(captured.ordersProductId).toBeUndefined();
    expect(captured.review).toBeUndefined();
  });

  it("renders the read-only orders view at /products?view=orders", () => {
    nav.params = new URLSearchParams("view=orders");
    renderModule("product-1");

    expect(captured.ordersProductId).toBe("product-1");
    expect(container.textContent).not.toContain("catalogue");
  });

  it("forwards review notification deep links to the review queue", () => {
    nav.params = new URLSearchParams(
      "view=reviews&item_id=product-2&review_id=review-2&status=approved&show_audit=true",
    );
    renderModule("product-1");

    expect(captured.review).toMatchObject({
      module: "product",
      itemId: "product-2",
      reviewId: "review-2",
      initialStatus: "approved",
      openAuditOnLoad: true,
    });
  });

  it("keeps the product-scoped review tab when opened from a details page", () => {
    nav.params = new URLSearchParams("tab=reviews&review_id=review-3");
    renderModule("product-3");

    expect(captured.review).toMatchObject({
      itemId: "product-3",
      reviewId: "review-3",
      initialStatus: "all",
      openAuditOnLoad: false,
    });
  });
});
