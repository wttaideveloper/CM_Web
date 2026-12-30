import type {
  CommerceRecord,
  CurrencyReportParams,
  PaymentReportParams,
  RefundReportParams,
  SettlementReportParams,
  TaxReportParams,
  TaxReportGroupBy,
} from "@ihp/commerce";

export const ENTERPRISE_FINANCE_REPORT_PAGE_SIZE = 25;

export const ENTERPRISE_SETTLEMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "paid", label: "Paid" },
  { value: "review", label: "Under review" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "on_hold", label: "On hold" },
] as const;

/** Report categories supported by the merchant Finance reports page. */
export type EnterpriseFinanceReportCategory = "payments" | "refunds" | "settlements" | "currency" | "tax";

/** Only filters supported by the selected merchant report; tenant identity is context-derived. */
export type EnterpriseFinanceReportFilters = {
  date_from?: string;
  date_to?: string;
  status?: string;
  currency?: string;
  group_by?: TaxReportGroupBy;
  tax_source?: string;
  provider?: string;
  country?: string;
  state?: string;
  tax_type?: string;
  tax_exempt?: string;
  reverse_charge?: string;
};

/** Validated view of a typed shared Commerce report response. */
export type EnterpriseFinanceReportData = {
  base_currency?: string | null;
  mixed_base_currencies?: boolean;
  totals_by_base_currency?: readonly CommerceRecord[];
  rows: readonly CommerceRecord[];
  totals?: CommerceRecord;
  total_rows?: number;
  page?: number;
  page_size?: number;
  total_tax_base?: string | null;
  group_by?: string;
};

/** Builds endpoint-specific report filters and never accepts a client tenant selector or CSV mode. */
export function buildEnterpriseFinanceReportParams(category: "payments", filters: EnterpriseFinanceReportFilters, page: number): Omit<PaymentReportParams, "tenant_id" | "format">;
export function buildEnterpriseFinanceReportParams(category: "refunds", filters: EnterpriseFinanceReportFilters, page: number): Omit<RefundReportParams, "tenant_id" | "format">;
export function buildEnterpriseFinanceReportParams(category: "settlements", filters: EnterpriseFinanceReportFilters, page: number): Omit<SettlementReportParams, "tenant_id" | "format">;
export function buildEnterpriseFinanceReportParams(category: "currency", filters: EnterpriseFinanceReportFilters): Omit<CurrencyReportParams, "tenant_id" | "format">;
export function buildEnterpriseFinanceReportParams(category: "tax", filters: EnterpriseFinanceReportFilters): Omit<TaxReportParams, "tenant_id" | "format">;
export function buildEnterpriseFinanceReportParams(category: EnterpriseFinanceReportCategory, filters: EnterpriseFinanceReportFilters, page?: number): PaymentReportParams | RefundReportParams | SettlementReportParams | CurrencyReportParams | TaxReportParams;
export function buildEnterpriseFinanceReportParams(category: EnterpriseFinanceReportCategory, filters: EnterpriseFinanceReportFilters, page = 1): PaymentReportParams | RefundReportParams | SettlementReportParams | CurrencyReportParams | TaxReportParams {
  const dateParams = { date_from: filters.date_from || undefined, date_to: filters.date_to || undefined };
  if (category === "payments") return { ...dateParams, status: filters.status || undefined, currency: filters.currency || undefined, page, page_size: ENTERPRISE_FINANCE_REPORT_PAGE_SIZE };
  if (category === "refunds" || category === "settlements") return { ...dateParams, status: filters.status || undefined, page, page_size: ENTERPRISE_FINANCE_REPORT_PAGE_SIZE };
  if (category === "tax") return {
    ...dateParams,
    ...(filters.group_by ? { group_by: filters.group_by } : {}),
    ...(filters.tax_source ? { tax_source: filters.tax_source as "third_party" | "manual_fallback" | "manual" } : {}),
    ...(filters.provider ? { provider: filters.provider as "stripe_tax" | "manual" } : {}),
    ...(filters.country ? { country: filters.country } : {}),
    ...(filters.state ? { state: filters.state } : {}),
    ...(filters.tax_type ? { tax_type: filters.tax_type } : {}),
    ...(filters.tax_exempt === "true" || filters.tax_exempt === "false" ? { tax_exempt: filters.tax_exempt === "true" } : {}),
    ...(filters.reverse_charge === "true" || filters.reverse_charge === "false" ? { reverse_charge: filters.reverse_charge === "true" } : {}),
  };
  return dateParams;
}

/** Builds export parameters from tenant-safe filters without limiting output to one page. */
export function buildEnterpriseFinanceReportExportParams(category: EnterpriseFinanceReportCategory, filters: EnterpriseFinanceReportFilters, format: "csv" | "json"): URLSearchParams {
  let values: Readonly<Record<string, string | number | boolean>> = {};
  switch (category) {
    case "payments": values = { ...buildEnterpriseFinanceReportParams("payments", filters, 1) }; break;
    case "refunds": values = { ...buildEnterpriseFinanceReportParams("refunds", filters, 1) }; break;
    case "settlements": values = { ...buildEnterpriseFinanceReportParams("settlements", filters, 1) }; break;
    case "currency": values = { ...buildEnterpriseFinanceReportParams("currency", filters) }; break;
    case "tax": values = { ...buildEnterpriseFinanceReportParams("tax", filters) }; break;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (key !== "page" && key !== "page_size" && value !== undefined) params.set(key, String(value));
  }
  params.set("format", format);
  return params;
}

/** Validates the report envelope at runtime and keeps all backend decimal strings unchanged. */
export function parseEnterpriseFinanceReport(category: EnterpriseFinanceReportCategory, value: unknown): EnterpriseFinanceReportData {
  if (!isRecord(value) || !Array.isArray(value.rows) || !value.rows.every(isRecord)) throw new Error("The Finance report returned an invalid response.");
  const rows = value.rows as CommerceRecord[];
  if (category === "payments" || category === "refunds") {
    if (!isValidBaseCurrency(value.base_currency) || !isNonNegativeInteger(value.total_rows) || !isPositiveInteger(value.page) || !isPositiveInteger(value.page_size) || !isRecord(value.totals)) throw new Error("The Finance report returned an invalid paginated response.");
    return { ...parseBaseCurrencyFields(value), rows, total_rows: value.total_rows, page: value.page, page_size: value.page_size, totals: value.totals as CommerceRecord };
  }
  if (category === "settlements") {
    if (!isNonNegativeInteger(value.total_rows) || !isPositiveInteger(value.page) || !isPositiveInteger(value.page_size) || !isRecord(value.totals)) throw new Error("The Finance report returned an invalid paginated response.");
    return { rows, total_rows: value.total_rows, page: value.page, page_size: value.page_size, totals: value.totals as CommerceRecord };
  }
  if (category === "currency") {
    if (!isValidBaseCurrency(value.base_currency) || !isRecord(value.totals)) throw new Error("The Currency report returned an invalid response.");
    return { ...parseBaseCurrencyFields(value), rows, totals: value.totals as CommerceRecord };
  }
  if (!isValidBaseCurrency(value.base_currency) || !(typeof value.total_tax_base === "string" || value.total_tax_base === null) || typeof value.group_by !== "string") throw new Error("The Tax report returned an invalid response.");
  return { ...parseBaseCurrencyFields(value), rows, total_tax_base: value.total_tax_base, group_by: value.group_by };
}

/** Validates any tenant identifiers returned in report envelopes, rows or totals. */
export function parseEnterpriseFinanceReportForTenant(category: EnterpriseFinanceReportCategory, value: unknown, authenticatedTenantId: string): EnterpriseFinanceReportData {
  if (!authenticatedTenantId) throw new Error("Authenticated tenant is unavailable.");
  if (isRecord(value) && Object.hasOwn(value, "tenant_id") && value.tenant_id !== authenticatedTenantId) {
    throw new Error("The report response did not match the authenticated tenant scope.");
  }
  const report = parseEnterpriseFinanceReport(category, value);
  const scopedRecords = [...report.rows, ...(report.totals ? [report.totals] : []), ...(report.totals_by_base_currency ?? [])];
  for (const record of scopedRecords) {
    if (Object.hasOwn(record, "tenant_id") && record.tenant_id !== authenticatedTenantId) {
      throw new Error("The report response did not match the authenticated tenant scope.");
    }
  }
  return report;
}

/** Prevents private or unrecognized row fields from being rendered in generic report tables. */
export function getEnterpriseReportFields(category: EnterpriseFinanceReportCategory, record: CommerceRecord): readonly (readonly [string, string])[] {
  const allowed = category === "payments"
    ? /^(reference|payment_id|date|date_from|date_to|created_at|paid_at|currency|item_currency|item_total|item_subtotal|item_tax|charge_currency|charge_total|charge_subtotal|charge_tax|base_currency|base_total|exchange_rate|service_fee|service_fee_tax|charge_service_fee|charge_service_fee_tax|commission_percent|commission_source|status|payment_status|gateway|provider|purchase_type|amount|payment_amount|base_amount|base_collected|base_refunded|base_tax|collected_amount|total_collected|refunded_amount|gateway_fee|paid|failed|waiting|pending|succeeded|processing|paid_count|failed_count|waiting_count|pending_count|processing_count|successful_count|payment_count|total_payments|total|total_count|count|gross_amount|fee_amount|tax_amount|net_amount)$/i
    : category === "refunds"
      ? /^(refund_id|payment_id|date|date_from|date_to|created_at|completed_at|currency|base_currency|base_amount|base_refunded|service_fee|service_fee_tax|refunded_service_fee_amount|commission_percent|commission_source|status|refund_status|refund_type|amount|refund_amount|tax_refunded|completed|pending|open|failed|overdue|completed_count|pending_count|open_count|failed_count|overdue_count|escalation_count|escalated_count|escalated|count|total|total_refunds|total_amount)$/i
      : category === "settlements"
        ? /^(settlement_id|reference|date|date_from|date_to|created_at|period_start|period_end|paid_at|currency|base_currency|service_fee|service_fee_tax|commission_percent|commission_source|status|settlement_status|gross_amount|refund_amount|commission_amount|fee_amount|fixed_fee_amount|net_amount|pending|processing|completed|failed|cancelled|total|total_count|count)$/i
        : category === "currency"
          ? /^(currency|base_currency|payment_currency|selling_currency|payment_count|payments|record_count|count|amount|selling_amount|payment_amount|base_amount|base_total|base_collected|total_amount)$/i
          : /^(tax_type|country|state|jurisdiction|group_by|name|currency|base_currency|count|rate|transactions|taxable_amount|tax_amount|tax_amount_charge|tax_amount_base|tax_collected|total_tax|total_tax_base|reverse_charge_taxable|exempt_taxable|payment_id|date|created_at)$/i;
  return Object.entries(record)
    .filter(([key, item]) => allowed.test(key) && (
      typeof item === "string" || typeof item === "number" || typeof item === "boolean" || item === null
      || (category === "tax" && isTaxCurrencyMapField(key) && isRecord(item))
    ))
    .map(([key, item]) => [key, item === null ? "—" : isTaxCurrencyMapField(key) && isRecord(item) ? formatTaxCurrencyAmounts(item) : String(item)] as const);
}

function isTaxCurrencyMapField(field: string): boolean {
  return ["taxable_amount", "tax_amount", "reverse_charge_taxable", "exempt_taxable"].includes(field);
}

function formatTaxCurrencyAmounts(value: Record<string, unknown>): string {
  const amounts = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return amounts.length ? amounts.map(([currency, amount]) => `${amount} ${currency}`).join(" · ") : "—";
}

/** Creates cache keys isolated by account, authenticated tenant, enterprise and report parameters. */
export function enterpriseFinanceReportQueryKey(accountId: string, tenantId: string, enterpriseId: string, category: EnterpriseFinanceReportCategory, params: object) {
  return ["enterprise-commerce", accountId, tenantId, enterpriseId, "reports", category, params] as const;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isValidBaseCurrency(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function parseBaseCurrencyFields(value: Record<string, unknown>): Pick<EnterpriseFinanceReportData, "base_currency" | "mixed_base_currencies" | "totals_by_base_currency"> {
  const { base_currency: baseCurrency, mixed_base_currencies: mixedBaseCurrencies, totals_by_base_currency: totalsByBaseCurrency } = value;
  if (!isValidBaseCurrency(baseCurrency)) throw new Error("The Finance report returned an invalid base currency.");
  if (mixedBaseCurrencies !== undefined && typeof mixedBaseCurrencies !== "boolean") throw new Error("The Finance report returned an invalid mixed currency flag.");
  if (totalsByBaseCurrency !== undefined && (!Array.isArray(totalsByBaseCurrency) || !totalsByBaseCurrency.every(isRecord))) {
    throw new Error("The Finance report returned invalid base currency totals.");
  }
  return {
    base_currency: baseCurrency,
    ...(mixedBaseCurrencies === undefined ? {} : { mixed_base_currencies: mixedBaseCurrencies }),
    ...(totalsByBaseCurrency === undefined ? {} : { totals_by_base_currency: totalsByBaseCurrency as CommerceRecord[] }),
  };
}
