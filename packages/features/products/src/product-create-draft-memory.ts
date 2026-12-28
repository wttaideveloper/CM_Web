import type { ProductMode } from "./types/product-screen-config.types";
import type { ProductKind } from "./types/product.types";

/** Local form values retained for navigation recovery during the current app session. */
export interface ProductCreateDraft {
  activeTab: string;
  enterpriseId: string;
  productName: string;
  productDescription: string;
  productCategory: string;
  productPrice: string;
  productImages: string;
  locationId: string;
  providerUserId: string;
  providerName: string;
  sku: string;
  barcodeUpc: string;
  weight: string;
  dimensions: string;
  salePrice: string;
  costPrice: string;
  taxClass: string;
  stockQuantity: string;
  lowStockAlertThreshold: string;
  stockManagement: string;
  currency: string;
  publishStatus: string;
  productKind: ProductKind;
  shipsGlobally: boolean;
  shippingCountries: string[];
  customAttributes: Array<{
    id: string;
    attribute_name: string;
    attribute_value: string;
    attribute_type: string;
  }>;
}

/** Accepts an in-memory draft written before shipping fields were added. */
export type ProductCreateDraftInput = Omit<
  ProductCreateDraft,
  "productKind" | "shipsGlobally" | "shippingCountries"
> &
  Partial<Pick<ProductCreateDraft, "productKind" | "shipsGlobally" | "shippingCountries">>;

const productCreateDrafts = new Map<string, ProductCreateDraftInput>();

function normalizeDraftShippingFields(
  draft: ProductCreateDraftInput,
): Pick<ProductCreateDraft, "productKind" | "shipsGlobally" | "shippingCountries"> {
  const productKind =
    draft.productKind === "digital" || draft.productKind === "physical"
      ? draft.productKind
      : "physical";
  const countries: unknown[] = Array.isArray(draft.shippingCountries)
    ? draft.shippingCountries
    : [];
  return {
    productKind,
    shipsGlobally:
      typeof draft.shipsGlobally === "boolean" ? draft.shipsGlobally : true,
    shippingCountries: countries.filter(
      (country): country is string => typeof country === "string",
    ),
  };
}

/** Returns a tenant-scoped in-memory key for an Enterprise Admin's unfinished product form. */
export function productCreateDraftKey(mode: ProductMode, tenantId?: string, enterpriseId?: string): string | null {
  if (mode !== "enterprise-admin" || !tenantId?.trim() || !enterpriseId?.trim()) return null;
  return `${tenantId.trim()}:${enterpriseId.trim()}`;
}

/** Reads a copy of an unfinished product form without exposing the stored mutable object. */
export function getProductCreateDraft(key: string): ProductCreateDraft | null {
  const draft = productCreateDrafts.get(key);
  return draft
    ? {
        ...draft,
        ...normalizeDraftShippingFields(draft),
        customAttributes: draft.customAttributes.map((attribute) => ({ ...attribute })),
      }
    : null;
}

/** Keeps an unfinished product form available while navigating within the current app session. */
export function saveProductCreateDraft(key: string, draft: ProductCreateDraftInput): void {
  productCreateDrafts.set(key, {
    ...draft,
    ...normalizeDraftShippingFields(draft),
    customAttributes: draft.customAttributes.map((attribute) => ({ ...attribute })),
  });
}

/** Removes the in-memory product draft after a successful create or explicit reset. */
export function clearProductCreateDraft(key: string): void {
  productCreateDrafts.delete(key);
}
