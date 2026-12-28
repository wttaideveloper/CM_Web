// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ query: "" }));
const service = vi.hoisted(() => ({ getProducts: vi.fn() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (props: { href: string; children?: React.ReactNode; [key: string]: unknown }) =>
      React.createElement("a", { href: props.href }, props.children),
  };
});
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) => {
      if (key === "price.basePrice") return `Base price: ${values?.price}`;
      if (key === "price.conversionUnavailable") {
        return `${values?.currency} conversion unavailable. Base price shown: ${values?.price}`;
      }
      if (key === "price.salePrice") return `Sale price: ${values?.price}`;
      if (key === "shipping.doesNotShipToCountry") return "Does not ship to your country";
      return key;
    },
  }),
}));
vi.mock("@ihp/enterprises", () => ({ getEnterprises: vi.fn() }));
vi.mock("../services/product.service", () => service);

import ProductsListScreen from "./ProductsListScreen";
import type { ProductDto } from "../types/product.types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const product: ProductDto = {
  id: "product-1",
  enterprise_id: "enterprise-1",
  product_name: "Yoga Mat",
  product_description: "A grippy mat.",
  product_category: "Fitness",
  product_price: 50,
  product_images: "",
  product_status: true,
  currency: "USD",
  sale_price: 45,
  product_kind: "physical",
  ships_to_you: false,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  navigation.query = "display_currency=EUR&country=IN";
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  service.getProducts.mockReset();
  service.getProducts.mockResolvedValue([{
    ...product,
    display_price: 40,
    display_sale_price: 35,
    display_currency: "EUR",
  }]);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderScreen() {
  await act(async () => {
    root.render(createElement(ProductsListScreen, { enterprisesLoader: async () => [] }));
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("ProductsListScreen display currency and shipping", () => {
  it("requests selected currency and country and renders converted prices and shipping availability", async () => {
    await renderScreen();

    expect(service.getProducts).toHaveBeenCalledWith({ display_currency: "EUR", country: "IN" });
    expect(container.textContent).toContain("€40.00");
    expect(container.textContent).toContain("Sale price: €35.00");
    expect(container.textContent).toContain("Base price: $50.00");
    expect(container.textContent).toContain("Does not ship to your country");
  });

  it("keeps the base price visible with a clear fallback when the requested rate is unavailable", async () => {
    service.getProducts.mockResolvedValueOnce([{
      ...product,
      display_price: null,
      display_sale_price: null,
      display_currency: null,
    }]);
    await renderScreen();

    expect(container.textContent).toContain("$50.00");
    expect(container.textContent).toContain("EUR conversion unavailable. Base price shown: $50.00");
  });
});
