// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductDto } from "../types/product.types";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const query = vi.hoisted(() => ({ useQuery: vi.fn() }));
const service = vi.hoisted(() => ({
  getProductById: vi.fn(),
  updateProduct: vi.fn(),
  uploadProductMedia: vi.fn(),
}));
const attributes = vi.hoisted(() => ({
  createDynamicAttribute: vi.fn(),
  deleteDynamicAttribute: vi.fn(),
  getDynamicAttributes: vi.fn(),
  updateDynamicAttribute: vi.fn(),
}));
const commerce = vi.hoisted(() => ({ getTaxClasses: vi.fn(), listCurrencies: vi.fn() }));

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "product-1" }), useRouter: () => nav }));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (props: { href: string; children?: React.ReactNode }) =>
      React.createElement("a", { href: props.href }, props.children),
  };
});
vi.mock("@tanstack/react-query", () => query);
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@ihp/commerce", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ihp/commerce")>()),
  ...commerce,
}));
vi.mock("@ihp/attributes", () => attributes);
vi.mock("@ihp/enterprises", () => ({ getEnterpriseLocations: vi.fn() }));
vi.mock("../services/product.service", () => service);

import ProductEditScreen from "./ProductEditScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const product: ProductDto = {
  id: "product-1",
  enterprise_id: "ent-1",
  product_name: "Yoga Mat",
  product_description: "A mat.",
  product_category: "Equipment",
  product_price: 49.99,
  product_images: "https://cdn.test/mat.jpg",
  product_status: true,
  sku: "PYM-1",
  currency: "USD",
  publish_status: "published",
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  query.useQuery.mockImplementation(({ queryKey }: { queryKey: readonly unknown[] }) => ({
    data: queryKey[0] === "product-currencies"
      ? { items: [{ code: "USD", is_active: true }] }
      : queryKey[0] === "commerce-tax-class-catalog"
        ? { items: [], require_tax_class: false }
        : undefined,
  }));
  service.getProductById.mockResolvedValue(product);
  service.updateProduct.mockResolvedValue(product);
  service.uploadProductMedia.mockResolvedValue({ url: "https://cdn.test/next.jpg", name: "next.jpg" });
  attributes.getDynamicAttributes.mockResolvedValue([
    {
      id: "attr-1",
      entity_type: "product",
      entity_id: "product-1",
      attribute_name: "Color",
      attribute_value: "Green",
      attribute_type: "text",
    },
  ]);
  attributes.updateDynamicAttribute.mockResolvedValue({ id: "attr-1" });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function buttonByText(label: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find((candidate) => candidate.textContent?.trim() === label);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`Missing button: ${label}`);
  return button;
}

async function renderScreen() {
  await act(async () => {
    root.render(createElement(ProductEditScreen, { enterpriseLocationsLoader: async () => [] }));
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("ProductEditScreen", () => {
  it("loads the existing product into the form", async () => {
    await renderScreen();

    expect(container.textContent).toContain("Edit Product");
    const nameInput = container.querySelector("input");
    expect(nameInput).toBeInstanceOf(HTMLInputElement);
    expect((nameInput as HTMLInputElement).value).toBe("Yoga Mat");
  });

  it("saves media, status and existing attributes without adding product fields", async () => {
    await renderScreen();

    await act(async () => {
      buttonByText("Save Changes").click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(service.updateProduct).toHaveBeenCalledTimes(1);
    const [id, payload] = service.updateProduct.mock.calls[0] as [string, Record<string, unknown>];
    expect(id).toBe("product-1");
    expect(payload).toMatchObject({
      enterprise_id: "ent-1",
      product_name: "Yoga Mat",
      product_description: "A mat.",
      product_category: "Equipment",
      product_price: 49.99,
      product_images: "https://cdn.test/mat.jpg",
      product_status: true,
      product_kind: "physical",
      ships_globally: true,
      shipping_countries: null,
      sku: "PYM-1",
    });
    expect(Object.keys(payload)).not.toEqual(expect.arrayContaining(["short_description", "brand", "tags"]));

    expect(attributes.updateDynamicAttribute).toHaveBeenCalledWith("attr-1", expect.objectContaining({
      attribute_name: "Color",
      attribute_value: "Green",
      attribute_type: "text",
    }));
    expect(nav.push).toHaveBeenCalledWith("/products");
  });

  it("surfaces backend country validation without resetting hydrated product fields", async () => {
    service.updateProduct.mockRejectedValueOnce(new Error("Unknown countries: ZZ"));
    await renderScreen();

    await act(async () => {
      buttonByText("Save Changes").click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Unknown countries: ZZ");
    expect((container.querySelector("input") as HTMLInputElement).value).toBe("Yoga Mat");
  });
});
