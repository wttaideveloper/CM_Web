import { describe, expect, it } from "vitest";
import { normalizeProductShipping, validateProductShipping } from "./product-shipping";

describe("product shipping contract", () => {
  it("defaults legacy products to physical and global shipping", () => {
    expect(normalizeProductShipping({})).toEqual({
      product_kind: "physical",
      ships_globally: true,
      shipping_countries: null,
    });
  });

  it("hydrates a legacy country list as restricted physical shipping", () => {
    expect(normalizeProductShipping({ shipping_countries: ["IN", "US"] })).toEqual({
      product_kind: "physical",
      ships_globally: false,
      shipping_countries: ["IN", "US"],
    });
  });

  it("preserves restricted availability for digital products", () => {
    expect(normalizeProductShipping({
      product_kind: "digital",
      ships_globally: false,
      shipping_countries: ["IN", "US"],
    })).toEqual({
      product_kind: "digital",
      ships_globally: false,
      shipping_countries: ["IN", "US"],
    });
    expect(validateProductShipping("digital", false, [])).toEqual({
      valid: false,
      error: "shippingCountriesRequired",
    });
    expect(validateProductShipping("digital", false, ["IN", "US"])).toEqual({
      valid: true,
      fields: {
        product_kind: "digital",
        ships_globally: false,
        shipping_countries: ["IN", "US"],
      },
    });
    expect(validateProductShipping("digital", true, ["IN"])).toEqual({
      valid: true,
      fields: {
        product_kind: "digital",
        ships_globally: true,
        shipping_countries: null,
      },
    });
  });

  it("omits country lists for global physical products", () => {
    expect(validateProductShipping("physical", true, ["IN"])).toEqual({
      valid: true,
      fields: {
        product_kind: "physical",
        ships_globally: true,
        shipping_countries: null,
      },
    });
  });

  it("requires uppercase known country codes for restricted physical products", () => {
    expect(validateProductShipping("physical", false, [])).toEqual({
      valid: false,
      error: "shippingCountriesRequired",
    });
    expect(validateProductShipping("physical", false, ["in"])).toEqual({
      valid: false,
      error: "Unknown countries: in",
    });
    expect(validateProductShipping("physical", false, ["IN", "US", "IN"])).toEqual({
      valid: true,
      fields: {
        product_kind: "physical",
        ships_globally: false,
        shipping_countries: ["IN", "US"],
      },
    });
  });

  it("accepts backend catalog country codes alongside the static fallback", () => {
    expect(validateProductShipping("physical", false, ["AQ"], ["AQ"])).toEqual({
      valid: true,
      fields: {
        product_kind: "physical",
        ships_globally: false,
        shipping_countries: ["AQ"],
      },
    });
  });
});
