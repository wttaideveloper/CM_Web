export const ENTERPRISE_SETTINGS_TABS = ["general", "calendar", "meetings", "tax-currency"] as const;

export type EnterpriseSettingsTab = (typeof ENTERPRISE_SETTINGS_TABS)[number];

export function getEnterpriseSettingsTab(value: string | null | undefined, taxCurrencyAvailable = false): EnterpriseSettingsTab {
  if (value === "calendar" || value === "meetings") return value;
  if (value === "tax-currency" && taxCurrencyAvailable) return value;
  return "general";
}

export function buildEnterpriseSettingsTabPath(pathname: string, currentSearch: string, tab: EnterpriseSettingsTab): string {
  const params = new URLSearchParams(currentSearch);
  if (tab === "general") params.delete("tab");
  else params.set("tab", tab);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
