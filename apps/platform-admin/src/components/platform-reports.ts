import type {
  AuditListParams,
  CurrencyReportParams,
  ExchangeRateReportParams,
  PaymentReportParams,
  ReconciliationReportParams,
  RefundReportParams,
  SettlementReportParams,
  TaxReportParams,
} from "@ihp/commerce";

export const reportCategories = [
  "payments",
  "refunds",
  "currencies",
  "tax",
  "settlements",
  "exchange-rates",
  "reconciliation",
  "finance-audit",
] as const;

export type ReportCategory = (typeof reportCategories)[number];

export const PLATFORM_SETTLEMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "paid", label: "Paid" },
  { value: "review", label: "Under review" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "on_hold", label: "On hold" },
] as const;

/** Payment Reports is the initially selected tab, so its query panel mounts on page entry. */
export const defaultReportCategory: ReportCategory = "payments";

/** Selects a valid report tab from a dashboard drill-down URL, defaulting safely otherwise. */
export function reportCategoryFromQuery(query: { get: (key: string) => string | null }): ReportCategory {
  const tab = query.get("tab");
  return reportCategories.find((category) => category === tab) ?? defaultReportCategory;
}

/** Backend paths represented by each report tab; reconciliation intentionally has two separate resources. */
export const reportEndpointPaths: Record<ReportCategory, readonly string[]> = {
  payments: ["/payment-reports/payments"],
  refunds: ["/payment-reports/refunds"],
  currencies: ["/payment-reports/currency"],
  tax: ["/tax/reports"],
  settlements: ["/payment-reports/settlements"],
  "exchange-rates": ["/payment-reports/exchange-rates"],
  reconciliation: ["/payment-reports/reconciliation", "/finance/reconciliation", "/finance/reconciliation/{run_id}"],
  "finance-audit": ["/finance/audit"],
};

/** Revalidates cached data whenever a report tab mounts without focus polling or automatic retries. */
export const reportQueryPolicy = { retry: false, staleTime: 30_000, refetchOnMount: "always" as const, refetchOnWindowFocus: false };

export const reportCategoryLabels: Record<ReportCategory, string> = {
  payments: "Payment Reports",
  refunds: "Refund Reports",
  currencies: "Currency Reports",
  tax: "Tax Reports",
  settlements: "Merchant Settlement Reports",
  "exchange-rates": "Exchange Rate Reports",
  reconciliation: "Reconciliation Reports",
  "finance-audit": "Finance Audit History",
};

export type ReportCategoryDefinition = {
  description: string;
  columns: readonly string[];
};

/** Describes the backend fields expected for each report without inventing report rows. */
export const reportCategoryDefinitions: Record<ReportCategory, ReportCategoryDefinition> = {
  payments: {
    description: "Payment volume and status reporting will remain separated by currency.",
    columns: ["Date", "Payment status", "Gateway", "Transaction count", "Amount / currency"],
  },
  refunds: {
    description: "Refund activity and processing outcomes will be supplied by the Refunds API.",
    columns: ["Date", "Refund status", "Enterprise", "Refund count", "Amount / currency"],
  },
  currencies: {
    description: "Currency reporting requires an authoritative reporting currency and conversion basis.",
    columns: ["Currency", "Selling amount", "Payment amount", "Reporting basis", "Record count"],
  },
  tax: {
    description: "Tax reporting will preserve jurisdiction, classification and currency context.",
    columns: ["Country / region", "Tax type", "Taxable amount", "Tax collected", "Currency"],
  },
  settlements: {
    description: "Settlement reporting will keep gross amounts, deductions and net payouts separate.",
    columns: ["Settlement date", "Enterprise", "Gross", "Deductions / fees", "Net payout / currency"],
  },
  "exchange-rates": {
    description: "Exchange-rate reports will show source and effective time without locally calculating rates.",
    columns: ["Currency pair", "Rate source", "Effective time", "Applied rate", "Override"],
  },
  reconciliation: {
    description: "Reconciliation reports compare authoritative internal and gateway records.",
    columns: ["Reference", "Mismatch type", "Internal amount", "Gateway amount", "Status"],
  },
  "finance-audit": {
    description: "Finance audit history is read-only and will preserve administrator and change metadata.",
    columns: ["Administrator", "Action", "Affected entity", "Previous value", "Updated value", "Timestamp"],
  },
};

export const reconciliationMismatchTypes = [
  "missing_internal",
  "missing_gateway",
  "amount_mismatch",
  "status_mismatch",
  "fee_mismatch",
  "currency_mismatch",
  "duplicate",
] as const;

export type ReconciliationMismatchType = (typeof reconciliationMismatchTypes)[number];

export const reconciliationMismatchLabels: Record<ReconciliationMismatchType, string> = {
  missing_internal: "Missing internal record",
  missing_gateway: "Missing gateway record",
  amount_mismatch: "Amount mismatch",
  status_mismatch: "Status mismatch",
  fee_mismatch: "Fee mismatch",
  currency_mismatch: "Currency mismatch",
  duplicate: "Duplicate",
};

/** Returns a readable label while preserving an unknown backend mismatch type. */
export function getReconciliationMismatchLabel(type: string): string {
  return reconciliationMismatchLabels[type as ReconciliationMismatchType] ?? type;
}

/** No financial report rows or audit records are fabricated before API integration. */
export const reportPreviewRows: readonly never[] = [];

/** Values supported by the report screen; each endpoint receives only its declared subset. */
export type AppliedReportFilters = {
  date_from?: string;
  date_to?: string;
  tenant_id?: string;
  status?: string;
  currency?: string;
  quote?: string;
  group_by?: string;
  entity_type?: string;
  entity_id?: string;
  action?: string;
  actor_id?: string;
  tax_source?: string;
  provider?: string;
  country?: string;
  state?: string;
  tax_type?: string;
  tax_exempt?: string;
  reverse_charge?: string;
};

function reportDateTime(value: string | undefined, endOfDay: boolean): string | undefined {
  if (!value) return undefined;
  const timestamp = Date.parse(`${value}${endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z"}`);
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp).toISOString();
}

/** Builds a report request from only filters declared for the selected resource. */
export function buildReportParams(category: "payments", filters: AppliedReportFilters, page?: number, pageSize?: number): PaymentReportParams;
export function buildReportParams(category: "refunds", filters: AppliedReportFilters, page?: number, pageSize?: number): RefundReportParams;
export function buildReportParams(category: "settlements", filters: AppliedReportFilters, page?: number, pageSize?: number): SettlementReportParams;
export function buildReportParams(category: "currencies", filters: AppliedReportFilters): CurrencyReportParams;
export function buildReportParams(category: "exchange-rates", filters: AppliedReportFilters): ExchangeRateReportParams;
export function buildReportParams(category: "tax", filters: AppliedReportFilters): TaxReportParams;
export function buildReportParams(category: "reconciliation", filters: AppliedReportFilters): ReconciliationReportParams;
export function buildReportParams(category: "finance-audit", filters: AppliedReportFilters, page?: number, pageSize?: number): AuditListParams;
export function buildReportParams(category: ReportCategory, filters: AppliedReportFilters, page = 1, pageSize = 25): PaymentReportParams | RefundReportParams | SettlementReportParams | CurrencyReportParams | ExchangeRateReportParams | TaxReportParams | ReconciliationReportParams | AuditListParams {
  const params: Record<string, string | number | boolean> = {};
  const copy = (target: string, source: keyof AppliedReportFilters) => {
    const value = filters[source];
    if (value) params[target] = value;
  };
  if (["payments", "refunds", "settlements", "currencies", "tax", "reconciliation", "finance-audit", "exchange-rates"].includes(category)) {
    const dateFrom = reportDateTime(filters.date_from, false);
    const dateTo = reportDateTime(filters.date_to, true);
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
  }
  if (["payments", "refunds", "settlements", "currencies", "tax", "finance-audit"].includes(category)) copy("tenant_id", "tenant_id");
  if (["payments", "refunds", "settlements"].includes(category)) copy("status", "status");
  if (category === "payments") copy("currency", "currency");
  if (category === "exchange-rates") copy("quote", "quote");
  if (category === "tax") {
    copy("group_by", "group_by");
    copy("tax_source", "tax_source");
    copy("provider", "provider");
    copy("country", "country");
    copy("state", "state");
    copy("tax_type", "tax_type");
    for (const key of ["tax_exempt", "reverse_charge"] as const) {
      const value = filters[key];
      if (value === "true" || value === "false") params[key] = value === "true";
    }
  }
  if (category === "finance-audit") {
    copy("entity_type", "entity_type");
    copy("entity_id", "entity_id");
    copy("action", "action");
    copy("actor_id", "actor_id");
  }
  if (["payments", "refunds", "settlements", "finance-audit"].includes(category)) {
    params.page = page;
    params.page_size = pageSize;
  }
  return params as PaymentReportParams | RefundReportParams | SettlementReportParams | CurrencyReportParams | ExchangeRateReportParams | TaxReportParams | ReconciliationReportParams | AuditListParams;
}

/** Builds export query parameters without page limits or unsupported audit-export assumptions. */
export function buildReportExportParams(category: ReportCategory, filters: AppliedReportFilters, format: "csv" | "json"): URLSearchParams | null {
  let values: Readonly<Record<string, string | number | boolean>> = {};
  switch (category) {
    case "payments": values = { ...buildReportParams("payments", filters, 1, 25) }; break;
    case "refunds": values = { ...buildReportParams("refunds", filters, 1, 25) }; break;
    case "settlements": values = { ...buildReportParams("settlements", filters, 1, 25) }; break;
    case "currencies": values = { ...buildReportParams("currencies", filters) }; break;
    case "tax": values = { ...buildReportParams("tax", filters) }; break;
    case "exchange-rates": values = { ...buildReportParams("exchange-rates", filters) }; break;
    case "reconciliation": values = { ...buildReportParams("reconciliation", filters) }; break;
    case "finance-audit": return null;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (key !== "page" && key !== "page_size" && value !== undefined) params.set(key, String(value));
  }
  params.set("format", format);
  return params;
}

export function getReportTruncation(totalRows: number, returnedRows: number): { totalRows: number; returnedRows: number } | null {
  return totalRows > returnedRows ? { totalRows, returnedRows } : null;
}

const safeReportKey = /^(reference|payment_id|refund_id|settlement_id|invoice_id|tenant_id|enterprise_id|tenant_name|enterprise_name|merchant_name|entity_id|actor_id|actor_name|date|date_from|date_to|timestamp|[a-z0-9_]*_at|period_start|period_end|action|entity_type|actor_role|reason|group_by|resolved|[a-z0-9_]*(?:amount|total|base|collected|paid|pending|failed|refund|deduction|gross|net|count|rate|fee|tax|commission|currency|status|type|kind|provider|gateway|source|issue|matched|mismatched)[a-z0-9_]*)$/i;

/** Returns only non-sensitive scalar fields for generic backend report rows. */
export function getSafeReportFields(record: Readonly<Record<string, unknown>>): readonly (readonly [string, string])[] {
  return Object.entries(record)
    .filter(([key, value]) => safeReportKey.test(key) && (
      typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null
      || (isTaxCurrencyMapField(key) && isRecord(value))
    ))
    .map(([key, value]) => [key, value === null ? "—" : isTaxCurrencyMapField(key) && isRecord(value) ? formatTaxCurrencyAmounts(value) : String(value)] as const);
}

function isTaxCurrencyMapField(field: string): boolean {
  return ["taxable_amount", "tax_amount", "reverse_charge_taxable", "exempt_taxable"].includes(field);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function formatTaxCurrencyAmounts(value: Record<string, unknown>): string {
  const amounts = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return amounts.length ? amounts.map(([currency, amount]) => `${amount} ${currency}`).join(" · ") : "—";
}

const REPORT_FIELD_LABELS: Readonly<Record<string, string>> = {
  id: "Record ID",
  payment_id: "Payment ID",
  refund_id: "Refund ID",
  settlement_id: "Settlement ID",
  invoice_id: "Invoice ID",
  reference: "Reference",
  tenant_id: "Enterprise",
  enterprise_id: "Enterprise ID",
  tenant_name: "Enterprise",
  enterprise_name: "Enterprise",
  merchant_name: "Enterprise",
  entity_id: "Record / reference",
  actor_id: "Administrator ID",
  actor_name: "Administrator",
  actor_role: "Administrator role",
  purchase_type: "Purchase type",
  entity_type: "Entity type",
  base_currency: "Stored base currency",
  charge_currency: "Charge currency",
  item_currency: "Item currency",
  created_at: "Created at",
  updated_at: "Updated at",
  paid_at: "Paid at",
  period_start: "Period start",
  period_end: "Period end",
  total_rows: "Total records",
  total_count: "Total records",
};
const REPORT_FIELD_VALUE_LABELS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  action: {
    agreement_created: "Agreement created",
    agreement_issued: "Agreement issued",
    agreement_withdrawn: "Agreement withdrawn",
    clearing_verified: "Payment clearing verified",
    coupon_created: "Coupon created",
    exchange_rate_set: "Exchange rate updated",
    exchange_rates_refreshed: "Exchange rates refreshed",
    invoice_template_saved: "Invoice template saved",
    payment_policy_updated: "Payment policy updated",
    plan_created: "Subscription plan created",
    tax_provider_config_saved: "Tax provider settings saved",
    tax_rule_created: "Tax rule created",
  },
  actor_role: { system: "Automated" },
  provider: { stripe_tax: "Stripe Tax" },
  purchase_type: {
    cart_order: "Product order",
    event_order: "Event order",
    product: "Product",
    service: "Service",
    service_order: "Service order",
    training_order: "Training order",
  },
  tax_source: {
    manual: "Manual calculation",
    manual_fallback: "Manual backup",
    third_party: "Provider calculation",
  },
};

/** Converts a backend field name to a readable label, including common finance-specific aliases. */
export function reportFieldLabel(field: string): string {
  const knownLabel = REPORT_FIELD_LABELS[field.toLowerCase()];
  if (knownLabel) return knownLabel;

  const statusChange = field.match(/^(before|after)_(.+)$/i);
  if (statusChange && statusChange[2]?.endsWith("_status")) {
    const changeLabel = statusChange[1]?.toLowerCase() === "before" ? "Previous" : "Updated";
    const statusLabel = reportFieldLabel(statusChange[2]);
    return `${changeLabel} ${statusLabel[0]?.toLowerCase() ?? ""}${statusLabel.slice(1)}`;
  }

  return field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b(id|api|gst|vat|usd|inr|eur|gbp)\b/gi, (token) => token.toUpperCase())
    .replace(/^./, (character) => character.toUpperCase());
}

/** Turns known backend enum values into readable labels while preserving unknown values. */
export function formatReportEnumValue(field: string, value: string): string {
  if (field === "currency" || field.endsWith("_currency")) return value.toUpperCase();
  if ((field === "country" || field === "state") && /^[a-z]{2,3}$/i.test(value)) return value.toUpperCase();
  const knownValueLabel = REPORT_FIELD_VALUE_LABELS[field]?.[value.toLowerCase().replace(/[ .-]+/g, "_")];
  if (knownValueLabel) return knownValueLabel;

  const acronyms: Readonly<Record<string, string>> = {
    api: "API",
    cgst: "CGST",
    gst: "GST",
    igst: "IGST",
    sgst: "SGST",
    tcs: "TCS",
    tds: "TDS",
    vat: "VAT",
  };
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[._-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => acronyms[word.toLowerCase()] ?? word[0]!.toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/** Maps HTTP failures to safe, user-facing report error categories. */
export function reportErrorKey(status?: number): "sessionExpired" | "accessDenied" | "notFound" | "invalidRequest" | "unavailable" {
  if (status === 401) return "sessionExpired";
  if (status === 403) return "accessDenied";
  if (status === 404) return "notFound";
  if (status === 422) return "invalidRequest";
  return "unavailable";
}
