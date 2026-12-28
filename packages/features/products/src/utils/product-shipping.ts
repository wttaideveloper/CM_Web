import { getCountryJurisdictionOptions } from "@ihp/enterprises/jurisdiction-options";
import type { ProductDto, ProductKind } from "../types/product.types";

const COUNTRY_CODES = new Set(getCountryJurisdictionOptions().map(({ value }) => value));

export interface ProductShippingFields {
  product_kind: ProductKind;
  ships_globally: boolean;
  shipping_countries: string[] | null;
}

export function isProductKind(value: unknown): value is ProductKind {
  return value === "digital" || value === "physical";
}

/** Normalizes the shared availability fields for both physical and digital products. */
export function normalizeProductShipping(product: Partial<ProductDto>): ProductShippingFields {
  const productKind = isProductKind(product.product_kind) ? product.product_kind : "physical";
  const countries = Array.isArray(product.shipping_countries)
    ? product.shipping_countries.filter(
        (country): country is string =>
          typeof country === "string" && COUNTRY_CODES.has(country),
      )
    : [];
  const shipsGlobally =
    typeof product.ships_globally === "boolean"
      ? product.ships_globally
      : countries.length === 0;

  return {
    product_kind: productKind,
    ships_globally: shipsGlobally,
    shipping_countries: shipsGlobally ? null : [...new Set(countries)].sort(),
  };
}

export type ProductShippingValidation =
  | { valid: true; fields: ProductShippingFields }
  | { valid: false; error: "shippingCountriesRequired" | string };

/** Validates and builds the shared availability payload for either product kind. */
export function validateProductShipping(
  productKind: ProductKind,
  shipsGlobally: boolean,
  shippingCountries: readonly string[],
  allowedCountryCodes?: readonly string[],
): ProductShippingValidation {
  if (shipsGlobally) {
    return {
      valid: true,
      fields: {
        product_kind: productKind,
        ships_globally: true,
        shipping_countries: null,
      },
    };
  }

  const allowedCodes = new Set([
    ...COUNTRY_CODES,
    ...(allowedCountryCodes ?? []).map((country) => country.toUpperCase()),
  ]);
  const unknownCountries = shippingCountries.filter(
    (country) => !/^[A-Z]{2}$/.test(country) || !allowedCodes.has(country),
  );
  if (unknownCountries.length > 0) {
    return { valid: false, error: `Unknown countries: ${[...new Set(unknownCountries)].join(", ")}` };
  }

  const countries = [...new Set(shippingCountries)].sort();
  if (countries.length === 0) {
    return { valid: false, error: "shippingCountriesRequired" };
  }

  return {
    valid: true,
    fields: {
      product_kind: productKind,
      ships_globally: false,
      shipping_countries: countries,
    },
  };
}
