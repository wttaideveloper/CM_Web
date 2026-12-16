const POSITIVE_DECIMAL_AMOUNT = /^(?=.*[1-9])\d+(?:\.\d+)?$/;

const ERROR_MESSAGE_KEYS: Readonly<Record<string, string>> = {
  invalid_tax_class: "taxTest.errors.invalidTaxClass",
  tax_class_missing: "taxTest.errors.taxClassMissing",
  tax_code_missing: "taxTest.errors.taxCodeMissing",
  stripe_key_missing: "taxTest.errors.providerNotReady",
  stripe_mode_mismatch: "taxTest.errors.modeMismatch",
  unsupported_tax_country: "taxTest.errors.unsupportedCountry",
  tax_calculation_unavailable: "taxTest.errors.calculationUnavailable",
};

/** Validates a positive decimal amount without converting or rounding the string. */
export function isPositiveTaxTestAmount(value: string): boolean {
  return POSITIVE_DECIMAL_AMOUNT.test(value.trim());
}

/** Maps an API test failure to safe, user-facing copy without exposing provider messages. */
export function getTaxTestErrorMessageKey(error: unknown): string {
  if (typeof error === "string") return ERROR_MESSAGE_KEYS[error] ?? "taxTest.requestFailed";
  if (!error || typeof error !== "object" || Array.isArray(error)) return "taxTest.requestFailed";
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  return ERROR_MESSAGE_KEYS[code] ?? "taxTest.requestFailed";
}

/** Maps backend warning identifiers to general, user-friendly feedback. */
export function getTaxTestWarningMessageKey(warning: string): string {
  if (warning.startsWith("tax_fallback_used:")) return "taxTest.warnings.fallbackUsed";
  if (warning.startsWith("tax_class_unmapped:")) return "taxTest.warnings.classNeedsReview";
  if (warning.startsWith("stripe_not_collecting_")) return "taxTest.warnings.locationNotCovered";
  return "taxTest.warnings.reviewSetup";
}
