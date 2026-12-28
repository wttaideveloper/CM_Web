import { afterEach, describe, expect, it } from "vitest";
import {
  clearProductCreateDraft,
  getProductCreateDraft,
  saveProductCreateDraft,
  type ProductCreateDraftInput,
} from "./product-create-draft-memory";

const draftKey = "tenant-legacy:enterprise-legacy";

function legacyDraft(): ProductCreateDraftInput {
  return {
    activeTab: "Product Info",
    enterpriseId: "enterprise-legacy",
    productName: "Legacy product",
    productDescription: "A draft created before shipping options existed.",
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
}

afterEach(() => {
  clearProductCreateDraft(draftKey);
});

describe("product create draft memory", () => {
  it("restores drafts missing shipping fields with safe defaults", () => {
    saveProductCreateDraft(draftKey, legacyDraft());

    expect(getProductCreateDraft(draftKey)).toMatchObject({
      productKind: "physical",
      shipsGlobally: true,
      shippingCountries: [],
    });
  });

  it("normalizes malformed shipping fields when saving and restoring a draft", () => {
    const malformedDraft = {
      ...legacyDraft(),
      productKind: "invalid",
      shipsGlobally: "yes",
      shippingCountries: {},
    } as unknown as ProductCreateDraftInput;

    expect(() => saveProductCreateDraft(draftKey, malformedDraft)).not.toThrow();

    expect(getProductCreateDraft(draftKey)).toMatchObject({
      productKind: "physical",
      shipsGlobally: true,
      shippingCountries: [],
    });
  });
});
