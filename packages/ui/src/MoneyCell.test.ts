import { describe, expect, it } from "vitest";

import { formatMoneyCellValue } from "./MoneyCell";

describe("formatMoneyCellValue", () => {
  it("uses the currency's standard minor-unit precision", () => {
    expect(formatMoneyCellValue("1234.5", "JPY", "en-US")).toBe("1,235 JPY");
    expect(formatMoneyCellValue("12.3456", "KWD", "en-US")).toBe("12.346 KWD");
  });

  it("keeps large decimal strings exact while grouping and rounding", () => {
    expect(formatMoneyCellValue("9007199254740993.01", "USD", "en-US")).toBe("9,007,199,254,740,993.01 USD");
    expect(formatMoneyCellValue("-1234.5", "USD", "en-US")).toBe("-1,234.50 USD");
    expect(formatMoneyCellValue("12345678.9", "INR", "en-IN")).toBe("1,23,45,678.90 INR");
    expect(formatMoneyCellValue("1234.5", "EUR", "de-DE")).toBe("1.234,50 EUR");
  });

  it("returns null for missing or malformed money values", () => {
    expect(formatMoneyCellValue(null, "USD", "en-US")).toBeNull();
    expect(formatMoneyCellValue("not-money", "USD", "en-US")).toBeNull();
  });
});
