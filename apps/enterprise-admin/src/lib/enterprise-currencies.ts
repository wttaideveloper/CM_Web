import type { CurrencyResponse, EnterpriseCurrencySettings } from "@ihp/commerce";

export const ENTERPRISE_SUPPORTED_CURRENCY_QUERY_KEY = ["enterprise-commerce", "currencies", "supported"] as const;

/** Builds a tenant-scoped cache key for an enterprise's allowed currency settings. */
export function enterpriseCurrencySettingsQueryKey(tenantId: string | null, enterpriseId: string) {
  return ["enterprise-commerce", tenantId ?? "", enterpriseId, "currencies"] as const;
}

/** Returns currencies that are both active platform-wide and permitted for an enterprise. */
export function getEnterprisePlanCurrencies(
  currencies: readonly CurrencyResponse[],
  settings: EnterpriseCurrencySettings,
): readonly CurrencyResponse[] {
  const allowedCurrencies = settings.allowed_currencies;
  return currencies.filter(
    (currency) => currency.is_active && (!allowedCurrencies?.length || allowedCurrencies.includes(currency.code)),
  );
}

/** Rejects currency settings returned for a different Enterprise or tenant. */
export function assertEnterpriseCurrencyScope(
  settings: EnterpriseCurrencySettings,
  enterpriseId: string,
  tenantId: string,
): EnterpriseCurrencySettings {
  if (
    settings.enterprise_id.toLowerCase() !== enterpriseId.toLowerCase()
    || settings.tenant_id.toLowerCase() !== tenantId.toLowerCase()
  ) {
    throw new Error("Currency settings did not match the authenticated enterprise and tenant.");
  }
  return settings;
}
