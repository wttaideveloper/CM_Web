import { describe, expect, it } from "vitest";

import {
  getTaxTestErrorMessageKey,
  getTaxTestWarningMessageKey,
  isPositiveTaxTestAmount,
} from "./platform-tax-test";

describe("platform tax test helpers", () => {
  it("accepts only positive decimal strings without converting them", () => {
    expect(isPositiveTaxTestAmount("100.00")).toBe(true);
    expect(isPositiveTaxTestAmount("0.01")).toBe(true);
    expect(isPositiveTaxTestAmount("0")).toBe(false);
    expect(isPositiveTaxTestAmount("0.000")).toBe(false);
    expect(isPositiveTaxTestAmount("-1.00")).toBe(false);
    expect(isPositiveTaxTestAmount("1e2")).toBe(false);
  });

  it("maps provider errors to safe user-facing message keys", () => {
    expect(getTaxTestErrorMessageKey({ code: "tax_code_missing", provider_message: "private details" })).toBe("taxTest.errors.taxCodeMissing");
    expect(getTaxTestErrorMessageKey({ message: "provider stack trace" })).toBe("taxTest.requestFailed");
    expect(getTaxTestErrorMessageKey("stripe_key_missing")).toBe("taxTest.errors.providerNotReady");
  });

  it("maps backend warning identifiers without returning their raw text", () => {
    expect(getTaxTestWarningMessageKey("tax_fallback_used:tax_code_missing")).toBe("taxTest.warnings.fallbackUsed");
    expect(getTaxTestWarningMessageKey("stripe_not_collecting_US")).toBe("taxTest.warnings.locationNotCovered");
    expect(getTaxTestWarningMessageKey("unknown_warning")).toBe("taxTest.warnings.reviewSetup");
  });
});
