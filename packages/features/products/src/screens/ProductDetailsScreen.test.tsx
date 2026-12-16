// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EnterpriseDto } from "@ihp/enterprises";
import type { ProductDto } from "../types/product.types";

const service = vi.hoisted(() => ({
  getProductById: vi.fn(),
  activateProduct: vi.fn(),
  deactivateProduct: vi.fn(),
}));
const attributes = vi.hoisted(() => ({ getDynamicAttributes: vi.fn() }));

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "product-1" }) }));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (props: { href: string; children?: React.ReactNode }) =>
      React.createElement("a", { href: props.href }, props.children),
  };
});
vi.mock("../services/product.service", () => service);
vi.mock("@ihp/attributes", () => attributes);

import ProductDetailsScreen from "./ProductDetailsScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const enterprise: EnterpriseDto = {
  id: "ent-1",
  business_short_name: "Acme",
  business_legal_name: "Acme Supplies",
  business_description: "",
  business_email: "hello@acme.test",
  business_phone: "",
  registered_address: "",
  business_address: "",
  communication_address: "",
  logo_url: "",
  business_images: "",
  status: "Active",
};

const product: ProductDto = {
  id: "product-1",
  enterprise_id: "ent-1",
  product_name: "Yoga Mat",
  product_description: "A grippy mat.",
  product_category: "Equipment",
  product_price: 49.99,
  product_images: "",
  product_status: true,
  reviews_count: 0,
  rating: null,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.location.hash = "";
  service.getProductById.mockResolvedValue(product);
  service.activateProduct.mockResolvedValue(product);
  service.deactivateProduct.mockResolvedValue(product);
  attributes.getDynamicAttributes.mockResolvedValue([]);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderScreen(readOnly: boolean) {
  await act(async () => {
    root.render(createElement(ProductDetailsScreen, {
      readOnly,
      enterprisesLoader: async () => [enterprise],
    }));
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("ProductDetailsScreen read-only access", () => {
  it("hides every mutation control for Super Admin viewers", async () => {
    await renderScreen(true);

    expect(container.textContent).toContain("Yoga Mat");
    expect(container.textContent).toContain("Acme Supplies");
    expect(container.textContent).toContain("Back to Products");
    expect(container.textContent).not.toContain("Edit Product");
    expect(container.textContent).not.toContain("Deactivate");
    expect(container.textContent).not.toContain("Activate");
  });

  it("shows edit and deactivate controls for owners of an active product", async () => {
    await renderScreen(false);

    expect(container.textContent).toContain("Edit Product");
    expect(container.textContent).toContain("Deactivate");
    expect(container.textContent).not.toContain("Activate");
  });

  it("offers activation instead of deactivation for inactive products", async () => {
    service.getProductById.mockResolvedValue({ ...product, product_status: false });
    await renderScreen(false);

    expect(container.textContent).toContain("Edit Product");
    expect(container.textContent).toContain("Activate");
    expect(container.textContent).not.toContain("Deactivate");
  });
});
