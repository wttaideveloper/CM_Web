import type { CommerceDateRangeParams, CommercePageParams, CommerceRecord, CommercePageResponse } from "./common.types";

export interface TaxRulesParams {
  country?: string;
  state?: string;
  tax_type?: string;
  current_only?: boolean;
}

/** Authenticated merchant tax profile returned by the profile endpoint. */
export interface MerchantTaxProfileResponse {
  country: string;
  state: string | null;
  tax_id: string | null;
  tax_id_type: string | null;
  legal_name: string | null;
  address: string | null;
  postal_code?: string | null;
  is_tax_registered: boolean;
  tenant_id: string;
  updated_at: string | null;
}

/** Fields that an authenticated merchant may update; tenant identity and timestamps are server-owned. */
export type MerchantTaxProfileUpdatePayload = Partial<Pick<
  MerchantTaxProfileResponse,
  "country" | "state" | "tax_id" | "tax_id_type" | "legal_name" | "address" | "postal_code" | "is_tax_registered"
>>;

export interface TaxRuleResponse {
  id: string;
  rule_key: string;
  version: number;
  tax_type: string;
  name: string;
  country: string;
  state?: string | null;
  rate: string;
  applies_to: string;
  condition: string;
  rounding_mode: string;
  reverse_charge_allowed: boolean;
  priority: number;
  valid_from: string;
  valid_to?: string | null;
  is_active: boolean;
  is_current?: boolean;
  supersedes_id?: string | null;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface TaxRuleListResponse {
  items: readonly TaxRuleResponse[];
  total: number;
}

export interface TaxHistoryParams extends CommercePageParams, CommerceDateRangeParams {
  tenant_id?: string;
  payment_id?: string;
  country?: string;
  state?: string;
  tax_type?: string;
  tax_source?: "third_party" | "manual_fallback" | "manual";
  provider?: "stripe_tax" | "manual";
  tax_exempt?: boolean;
  reverse_charge?: boolean;
}

export interface TaxTransactionResponse {
  id: string;
  payment_id: string;
  refund_id?: string | null;
  invoice_id?: string | null;
  tenant_id?: string | null;
  tax_type: string;
  name: string;
  country: string;
  state?: string | null;
  rate: string;
  taxable_amount: string;
  tax_amount: string;
  item_currency: string;
  tax_amount_charge: string;
  charge_currency: string;
  is_exempt: boolean;
  is_reverse_charge: boolean;
  tax_source?: "third_party" | "manual_fallback" | "manual" | null;
  provider?: "stripe_tax" | "manual" | null;
  created_at: string;
}

export type TaxHistoryResponse = CommercePageResponse<TaxTransactionResponse>;

/** Query filters supported by the read-only tax exemption collection endpoint. */
export interface TaxExemptionsParams extends CommercePageParams {
  status?: string;
  /** Super Admin-only filter; omit unless the user explicitly selects a user scope. */
  user_id?: string;
}

/** Backend-authoritative tax registration or exemption record. */
export interface TaxExemptionResponse {
  id: string;
  user_id: string;
  id_type: "gstin" | "vat" | "exemption_certificate";
  number: string;
  country: string;
  state?: string | null;
  legal_name?: string | null;
  status: "pending" | "validated" | "rejected" | "revoked";
  format_valid: boolean;
  valid_until?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  document_url?: string | null;
  document_ref?: string | null;
  issuer?: string | null;
  details?: CommerceRecord | null;
  created_at: string;
}

/** Page of backend-authoritative exemption and registration records. */
export interface TaxExemptionListResponse {
  items: readonly TaxExemptionResponse[];
  total: number;
}

export type TaxReportGroupBy = "tax_type" | "country" | "state" | "name" | "month" | "day";

export interface TaxReportParams extends CommerceDateRangeParams {
  group_by?: TaxReportGroupBy;
  tenant_id?: string;
  tax_source?: "third_party" | "manual_fallback" | "manual";
  provider?: "stripe_tax" | "manual";
  country?: string;
  state?: string;
  tax_type?: string;
  tax_exempt?: boolean;
  reverse_charge?: boolean;
  format?: "json" | "csv";
}

/** Tax report amounts from GET /tax/reports, keyed by their original item currency. */
export type TaxReportCurrencyAmounts = Readonly<Record<string, string>>;

/** Tax report row retaining item-currency amounts and the backend base-currency amount separately. */
export interface TaxReportRow extends CommerceRecord {
  transactions: number;
  taxable_amount: TaxReportCurrencyAmounts;
  tax_amount: TaxReportCurrencyAmounts;
  base_currency: string;
  tax_amount_base: string;
  reverse_charge_taxable: TaxReportCurrencyAmounts;
  exempt_taxable: TaxReportCurrencyAmounts;
}

/** Tax report response with totals separated by stored base currency. */
export interface TaxReportOut {
  group_by: TaxReportGroupBy;
  base_currency: string | null;
  mixed_base_currencies: boolean;
  totals_by_base_currency: readonly TaxBaseTotals[];
  rows: readonly TaxReportRow[];
  total_tax_base: string | null;
}

/** Tax report total for one stored base currency. */
export interface TaxBaseTotals extends CommerceRecord {
  base_currency: string;
  total_tax_base: string;
}

export interface TaxRegistrationEntry {
  country: string;
  state?: string | null;
  type: string;
  number?: string | null;
  valid_until?: string | null;
}

export interface TaxProviderConfig {
  provider: "stripe_tax" | "manual";
  mode: "test" | "live";
  fallback_policy: "manual_fallback" | "block_checkout";
  timeout_seconds?: number;
  registration_country?: string | null;
  registration_state?: string | null;
  registration_postal_code?: string | null;
  registrations?: readonly TaxRegistrationEntry[] | null;
  supported_countries?: readonly string[] | null;
  require_tax_class?: boolean;
  tax_codes?: CommerceRecord | null;
  quote_ttl_minutes?: number;
  stripe_key_set?: boolean;
  stripe_key_mode?: "test" | "live" | "unknown" | null;
  stripe_key_source?: string | null;
  warnings?: readonly string[] | null;
}

export interface TaxClassOption {
  code: string;
  name: string;
  tax_class?: string;
  label?: string;
  stripe_tax_code?: string | null;
  stripe_tax_code_name?: string | null;
  code_confirmed?: boolean;
  needs_confirmation?: boolean;
  note?: string | null;
  zero_tax?: boolean;
  default_for?: readonly string[] | null;
  stripe_code?: string | null;
  default_modules?: readonly string[] | null;
}

/** Tax-class catalog and checkout requirement returned by GET /tax/classes. */
export interface TaxClassCatalogResponse {
  items: readonly TaxClassOption[];
  require_tax_class: boolean;
}

export interface TaxCodeCheck {
  tax_class: string;
  stripe_tax_code: string | null;
  exists_at_stripe: boolean | null;
  stripe_name: string | null;
  stripe_description: string | null;
  result: "found" | "unknown_code" | "no_code" | "could_not_check";
  message: string | null;
}

export interface TaxCodeCheckResult {
  checked_at: string;
  items: readonly TaxCodeCheck[];
  note: string;
}

export type CanonicalTaxClassCode =
  | "standard_product"
  | "reduced_product"
  | "professional_service"
  | "event_ticket"
  | "digital_service"
  | "tax_exempt"
  | "zero_rated";

export interface CanonicalTaxClassOption extends TaxClassOption {
  code: CanonicalTaxClassCode;
}

/** Canonical tax class identifiers used only when the backend catalog is unavailable. */
export const CANONICAL_TAX_CLASS_OPTIONS: readonly CanonicalTaxClassOption[] = [
  { code: "standard_product", name: "Standard product" },
  { code: "reduced_product", name: "Reduced product" },
  { code: "professional_service", name: "Professional service" },
  { code: "event_ticket", name: "Event ticket" },
  { code: "digital_service", name: "Digital service" },
  { code: "tax_exempt", name: "Tax exempt" },
  { code: "zero_rated", name: "Zero rated" },
];

/** Input accepted by the non-persistent provider tax test endpoint. */
export interface TaxProviderTestRequest {
  country: string;
  state?: string;
  postal_code?: string;
  address_line1?: string;
  city?: string;
  tax_class?: string;
  amount: string;
  quantity?: number;
  currency: string;
  is_business?: boolean;
  tax_id?: string | null;
  tax_exempt?: boolean;
  tenant_id?: string;
  prices_include_tax?: boolean;
  provider?: string;
  allow_fallback?: boolean;
}

export interface TaxLine {
  name: string;
  tax_type: string;
  rate: string;
  amount: string;
  taxable_amount: string;
  jurisdiction: {
    country?: string | null;
    state?: string | null;
    level?: string | null;
  };
}

export interface TaxProviderTestError {
  code?: string | null;
  message?: string | null;
  retryable?: boolean | null;
  provider?: string | null;
  provider_error?: string | null;
  provider_message?: string | null;
}

export interface TaxProviderTestResponse {
  ok: boolean;
  tax_source?: "third_party" | "manual_fallback" | "manual" | null;
  provider?: "stripe_tax" | "manual" | null;
  provider_mode?: string | null;
  calculation_id?: string | null;
  currency?: string | null;
  subtotal?: string | null;
  tax_total?: string | null;
  grand_total?: string | null;
  tax_exempt: boolean;
  reverse_charge: boolean;
  tax_lines?: readonly TaxLine[] | null;
  lines?: readonly CommerceRecord[] | null;
  warnings?: readonly string[] | null;
  error?: string | TaxProviderTestError | null;
}

/** Provider failure/fallback events returned by GET /tax/provider-logs. */
export type TaxProviderLogEvent =
  | "fallback_used"
  | "blocked"
  | "transaction_failed"
  | "reversal_failed";

/** Supported server-side filters for the provider log collection. */
export interface TaxProviderLogsParams extends CommercePageParams, CommerceDateRangeParams {
  event?: TaxProviderLogEvent;
  error_code?: string;
  country?: string;
  tenant_id?: string;
}

/** One provider failure or fallback log entry. */
export interface TaxProviderLogResponse {
  id: string;
  provider: string;
  event: TaxProviderLogEvent;
  error_code?: string | null;
  message?: string | null;
  mode?: string | null;
  country?: string | null;
  state?: string | null;
  tenant_id?: string | null;
  payment_id?: string | null;
  purchase_type?: string | null;
  purchase_id?: string | null;
  created_at: string;
}

/** Paginated provider-log collection. */
export interface TaxProviderLogsResponse {
  items: readonly TaxProviderLogResponse[];
  total: number;
  page: number;
  page_size: number;
}
