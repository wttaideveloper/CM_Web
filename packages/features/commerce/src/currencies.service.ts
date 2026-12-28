import { commerceGet, commercePatch, commercePost, commercePut, type CommerceRequestOptions } from "./commerce-client";
import type { CommerceJsonValue, CommerceRecord } from "./common.types";
import type { CommerceCountryListResponse, CurrencyConversionResponse, CurrencyListResponse, EnterpriseCurrencySettings, EnterpriseCurrencySettingsUpdate, RateHistoryParams, RateHistoryResponse, RateListResponse } from "./currencies.types";

/** Converts an amount using the backend's active exchange-rate contract. */
export function convertCurrency(
  amount: string | number,
  fromCurrency: string,
  toCurrency: string,
  options?: CommerceRequestOptions,
): Promise<CurrencyConversionResponse> {
  return commerceGet<CurrencyConversionResponse>("/currencies/convert", {
    amount,
    from: fromCurrency,
    to: toCurrency,
  }, options);
}

/** Lists active platform-supported currencies. */
export function getSupportedCurrencies(options?: CommerceRequestOptions): Promise<CurrencyListResponse> {
  return commerceGet<CurrencyListResponse>("/currencies", {}, options);
}

/** Retrieves the public backend ISO 3166 shipping-country catalog. */
export function getCommerceCountries(options?: CommerceRequestOptions): Promise<CommerceCountryListResponse> {
  return commerceGet<CommerceCountryListResponse>("/commerce/countries", {}, options);
}

/** Alias for getSupportedCurrencies, used by Super Admin transaction filters. */
export const listCurrencies = getSupportedCurrencies;

/** Lists all currencies, including switched-off currencies, for Super Admin use. */
export function getAllCurrencies(options?: CommerceRequestOptions): Promise<CurrencyListResponse> {
  return commerceGet<CurrencyListResponse>("/currencies/admin/all", {}, options);
}

/** Retrieves the unconstrained JSON base-currency response published by the backend. */
export function getBaseCurrency(options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commerceGet<CommerceJsonValue>("/currencies/base", {}, options);
}

/** Retrieves current exchange rates, optionally filtered to one quote currency. */
export function getCurrentRates(quote?: string, options?: CommerceRequestOptions): Promise<RateListResponse> {
  return commerceGet<RateListResponse>("/currencies/rates", { quote }, options);
}

/** Retrieves paginated exchange-rate history with the documented filters. */
export function getRateHistory(params: RateHistoryParams = {}, options?: CommerceRequestOptions): Promise<RateHistoryResponse> {
  return commerceGet<RateHistoryResponse>("/currencies/rates/history", params, options);
}

/** Creates a new supported currency (Super Admin). */
export function createCurrency(payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, CommerceRecord>("/currencies", payload, options);
}

/** Updates or toggles an existing currency (Super Admin). */
export function updateCurrency(code: string, payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePatch<CommerceJsonValue, CommerceRecord>(`/currencies/${encodeURIComponent(code)}`, payload, options);
}

/** Creates a manual exchange-rate override (Super Admin). */
export function createRateOverride(payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, CommerceRecord>("/currencies/rates", payload, options);
}

/** Triggers a provider refresh of exchange rates (Super Admin). */
export function refreshRates(options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, CommerceRecord>("/currencies/rates/refresh", {}, options);
}

/** Changes the platform base currency (Super Admin). */
export function changeBaseCurrency(payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePut<CommerceJsonValue, CommerceRecord>("/currencies/base", payload, options);
}

/** Retrieves the exchange-rate provider configuration. */
export function getRateProvider(options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commerceGet<CommerceJsonValue>("/currencies/rate-provider", {}, options);
}

/** Updates the exchange-rate provider configuration. */
export function updateRateProvider(payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePut<CommerceJsonValue, CommerceRecord>("/currencies/rate-provider", payload, options);
}

/** Retrieves allowed selling/settlement currencies for an enterprise. */
export function getEnterpriseCurrencies(enterpriseId: string, options?: CommerceRequestOptions): Promise<EnterpriseCurrencySettings> {
  return commerceGet<EnterpriseCurrencySettings>(`/currencies/enterprises/${encodeURIComponent(enterpriseId)}`, {}, options);
}

/** Updates allowed selling/settlement currencies for an enterprise. */
export function updateEnterpriseCurrencies(enterpriseId: string, payload: EnterpriseCurrencySettingsUpdate, options?: CommerceRequestOptions): Promise<EnterpriseCurrencySettings> {
  return commercePut<EnterpriseCurrencySettings, EnterpriseCurrencySettingsUpdate>(`/currencies/enterprises/${encodeURIComponent(enterpriseId)}`, payload, options);
}
