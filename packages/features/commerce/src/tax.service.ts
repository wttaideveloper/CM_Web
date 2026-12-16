import { commerceDelete, commerceGet, commercePatch, commercePathSegment, commercePost, commercePut } from "./commerce-client";
import type { CommerceRequestOptions } from "./commerce-client";
import type { CommerceJsonValue, CommerceRecord } from "./common.types";
import type { MerchantTaxProfileResponse, MerchantTaxProfileUpdatePayload, TaxClassCatalogResponse, TaxClassOption, TaxCodeCheckResult, TaxExemptionListResponse, TaxExemptionsParams, TaxHistoryParams, TaxHistoryResponse, TaxProviderConfig, TaxProviderLogsParams, TaxProviderLogsResponse, TaxProviderTestRequest, TaxProviderTestResponse, TaxReportOut, TaxReportParams, TaxRuleListResponse, TaxRulesParams } from "./tax.types";

/** Retrieves the authenticated merchant's tax profile without allowing a tenant override. */
export function getMerchantTaxProfile(options?: CommerceRequestOptions): Promise<MerchantTaxProfileResponse> {
  return commerceGet<MerchantTaxProfileResponse>("/tax/merchant-profile", undefined, options);
}

/** Updates the authenticated merchant's tax profile. */
export function updateMerchantTaxProfile(payload: MerchantTaxProfileUpdatePayload, options?: CommerceRequestOptions): Promise<MerchantTaxProfileResponse> {
  return commercePut<MerchantTaxProfileResponse, MerchantTaxProfileUpdatePayload>("/tax/merchant-profile", payload, options);
}

/** Lists tax rules using the backend's current-only and jurisdiction filters. */
export function getTaxRules(params: TaxRulesParams = {}, options?: CommerceRequestOptions): Promise<TaxRuleListResponse> {
  return commerceGet<TaxRuleListResponse>("/tax/rules", params, options);
}

/** Retrieves every documented version of one tax rule. */
export function getTaxRuleHistory(ruleId: string, options?: CommerceRequestOptions): Promise<TaxRuleListResponse> {
  return commerceGet<TaxRuleListResponse>(`/tax/rules/${commercePathSegment(ruleId, "ruleId")}/versions`, undefined, options);
}

/** Retrieves paginated tax transaction history. */
export function getTaxHistory(params: TaxHistoryParams = {}, options?: CommerceRequestOptions): Promise<TaxHistoryResponse> {
  return commerceGet<TaxHistoryResponse>("/tax/history", params, options);
}

/** Lists backend-authoritative tax exemption and registration records. */
export function getTaxExemptions(params: TaxExemptionsParams = {}, options?: CommerceRequestOptions): Promise<TaxExemptionListResponse> {
  return commerceGet<TaxExemptionListResponse>("/tax/exemptions", params, options);
}

/** Retrieves the grouped tax report without calculating or converting amounts in the client. */
export function getTaxReport(params: TaxReportParams = {}, options?: CommerceRequestOptions): Promise<TaxReportOut> {
  return commerceGet<TaxReportOut>("/tax/reports", params, options);
}

/** Retrieves the tax provider configuration (Super Admin). */
export function getTaxProviderConfig(options?: CommerceRequestOptions): Promise<TaxProviderConfig> {
  return commerceGet<TaxProviderConfig>("/tax/provider-config", undefined, options);
}

/** Updates the tax provider configuration (Super Admin). */
export function updateTaxProviderConfig(payload: Partial<TaxProviderConfig>, options?: CommerceRequestOptions): Promise<TaxProviderConfig> {
  return commercePut<TaxProviderConfig, Partial<TaxProviderConfig>>("/tax/provider-config", payload, options);
}

/** Runs a test tax calculation (Super Admin). */
export function testTaxCalculation(payload: TaxProviderTestRequest, options?: CommerceRequestOptions): Promise<TaxProviderTestResponse> {
  return commercePost<TaxProviderTestResponse, TaxProviderTestRequest>("/tax/provider-config/test", payload, options);
}

/** Checks configured Stripe Tax codes against Stripe's catalog without changing provider configuration. */
export function verifyTaxProviderCodes(options?: CommerceRequestOptions): Promise<TaxCodeCheckResult> {
  return commercePost<TaxCodeCheckResult, undefined>("/tax/provider-config/verify-codes", undefined, options);
}

/** Unwraps a tax list response that may be a raw array or a wrapped envelope. */
function unwrapTaxList<T>(value: unknown, keys: readonly string[]): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    for (const key of keys) {
      const candidate = (value as Record<string, unknown>)[key];
      if (Array.isArray(candidate)) return candidate as T[];
    }
    for (const candidate of Object.values(value as Record<string, unknown>)) {
      if (Array.isArray(candidate)) return candidate as T[];
    }
  }
  return [];
}

function normalizeTaxClassOption(raw: unknown): TaxClassOption | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const code = String(item.tax_class ?? item.code ?? "").trim();
  if (!code) return null;
  const name = String(item.label ?? item.name ?? code).trim() || code;
  const stripeTaxCode = typeof item.stripe_tax_code === "string"
    ? item.stripe_tax_code
    : typeof item.stripe_code === "string"
      ? item.stripe_code
      : null;
  const defaultFor = Array.isArray(item.default_for)
    ? item.default_for.filter((entry): entry is string => typeof entry === "string")
    : Array.isArray(item.default_modules)
      ? item.default_modules.filter((entry): entry is string => typeof entry === "string")
      : null;
  return {
    code,
    name,
    tax_class: code,
    label: name,
    stripe_tax_code: stripeTaxCode,
    stripe_tax_code_name: typeof item.stripe_tax_code_name === "string" ? item.stripe_tax_code_name : null,
    code_confirmed: typeof item.code_confirmed === "boolean" ? item.code_confirmed : undefined,
    needs_confirmation: typeof item.needs_confirmation === "boolean" ? item.needs_confirmation : undefined,
    note: typeof item.note === "string" ? item.note : null,
    zero_tax: typeof item.zero_tax === "boolean" ? item.zero_tax : undefined,
    default_for: defaultFor,
    stripe_code: stripeTaxCode,
    default_modules: defaultFor,
  };
}

function normalizeTaxClassCatalog(value: unknown): TaxClassCatalogResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The tax-class catalog returned an invalid response.");
  }
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.items) || typeof record.require_tax_class !== "boolean") {
    throw new Error("The tax-class catalog returned an invalid response.");
  }
  return {
    items: record.items
      .map(normalizeTaxClassOption)
      .filter((entry): entry is TaxClassOption => entry !== null),
    require_tax_class: record.require_tax_class,
  };
}

/** Retrieves the backend tax-class catalog and whether offerings must select a class. */
export function getTaxClassCatalog(options?: CommerceRequestOptions): Promise<TaxClassCatalogResponse> {
  return commerceGet<unknown>("/tax/classes", undefined, options).then(normalizeTaxClassCatalog);
}

/** Lists tax classes while preserving the established array-returning helper. */
export function getTaxClasses(options?: CommerceRequestOptions): Promise<TaxClassOption[]> {
  return getTaxClassCatalog(options).then(({ items }) => [...items]);
}

/** Retrieves paginated tax provider failure and fallback logs using supported filters. */
export function getTaxProviderLogs(params: TaxProviderLogsParams = {}, options?: CommerceRequestOptions): Promise<TaxProviderLogsResponse> {
  return commerceGet<TaxProviderLogsResponse>("/tax/provider-logs", params, options);
}

/** Lists tax rules. */
export function getTaxRulesList(options?: CommerceRequestOptions): Promise<unknown[]> {
  return commerceGet<unknown>("/tax/rules", undefined, options).then((value) => unwrapTaxList<unknown>(value, ["rules", "items", "data", "results"]));
}

/** Creates a tax rule. */
export function createTaxRule(payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, CommerceRecord>("/tax/rules", payload, options);
}

/** Updates a tax rule. */
export function updateTaxRule(ruleId: string, payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePut<CommerceJsonValue, CommerceRecord>(`/tax/rules/${commercePathSegment(ruleId, "ruleId")}`, payload, options);
}

/** Deletes a tax rule. */
export function deleteTaxRule(ruleId: string, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commerceDelete<CommerceJsonValue>(`/tax/rules/${commercePathSegment(ruleId, "ruleId")}`, options);
}

/** Lists tax exemptions. */
export function getTaxExemptionsList(options?: CommerceRequestOptions): Promise<unknown[]> {
  return commerceGet<unknown>("/tax/exemptions", undefined, options).then((value) => unwrapTaxList<unknown>(value, ["exemptions", "items", "data", "results"]));
}

/** Reviews a tax exemption (approve/reject/revoke) using the backend PATCH contract. */
export function reviewTaxExemption(exemptionId: string, payload: { action: "approve" | "reject" | "revoke"; note?: string }, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePatch<CommerceJsonValue, typeof payload>(`/tax/exemptions/${commercePathSegment(exemptionId, "exemptionId")}`, payload, options);
}
