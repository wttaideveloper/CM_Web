import type { SearchableSelectOption } from "./SearchableSelectField";

const CURRENCY_CODES = Intl.supportedValuesOf("currency");
const CURRENCY_NAMES = new Intl.DisplayNames(["en"], { type: "currency" });

export interface CurrencyMetadata {
  code: string;
  name: string;
  symbol: string;
  decimals: number;
}

/** Returns the browser's supported ISO currency codes with searchable names. */
export function getCurrencyReferenceOptions(currentValue = ""): SearchableSelectOption[] {
  const codes = currentValue && !CURRENCY_CODES.includes(currentValue)
    ? [...CURRENCY_CODES, currentValue]
    : CURRENCY_CODES;
  return codes.map((code) => ({
    value: code,
    label: `${code} — ${CURRENCY_NAMES.of(code) ?? code}`,
    keywords: [CURRENCY_NAMES.of(code) ?? code],
  }));
}

/** Resolves the name, symbol, and standard decimal precision for a selected currency. */
export function getCurrencyMetadata(code: string): CurrencyMetadata | null {
  if (!CURRENCY_CODES.includes(code)) return null;
  const formatter = new Intl.NumberFormat("en", { style: "currency", currency: code });
  const symbol = formatter.formatToParts(0).find((part) => part.type === "currency")?.value;
  return {
    code,
    name: CURRENCY_NAMES.of(code) ?? code,
    symbol: symbol ?? code,
    decimals: formatter.resolvedOptions().maximumFractionDigits ?? 2,
  };
}
