import { CommerceApiError } from "@ihp/commerce";

/** Normalized Stripe connection response fields the UI can safely render. */
export interface StripeGatewayConnectionResponse {
  onboardingUrl: string | null;
  statusMessage: string | null;
}

/** Shared cache key for the authenticated Enterprise billing policy query. */
export const ENTERPRISE_BILLING_POLICY_QUERY_KEY = ["enterprise-commerce", "billing-policy"] as const;

export type StripeGatewayAction = "connect" | "refresh";
export type StripeGatewayErrorKey =
  | "stripeConnectPlatformNotEnabled"
  | "stripeGatewaySessionExpired"
  | "stripeGatewayPermissionDenied"
  | "stripeGatewayInvalidRequest"
  | "stripeGatewayUnavailable"
  | "stripeRefreshConnectionMissing"
  | "stripeConnectFailed"
  | "stripeRefreshFailed";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Validates a country code for Stripe Connect onboarding requests. */
export function validateStripeConnectCountry(value: string): { value: string } | { error: "invalid_country_code" } {
  const normalized = value.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) {
    return { error: "invalid_country_code" };
  }
  return { value: normalized };
}

/** Extracts a safe HTTPS onboarding URL and optional status message from a Stripe connect response. */
export function normalizeStripeGatewayConnectionResponse(value: unknown): StripeGatewayConnectionResponse {
  const record = isRecord(value) ? value : undefined;
  const rawUrl = asNonEmptyString(record?.onboarding_url) ?? asNonEmptyString(record?.url);
  const onboardingUrl = rawUrl && rawUrl.startsWith("https://") ? rawUrl : null;
  const statusMessage = asNonEmptyString(record?.message)
    ?? asNonEmptyString(record?.status)
    ?? asNonEmptyString(record?.detail);
  return { onboardingUrl, statusMessage };
}

/** Replaces raw provider/backend errors with safe, actionable localized message keys. */
export function getStripeGatewayErrorKey(error: unknown, action: StripeGatewayAction): StripeGatewayErrorKey {
  const failureKey = action === "connect" ? "stripeConnectFailed" : "stripeRefreshFailed";
  if (!(error instanceof CommerceApiError)) return failureKey;

  const message = error.message.toLowerCase();
  if (action === "connect" && (
    (message.includes("create new accounts") && message.includes("signed up for connect"))
    || message.includes("enable_connect")
  )) {
    return "stripeConnectPlatformNotEnabled";
  }
  if (error.status === 401) return "stripeGatewaySessionExpired";
  if (error.status === 403) return "stripeGatewayPermissionDenied";
  if (action === "refresh" && error.status === 404) return "stripeRefreshConnectionMissing";
  if (error.status === 422) return "stripeGatewayInvalidRequest";
  if (error.status >= 500) return "stripeGatewayUnavailable";
  return failureKey;
}

/** Formats a gateway identifier for display. */
export function formatEnterpriseGateway(value: string | null | undefined): string {
  const normalized = asNonEmptyString(value);
  if (!normalized) return "Not configured";
  return normalized.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** Returns the backend source identifier for a translated display label. */
export function formatEnterpriseGatewaySource(value: string | null | undefined): string | null {
  const normalized = asNonEmptyString(value);
  return normalized;
}
