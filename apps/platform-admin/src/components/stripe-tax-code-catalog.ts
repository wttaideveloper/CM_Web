import type { TaxClassOption } from "@ihp/commerce";

export interface StripeTaxCategory {
  code: string;
  label: string;
  description: string;
}

/** Returns only Stripe codes already supplied by the backend tax-class response. */
export function mergeStripeTaxCategories(taxClasses: readonly TaxClassOption[]): StripeTaxCategory[] {
  const categories = new Map<string, StripeTaxCategory>();
  for (const taxClass of taxClasses) {
    const code = taxClass.stripe_tax_code ?? taxClass.stripe_code;
    if (!code || categories.has(code)) continue;
    categories.set(code, {
      code,
      label: taxClass.stripe_tax_code_name ?? taxClass.label ?? taxClass.name,
      description: "Tax category currently associated with this offering class.",
    });
  }
  return [...categories.values()];
}

/** Converts internal tax class identifiers into readable labels. */
export function friendlyTaxClassLabel(value: string): string {
  const normalized = value.trim().replace(/[_-]+/g, " ");
  if (!normalized) return "Unclassified offering";
  if (normalized.toLowerCase() === "reduced product") return "Reduced-rate Product";
  return normalized.replace(/\b\w/g, (character) => character.toUpperCase());
}

/** Converts module identifiers into readable labels. */
export function taxClassModuleLabel(value: string): string {
  return friendlyTaxClassLabel(value);
}
