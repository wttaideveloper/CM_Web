import type { CommerceRecord, TaxRuleResponse } from "@ihp/commerce";

/** Input fields used when creating a backend manual tax rule. */
export interface NewTaxRuleInput {
  taxType: string;
  name: string;
  country: string;
  state: string;
  rate: string;
  appliesTo: string;
  condition: string;
}

export interface EditableTaxRuleValues {
  name: string;
  rate: string;
  appliesTo: string;
  condition: string;
}

function normalizeTaxRuleRate(value: string): string {
  const [whole, fraction = ""] = value.trim().split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "") || "0";
  const normalizedFraction = fraction.replace(/0+$/, "");
  return normalizedFraction ? `${normalizedWhole}.${normalizedFraction}` : normalizedWhole;
}

/** Builds only backend-supported create fields and writes applicability as `applies_to`. */
export function buildNewTaxRulePayload(input: NewTaxRuleInput): CommerceRecord {
  return {
    tax_type: input.taxType.trim().toLowerCase(),
    name: input.name.trim(),
    country: input.country.trim().toUpperCase(),
    state: input.state.trim() || null,
    rate: input.rate.trim(),
    applies_to: input.appliesTo,
    condition: input.condition,
  };
}

/** Builds the editable fields accepted by the tax-rule update schema. */
export function buildTaxRuleUpdatePayload(input: EditableTaxRuleValues, current: TaxRuleResponse): CommerceRecord {
  const name = input.name.trim();
  const rate = input.rate.trim();
  const appliesTo = input.appliesTo.trim();
  const condition = input.condition.trim();
  return {
    ...(name !== current.name ? { name } : {}),
    ...(normalizeTaxRuleRate(rate) !== normalizeTaxRuleRate(current.rate) ? { rate } : {}),
    ...(appliesTo !== current.applies_to ? { applies_to: appliesTo } : {}),
    ...(condition !== current.condition ? { condition } : {}),
  };
}
