import { describe, expect, it } from "vitest";
import { CommerceApiError } from "./commerce-response";
import { mapPaymentCheckoutError } from "./payment-errors";

describe("payment checkout error mapping", () => {
  it("maps quote invalidation and expiration", () => {
    expect(mapPaymentCheckoutError(new CommerceApiError(409, "Expired", { code: "quote_expired" }))).toBe("quoteExpired");
    expect(mapPaymentCheckoutError(new CommerceApiError(409, "Changed", { code: "quote_invalidated" }))).toBe("quoteInvalidated");
  });

  it("maps shipping, rates and address validation errors", () => {
    expect(mapPaymentCheckoutError(new CommerceApiError(422, "Country required", { code: "SHIPPING_COUNTRY_REQUIRED" }))).toBe("shippingCountryRequired");
    expect(mapPaymentCheckoutError(new CommerceApiError(422, "Not shippable", { code: "PRODUCT_NOT_SHIPPABLE" }))).toBe("productNotShippable");
    expect(mapPaymentCheckoutError(new CommerceApiError(503, "Rates unavailable", { code: "RATES_UNAVAILABLE", missing: ["AED"] }))).toBe("ratesUnavailable");
    expect(mapPaymentCheckoutError(new CommerceApiError(422, "Billing incomplete"))).toBe("billingAddressIncomplete");
  });

  it("maps tax and plain-text checkout exchange-rate errors", () => {
    expect(mapPaymentCheckoutError(new CommerceApiError(422, "Unsupported", { code: "unsupported_tax_country" }))).toBe("unsupportedTaxCountry");
    expect(mapPaymentCheckoutError(new CommerceApiError(422, "Missing", { code: "tax_class_missing" }))).toBe("taxClassMissing");
    expect(mapPaymentCheckoutError(new CommerceApiError(503, "Tax unavailable", { code: "tax_calculation_unavailable" }))).toBe("taxCalculationUnavailable");
    expect(mapPaymentCheckoutError(new CommerceApiError(503, "The exchange rate is out of date"))).toBe("checkoutExchangeRateUnavailable");
  });
});
