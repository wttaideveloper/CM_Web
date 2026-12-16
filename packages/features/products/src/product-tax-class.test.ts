import { describe, it, expect } from "vitest";

import { buildProductTaxClassPayload, getProductTaxClassOptions, normalizeProductTaxClass } from "./product-tax-class.ts";

describe("Product tax class", () => {
  it("uses only tax classes returned by the backend", () => {
    const options = getProductTaxClassOptions([
      { code: "standard_product", name: "Standard product" },
      { code: "reduced_product", name: "Reduced product" },
    ]);
    expect(options).toEqual([
      { value: "standard_product", label: "Standard product" },
      { value: "reduced_product", label: "Reduced product" },
    ]);
  });

  it("preserves an existing class when it is no longer in the backend catalog without exposing its identifier", () => {
    const currentValue = normalizeProductTaxClass(" enterprise_special ");
    const options = getProductTaxClassOptions([], currentValue, "Previously selected class unavailable");

    expect(currentValue).toBe("enterprise_special");
    expect(options.at(-1)).toEqual({ value: "enterprise_special", label: "Previously selected class unavailable" });
    expect(options.filter(({ value }) => value === "enterprise_special").length).toBe(1);
  });

  it("tax-class payload preserves the selected backend value and omits blank values", () => {
    expect(buildProductTaxClassPayload(" enterprise_special ")).toEqual({ tax_class: "enterprise_special" });
    expect(buildProductTaxClassPayload("")).toEqual({});
    expect(buildProductTaxClassPayload(null)).toEqual({});
  });
});