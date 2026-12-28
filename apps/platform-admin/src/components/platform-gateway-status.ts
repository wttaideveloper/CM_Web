import type { GatewayProviderStatus, GatewayStatus } from "@ihp/commerce";

/** Backend-normalized provider fields that are safe to render. */
export type GatewayProviderView = {
  id: string;
  isPlatformDefault: boolean | null;
  isConfigured: boolean | null;
  mode: string | null;
  assignedBusinesses: number | null;
  webhookVerificationConfigured: boolean | null;
  publishableKeySet: boolean | null;
  webhookUrl: string | null;
  webhookEvents: readonly string[];
};

/** Backend-normalized gateway status fields that are safe to render. */
export type GatewayStatusView = {
  activeGateway: string | null;
  activeMode: string | null;
  editable: boolean | null;
  baseCurrency: string | null;
  providers: readonly GatewayProviderView[];
  warnings: readonly GatewayWarningKey[];
};

export type GatewayWarningKey =
  | "testGatewayActive"
  | "testGatewayProduction"
  | "providerSetupIncomplete"
  | "webhookVerificationMissing"
  | "checkoutSetupIncomplete"
  | "bankPaymentSetupIncomplete"
  | "savedPaymentMethodsDisabled"
  | "bankEnvironmentMismatch"
  | "liveModeMismatch"
  | "testModeMismatch"
  | "webhookAddressIncomplete"
  | "exchangeRatesUnavailable"
  | "taxRulesUnavailable"
  | "generalSetupReview";

function displayText(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

/** Replaces technical setup warnings with user-facing guidance. */
export function mapGatewayWarningToKey(warning: string): GatewayWarningKey {
  const normalized = warning.toLowerCase();
  if (normalized.includes("test gateway is active")) {
    return normalized.includes("production") ? "testGatewayProduction" : "testGatewayActive";
  }
  if (normalized.includes("selected but not set up") || normalized.includes("selected but its keys")) {
    return "providerSetupIncomplete";
  }
  if (normalized.includes("has no webhook") || normalized.includes("webhook secret")) {
    return "webhookVerificationMissing";
  }
  if (normalized.includes("publishable key")) return "checkoutSetupIncomplete";
  if (normalized.includes("plaid_country_codes") || normalized.includes("plaid is selected")) {
    return "bankPaymentSetupIncomplete";
  }
  if (normalized.includes("saved payment methods")) return "savedPaymentMethodsDisabled";
  if (normalized.includes("plaid_environment")) return "bankEnvironmentMismatch";
  if (normalized.includes("live key")) return "liveModeMismatch";
  if (normalized.includes("test key")) return "testModeMismatch";
  if (normalized.includes("public_api_base_url")) return "webhookAddressIncomplete";
  if (normalized.includes("exchange rates")) return "exchangeRatesUnavailable";
  if (normalized.includes("tax rules")) return "taxRulesUnavailable";
  return "generalSetupReview";
}

/** Returns the localized label key for a known payment provider without rendering a raw provider label. */
export function getGatewayProviderNameKey(providerId: string):
  | "gateway.providers.stripe"
  | "gateway.providers.razorpay"
  | "gateway.providers.paypal"
  | "gateway.providers.plaid"
  | "gateway.providers.test"
  | "gateway.otherProvider" {
  switch (providerId) {
    case "stripe": return "gateway.providers.stripe";
    case "razorpay": return "gateway.providers.razorpay";
    case "paypal": return "gateway.providers.paypal";
    case "plaid": return "gateway.providers.plaid";
    case "test": return "gateway.providers.test";
    default: return "gateway.otherProvider";
  }
}

/** Returns whether a webhook endpoint is an absolute HTTP(S) URL that a provider dashboard can accept. */
export function isAbsoluteHttpUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function mapProvider(provider: GatewayProviderStatus, assignedBusinesses: Readonly<Record<string, number>> | null | undefined): GatewayProviderView {
  const assignmentCount = assignedBusinesses?.[provider.provider];
  return {
    id: provider.provider,
    isPlatformDefault: provider.active ?? null,
    isConfigured: provider.configured ?? null,
    mode: displayText(provider.mode),
    assignedBusinesses: typeof assignmentCount === "number" && Number.isFinite(assignmentCount) ? assignmentCount : null,
    webhookVerificationConfigured: provider.webhook_secret_set ?? null,
    publishableKeySet: provider.publishable_key_set ?? null,
    webhookUrl: displayText(provider.webhook_url),
    webhookEvents: provider.webhook_events?.filter((event) => Boolean(event.trim())) ?? [],
  };
}

/** Converts the optional backend gateway response into a secret-safe display model. */
export function mapGatewayStatus(status: GatewayStatus): GatewayStatusView {
  return {
    activeGateway: displayText(status.active_gateway),
    activeMode: displayText(status.active_mode),
    editable: status.editable ?? null,
    baseCurrency: displayText(status.base_currency),
    providers: status.providers?.map((provider) => mapProvider(provider, status.assigned_businesses)) ?? [],
    warnings: status.warnings?.filter((warning) => Boolean(warning.trim())).map(mapGatewayWarningToKey) ?? [],
  };
}
