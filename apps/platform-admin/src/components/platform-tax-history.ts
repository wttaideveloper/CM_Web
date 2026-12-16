import { TAX_RULE_TAX_TYPES } from "./platform-tax-rule-editor";

const COMPONENT_TAX_TYPES = ["CGST", "SGST", "IGST"] as const;

/** Builds known tax-type choices while preserving support for custom values in the history filter. */
export function getTaxHistoryTaxTypeOptions(translate: (key: string) => string): readonly { value: string; label: string }[] {
  return [
    ...TAX_RULE_TAX_TYPES.map((value) => ({ value, label: translate(`taxHistory.taxTypes.${value}`) })),
    ...COMPONENT_TAX_TYPES.map((value) => ({ value, label: translate(`taxHistory.taxTypes.${value}`) })),
  ];
}
