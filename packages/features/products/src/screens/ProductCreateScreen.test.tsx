// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const query = vi.hoisted(() => ({ useQuery: vi.fn() }));
const service = vi.hoisted(() => ({ createProduct: vi.fn(), uploadProductMedia: vi.fn() }));
const attributes = vi.hoisted(() => ({ createDynamicAttribute: vi.fn() }));
const commerce = vi.hoisted(() => ({ getTaxClasses: vi.fn(), listCurrencies: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@tanstack/react-query", () => query);
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@ihp/commerce", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ihp/commerce")>()),
  ...commerce,
}));
vi.mock("@ihp/attributes", () => attributes);
vi.mock("@ihp/enterprises", () => ({ getEnterprises: vi.fn(), getEnterpriseLocations: vi.fn() }));
vi.mock("../services/product.service", () => service);

import ProductCreateScreen from "./ProductCreateScreen";
import {
  clearProductCreateDraft,
  saveProductCreateDraft,
  type ProductCreateDraftInput,
} from "../product-create-draft-memory";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  clearProductCreateDraft("tenant-1:ent-1");
  service.createProduct.mockReset();
  query.useQuery.mockImplementation(({ queryKey }: { queryKey: readonly unknown[] }) => ({
    data: queryKey[0] === "product-currencies" ? { items: [{ code: "USD", is_active: true }] } : undefined,
  }));
  service.createProduct.mockResolvedValue({ id: "new-1" });
  service.uploadProductMedia.mockResolvedValue({ url: "https://cdn.test/image.jpg", name: "image.jpg" });
  attributes.createDynamicAttribute.mockResolvedValue({ id: "attribute-1" });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function setValue(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function setSelectValue(element: HTMLSelectElement, value: string): void {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set?.call(element, value);
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function byPlaceholder<T extends HTMLElement>(selector: string, placeholder: string): T {
  const element = container.querySelector<T>(`${selector}[placeholder="${placeholder}"]`);
  if (!element) throw new Error(`Missing ${selector} with placeholder: ${placeholder}`);
  return element;
}

function buttonByText(label: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find((candidate) => candidate.textContent?.trim() === label);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`Missing button: ${label}`);
  return button;
}

async function renderScreen(legacyDraft?: ProductCreateDraftInput) {
  if (legacyDraft) saveProductCreateDraft("tenant-1:ent-1", legacyDraft);
  await act(async () => {
    root.render(createElement(ProductCreateScreen, {
      mode: "enterprise-admin",
      enterpriseId: "ent-1",
      enterpriseName: "Acme Supplies",
      tenantId: "tenant-1",
      enterprisesLoader: async () => [],
      enterpriseLocationsLoader: async () => [],
    }));
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("ProductCreateScreen", () => {
  it("initializes shipping controls safely from a legacy draft", async () => {
    const legacyDraft: ProductCreateDraftInput = {
      activeTab: "Product Info",
      enterpriseId: "ent-1",
      productName: "Legacy product",
      productDescription: "A draft without shipping properties.",
      productCategory: "Medical supplies",
      productPrice: "12.00",
      productImages: "",
      locationId: "",
      providerUserId: "",
      providerName: "",
      sku: "",
      barcodeUpc: "",
      weight: "",
      dimensions: "",
      salePrice: "",
      costPrice: "",
      taxClass: "",
      stockQuantity: "",
      lowStockAlertThreshold: "",
      stockManagement: "",
      currency: "",
      publishStatus: "",
      customAttributes: [],
    };

    await renderScreen(legacyDraft);

    const productType = container.querySelector<HTMLSelectElement>(
      'select[aria-label="shipping.productType"]',
    );
    const shippingFieldset = container.querySelector("fieldset");
    const globalShipping = shippingFieldset?.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    );
    expect(productType?.value).toBe("physical");
    expect(globalShipping?.checked).toBe(true);
    expect(
      shippingFieldset?.querySelector('input[type="search"][aria-label="shipping.searchCountries"]'),
    ).toBeNull();
  });

  it("blocks draft saves until every required field is present", async () => {
    await renderScreen();
    act(() => buttonByText("Save Draft").click());

    expect(container.textContent).toContain("Complete the required product details before saving this draft.");
    expect(service.createProduct).not.toHaveBeenCalled();
  });

  it("submits only the supported product fields when saving a draft", async () => {
    await renderScreen();

    act(() => setValue(byPlaceholder<HTMLInputElement>("input", "Premium Yoga Mat"), "  Yoga Mat  "));
    act(() => setValue(
      byPlaceholder<HTMLTextAreaElement>("textarea", "Describe product benefits, materials, and use cases."),
      "  A grippy mat.  ",
    ));
    act(() => buttonByText("Pricing").click());
    act(() => setValue(byPlaceholder<HTMLInputElement>("input", "89.99"), "49.99"));

    await act(async () => {
      buttonByText("Save Draft").click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(service.createProduct).toHaveBeenCalledTimes(1);
    const payload = service.createProduct.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(Object.keys(payload)).toEqual([
      "tenant_id",
      "enterprise_id",
      "product_name",
      "product_description",
      "product_category",
      "product_price",
      "product_images",
      "product_status",
      "product_kind",
      "ships_globally",
      "shipping_countries",
      "publish_status",
    ]);
    expect(payload).toMatchObject({
      tenant_id: "tenant-1",
      enterprise_id: "ent-1",
      product_name: "Yoga Mat",
      product_description: "A grippy mat.",
      product_category: "Equipment",
      product_price: 49.99,
      product_images: "",
      product_status: true,
      product_kind: "physical",
      ships_globally: true,
      shipping_countries: null,
      publish_status: "draft",
    });
    expect(nav.push).toHaveBeenCalledWith("/admin/products");
  });

  it("submits digital products without shipping restrictions", async () => {
    await renderScreen();
    const type = container.querySelector<HTMLSelectElement>('select[aria-label="shipping.productType"]');
    expect(type).toBeInstanceOf(HTMLSelectElement);
    act(() => setSelectValue(type as HTMLSelectElement, "digital"));
    act(() => setValue(byPlaceholder<HTMLInputElement>("input", "Premium Yoga Mat"), "Digital guide"));
    act(() => setValue(
      byPlaceholder<HTMLTextAreaElement>("textarea", "Describe product benefits, materials, and use cases."),
      "Downloadable guide.",
    ));
    act(() => buttonByText("Pricing").click());
    act(() => setValue(byPlaceholder<HTMLInputElement>("input", "89.99"), "10"));

    await act(async () => {
      buttonByText("Save Draft").click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(service.createProduct.mock.calls[0]?.[0]).toMatchObject({
      product_kind: "digital",
      ships_globally: true,
      shipping_countries: null,
    });
  });

  it("shows unknown-country validation without clearing entered product details", async () => {
    service.createProduct.mockRejectedValueOnce(new Error("Unknown countries: ZZ"));
    await renderScreen();
    act(() => setValue(byPlaceholder<HTMLInputElement>("input", "Premium Yoga Mat"), "Yoga Mat"));
    act(() => setValue(
      byPlaceholder<HTMLTextAreaElement>("textarea", "Describe product benefits, materials, and use cases."),
      "A grippy mat.",
    ));
    act(() => buttonByText("Pricing").click());
    act(() => setValue(byPlaceholder<HTMLInputElement>("input", "89.99"), "49.99"));

    await act(async () => {
      buttonByText("Save Draft").click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Unknown countries: ZZ");
    act(() => buttonByText("Product Info").click());
    expect(byPlaceholder<HTMLInputElement>("input", "Premium Yoga Mat").value).toBe("Yoga Mat");
  });
});
