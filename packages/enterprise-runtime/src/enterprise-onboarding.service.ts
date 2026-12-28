import { authenticatedFetch } from "@ihp/auth";

import type { EnterpriseDto, EnterpriseStatus } from "@ihp/enterprises";

const ENTERPRISE_ME_PATH = "/api/v1/enterprises/me";
const ENTERPRISE_SETUP_PATH = "/api/v1/enterprises/me/setup";

const ENTERPRISE_SETUP_STATES = [
  "ready",
  "setup_required",
  "tenant_not_active",
  "multiple",
  "deactivated",
] as const;

/** States returned by the authenticated Enterprise onboarding endpoint. */
export type EnterpriseSetupStateName = (typeof ENTERPRISE_SETUP_STATES)[number];

/** Prefilled business values returned for the one-time Enterprise setup screen. */
export type EnterpriseSetupPrefill = {
  business_short_name: string | null;
  business_legal_name: string | null;
  business_email: string | null;
  primary_contact_name: string | null;
};

/** Tenant identity metadata returned by the onboarding status endpoint. */
export type EnterpriseSetupTenant = {
  id: string;
  name: string | null;
  status: string | null;
};

/** Normalized authenticated Enterprise onboarding state. */
export type EnterpriseSetupState = {
  state: EnterpriseSetupStateName;
  setup_allowed: boolean;
  reason: string | null;
  tenant: EnterpriseSetupTenant | null;
  enterprise: EnterpriseDto | null;
  enterprises: EnterpriseDto[];
  prefill: EnterpriseSetupPrefill | null;
};

/** Payload accepted by the owner-only Enterprise setup operation. */
export type EnterpriseSetupRequest = {
  business_short_name: string;
  business_legal_name: string;
  business_email: string;
  base_currency?: string | null;
  business_phone?: string | null;
  business_category?: string | null;
  business_description?: string | null;
  website?: string | null;
};

export type EnterpriseSetupCurrency = {
  code: string;
  name: string;
};

/** Result returned after a new or idempotent Enterprise setup request. */
export type EnterpriseSetupResult = {
  created: boolean;
  enterprise: EnterpriseDto;
};

/** Structured error returned by the Enterprise onboarding endpoints. */
export class EnterpriseOnboardingApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;
  readonly code: string | null;

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}, code: string | null = null) {
    super(message);
    this.name = "EnterpriseOnboardingApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | null {
  return value === null || value === undefined ? null : typeof value === "string" ? value : null;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Enterprise onboarding field ${field} is malformed.`);
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error(`Enterprise onboarding field ${field} is malformed.`);
  return value;
}

function nullableStatus(value: unknown): EnterpriseStatus {
  if (value !== "draft" && value !== "active" && value !== "inactive") {
    throw new Error("Enterprise onboarding Enterprise status is malformed.");
  }
  return value;
}

function normalizeEnterprise(value: unknown): EnterpriseDto {
  if (!isRecord(value)) throw new Error("Enterprise onboarding Enterprise is malformed.");

  return {
    id: requiredString(value.id, "enterprise.id"),
    tenant_id: nullableString(value.tenant_id, "enterprise.tenant_id") ?? undefined,
    business_short_name: requiredString(value.business_short_name, "enterprise.business_short_name"),
    business_legal_name: requiredString(value.business_legal_name, "enterprise.business_legal_name"),
    business_description: optionalString(value.business_description) ?? "",
    business_email: requiredString(value.business_email, "enterprise.business_email"),
    business_phone: optionalString(value.business_phone) ?? "",
    registered_address: optionalString(value.registered_address) ?? "",
    business_address: optionalString(value.business_address) ?? "",
    communication_address: optionalString(value.communication_address) ?? "",
    logo_url: optionalString(value.logo_url) ?? "",
    business_images: optionalString(value.business_images) ?? "",
    status: nullableStatus(value.status),
    ...(optionalString(value.registration_number) ? { registration_number: optionalString(value.registration_number) ?? undefined } : {}),
    ...(optionalString(value.business_category) ? { business_category: optionalString(value.business_category) ?? undefined } : {}),
    ...(optionalString(value.website_url) ? { website_url: optionalString(value.website_url) ?? undefined } : {}),
    ...(typeof value.year_founded === "number" || typeof value.year_founded === "string" ? { year_founded: String(value.year_founded) } : {}),
    ...(optionalString(value.primary_contact_name) ? { primary_contact_name: optionalString(value.primary_contact_name) ?? undefined } : {}),
    ...(optionalString(value.primary_contact_title) ? { primary_contact_title: optionalString(value.primary_contact_title) ?? undefined } : {}),
    ...(optionalString(value.secondary_email) ? { secondary_email: optionalString(value.secondary_email) ?? undefined } : {}),
    ...(optionalString(value.secondary_phone) ? { secondary_phone: optionalString(value.secondary_phone) ?? undefined } : {}),
    ...(optionalString(value.suite_unit) ? { suite_unit: optionalString(value.suite_unit) ?? undefined } : {}),
    ...(optionalString(value.brand_color) ? { brand_color: optionalString(value.brand_color) ?? undefined } : {}),
    ...(optionalString(value.tagline) ? { tagline: optionalString(value.tagline) ?? undefined } : {}),
    ...(optionalString(value.created_at) ? { created_at: optionalString(value.created_at) ?? undefined } : {}),
    ...(value.base_currency === null || typeof value.base_currency === "string" ? { base_currency: value.base_currency } : {}),
  };
}

function normalizePrefill(value: unknown): EnterpriseSetupPrefill | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new Error("Enterprise onboarding prefill is malformed.");
  return {
    business_short_name: optionalString(value.business_short_name),
    business_legal_name: optionalString(value.business_legal_name),
    business_email: optionalString(value.business_email),
    primary_contact_name: optionalString(value.primary_contact_name),
  };
}

function normalizeTenant(value: unknown): EnterpriseSetupTenant | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new Error("Enterprise onboarding tenant is malformed.");
  return {
    id: requiredString(value.id, "tenant.id"),
    name: optionalString(value.name),
    status: optionalString(value.status),
  };
}

/** Normalizes the deployed Enterprise onboarding state without trusting client-selected tenant data. */
export function normalizeEnterpriseSetupState(value: unknown): EnterpriseSetupState {
  if (!isRecord(value)) throw new Error("Enterprise onboarding state is malformed.");
  const state = value.state;
  if (!ENTERPRISE_SETUP_STATES.includes(state as EnterpriseSetupStateName)) {
    throw new Error("Enterprise onboarding state is unsupported.");
  }
  if (value.enterprises !== undefined && !Array.isArray(value.enterprises)) {
    throw new Error("Enterprise onboarding Enterprise list is malformed.");
  }

  const normalized: EnterpriseSetupState = {
    state: state as EnterpriseSetupStateName,
    setup_allowed: value.setup_allowed === true,
    reason: nullableString(value.reason, "reason"),
    tenant: normalizeTenant(value.tenant),
    enterprise: value.enterprise === null || value.enterprise === undefined ? null : normalizeEnterprise(value.enterprise),
    enterprises: Array.isArray(value.enterprises) ? value.enterprises.map(normalizeEnterprise) : [],
    prefill: normalizePrefill(value.prefill),
  };

  if (normalized.state === "ready" && !normalized.enterprise) {
    throw new Error("Enterprise onboarding ready state has no Enterprise.");
  }

  return normalized;
}

function collectFieldErrors(value: unknown): Record<string, string[]> {
  if (!isRecord(value)) return {};
  const errors: Record<string, string[]> = {};
  const detail = value.detail;
  if (Array.isArray(detail)) {
    for (const item of detail) {
      if (!isRecord(item) || !Array.isArray(item.loc) || typeof item.msg !== "string") continue;
      const field = item.loc.at(-1);
      if (typeof field !== "string") continue;
      errors[field] = [...(errors[field] ?? []), item.msg];
    }
  }
  return errors;
}

async function readApiError(response: Response): Promise<EnterpriseOnboardingApiError> {
  const body = await response.json().catch(() => null) as unknown;
  const fieldErrors = collectFieldErrors(body);
  const detail = isRecord(body) ? body.detail : undefined;
  const code = isRecord(detail) && typeof detail.code === "string" ? detail.code : null;
  const message = typeof detail === "string"
    ? detail
    : isRecord(detail) && typeof detail.message === "string"
      ? detail.message
    : isRecord(body) && typeof body.message === "string"
      ? body.message
      : `Enterprise onboarding request failed (HTTP ${response.status}).`;
  return new EnterpriseOnboardingApiError(message, response.status, fieldErrors, code);
}

/** Loads active currency choices through the authenticated Enterprise Commerce BFF. */
export async function getEnterpriseSetupCurrencies(signal?: AbortSignal): Promise<readonly EnterpriseSetupCurrency[]> {
  const response = await authenticatedFetch("/api/enterprise-commerce/currencies", {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) throw await readApiError(response);
  const value: unknown = await response.json();
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new Error("The supported currency response is malformed.");
  }
  const items: readonly unknown[] = value.items;
  return items.flatMap((item): EnterpriseSetupCurrency[] => {
    if (!isRecord(item) || item.is_active !== true
      || typeof item.code !== "string" || !/^[A-Z]{3}$/.test(item.code)
      || typeof item.name !== "string" || !item.name.trim()) {
      return [];
    }
    return [{ code: item.code, name: item.name }];
  });
}

/** Loads the authenticated tenant's Enterprise onboarding state. */
export async function getEnterpriseSetupState(signal?: AbortSignal): Promise<EnterpriseSetupState> {
  const response = await authenticatedFetch(ENTERPRISE_ME_PATH, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });
  if (!response.ok) throw await readApiError(response);
  return normalizeEnterpriseSetupState(await response.json());
}

/** Creates or idempotently resolves the authenticated tenant owner's Enterprise. */
export async function setupEnterprise(
  payload: EnterpriseSetupRequest,
  signal?: AbortSignal,
): Promise<EnterpriseSetupResult> {
  const response = await authenticatedFetch(ENTERPRISE_SETUP_PATH, {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) throw await readApiError(response);
  const value = await response.json() as unknown;
  if (!isRecord(value) || typeof value.created !== "boolean" || !value.enterprise) {
    throw new Error("Enterprise setup returned a malformed response.");
  }
  return { created: value.created, enterprise: normalizeEnterprise(value.enterprise) };
}

/** Returns a stable UI category for an onboarding API failure. */
export function enterpriseOnboardingErrorKind(error: unknown): "unauthorized" | "email_used" | "invalid" | "unavailable" | "generic" {
  if (!(error instanceof EnterpriseOnboardingApiError)) return "generic";
  if (error.status === 401 || error.status === 403) return "unauthorized";
  if (error.status === 409) return "email_used";
  if (error.status === 422) return "invalid";
  if (error.status === 503) return "unavailable";
  return "generic";
}

/** Maps setup endpoint error codes to localized, actionable screen messages. */
export function enterpriseOnboardingSetupErrorKey(
  error: unknown,
): "emailUsed" | "invalid" | "unauthorized" | "unavailable" | "generic" | "ownerRequired" | "tenantNotActive" | "multipleEnterprises" | "enterpriseDeactivated" | "invalidCurrency" {
  if (!(error instanceof EnterpriseOnboardingApiError)) return "generic";
  switch (error.code?.toUpperCase()) {
    case "OWNER_REQUIRED": return "ownerRequired";
    case "TENANT_NOT_ACTIVE": return "tenantNotActive";
    case "MULTIPLE_ENTERPRISES": return "multipleEnterprises";
    case "ENTERPRISE_DEACTIVATED": return "enterpriseDeactivated";
    case "BUSINESS_EMAIL_IN_USE": return "emailUsed";
    case "TENANT_LOOKUP_FAILED": return "unavailable";
  }
  if (error.status === 401 || error.status === 403) return "unauthorized";
  if (error.status === 409) return "emailUsed";
  if (error.status === 422) {
    const currencyError = error.fieldErrors.base_currency
      || /currency/i.test(error.message);
    return currencyError ? "invalidCurrency" : "invalid";
  }
  if (error.status === 503) return "unavailable";
  return "generic";
}
