import type { TaxClassOption } from "@ihp/commerce";
import type { UpdateProductPayload } from "./types/product.types";

/** Select option for a backend tax-class identifier. */
export interface ProductTaxClassOption {
  value: string;
  label: string;
}

/** Preserves an existing class identifier exactly apart from surrounding whitespace. */
export function normalizeProductTaxClass(value?: string | null): string {
  return value?.trim() ?? "";
}

/**
 * Returns only backend catalog values and preserves an existing selection if
 * the catalog no longer contains it.
 */
export function getProductTaxClassOptions(
  taxClasses: readonly TaxClassOption[],
  currentValue?: string | null,
  unavailableLabel = "Previously selected class unavailable",
): ProductTaxClassOption[] {
  const options: ProductTaxClassOption[] = taxClasses.map(({ code, name }) => ({ value: code, label: name }));
  const normalizedValue = normalizeProductTaxClass(currentValue);

  if (normalizedValue && !options.some((option) => option.value === normalizedValue)) {
    options.push({ value: normalizedValue, label: unavailableLabel });
  }

  return options;
}

/** Preserves the existing optional Product tax_class request behavior, or clears to null on edit. */
export function buildProductTaxClassPayload(
  value?: string | null,
  includeEmptyAsNull = false,
): Pick<UpdateProductPayload, "tax_class"> {
  const normalizedValue = normalizeProductTaxClass(value);
  if (normalizedValue) return { tax_class: normalizedValue };
  return includeEmptyAsNull ? { tax_class: null } : {};
}
