import { CommerceApiError } from "./commerce-response";

export type PaymentCheckoutErrorKey =
  | "quoteExpired"
  | "quoteInvalidated"
  | "shippingCountryRequired"
  | "productNotShippable"
  | "ratesUnavailable"
  | "billingAddressIncomplete"
  | "unsupportedTaxCountry"
  | "taxClassMissing"
  | "taxCalculationUnavailable"
  | "checkoutExchangeRateUnavailable"
  | "paymentRequestInvalid"
  | "paymentUnavailable";

/** Maps documented Payment error codes and HTTP statuses to stable UI categories. */
export function mapPaymentCheckoutError(error: unknown): PaymentCheckoutErrorKey {
  if (!(error instanceof CommerceApiError)) return "paymentRequestInvalid";
  const code = error.errorDetail?.code?.toLowerCase() ?? "";
  if (error.status === 409 && code === "quote_expired") return "quoteExpired";
  if (error.status === 409 && code === "quote_invalidated") return "quoteInvalidated";
  if (code === "shipping_country_required") return "shippingCountryRequired";
  if (code === "product_not_shippable") return "productNotShippable";
  if (error.status === 503 && code === "rates_unavailable") return "ratesUnavailable";
  if (code === "unsupported_tax_country") return "unsupportedTaxCountry";
  if (code === "tax_class_missing") return "taxClassMissing";
  if (error.status === 503 && code === "tax_calculation_unavailable") return "taxCalculationUnavailable";
  if (error.status === 503 && code === "") return "checkoutExchangeRateUnavailable";
  if (error.status === 422) return "billingAddressIncomplete";
  if (error.status >= 500) return "paymentUnavailable";
  return "paymentRequestInvalid";
}
