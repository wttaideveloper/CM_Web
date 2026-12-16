import type { CommerceOverview, OverviewBaseTotals } from "@ihp/commerce";

/** Draft filter values exposed by the Overview controls. */
export type OverviewFilterValues = {
  from: string;
  to: string;
  enterprise: string;
};

/** Returns whether a supplied Overview date range is malformed or reversed. */
export function hasInvalidOverviewDateRange(filters: Pick<OverviewFilterValues, "from" | "to">): boolean {
  if ((filters.from && !isValidDateInput(filters.from)) || (filters.to && !isValidDateInput(filters.to))) return true;
  return Boolean(filters.from && filters.to && filters.from > filters.to);
}

function isValidDateInput(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= (daysInMonth[month - 1] ?? 0);
}

/** Filters supported by the recent-payment endpoint in addition to the overview scope. */
export type RecentTransactionFilterValues = {
  status: string;
  currency: string;
  module: string;
};

/** Filters that can be carried to a payment or report drill-down. */
export type OverviewDrilldownFilters = OverviewFilterValues & Partial<RecentTransactionFilterValues>;

/** Supported query parameters for the deployed Overview report endpoint. */
export type OverviewQueryParams = {
  date_from?: string;
  date_to?: string;
  tenant_id?: string;
};

/** Whether the backend returned grouped monetary totals, without combining currencies. */
export type OverviewCurrencyTotals =
  | { status: "available"; groups: readonly OverviewBaseTotals[] }
  | { status: "unavailable"; groups: readonly [] };

/** Returns the backend's grouped totals unchanged; an empty response stays unavailable. */
export function getOverviewCurrencyTotals(overview: CommerceOverview): OverviewCurrencyTotals {
  return overview.totals_by_base_currency.length
    ? { status: "available", groups: overview.totals_by_base_currency }
    : { status: "unavailable", groups: [] };
}

/** Converts UI filter values to the exact report endpoint parameter names. */
export function buildOverviewQueryParams(filters: OverviewFilterValues): OverviewQueryParams {
  return {
    ...(filters.from ? { date_from: filters.from } : {}),
    ...(filters.to ? { date_to: filters.to } : {}),
    ...(filters.enterprise.trim() ? { tenant_id: filters.enterprise.trim() } : {}),
  };
}

/** Displays an integer payment count from the backend response. */
export function getPaymentPerformanceCount(
  overview: CommerceOverview,
  field: "paid" | "waiting" | "failed",
): string | null {
  const value = overview.payments[field];
  return Number.isSafeInteger(value) && value >= 0 ? String(value) : null;
}

/** Formats the backend-provided percentage without deriving it from payment counts. */
export function formatPaymentSuccessRate(value: number | null | undefined, locale: string): string | null {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0 || value > 100) return null;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)}%`;
}

function parseCount(value: number | null): number | null {
  return value !== null && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** A labeled backend attention count shown on the Overview page. */
export type NeedsAttentionMetric = {
  labelKey: string;
  value: string;
  href: string;
};

const NEEDS_ATTENTION_FIELDS = [
  ["payments_under_review", "paymentsUnderReview", "/commerce/transactions?status=review"],
  ["payments_needing_reconciliation", "paymentsNeedingReconciliation", "/commerce/transactions?needs_reconciliation=true"],
  ["refunds_overdue", "refundsOverdue", "/commerce/refunds?overdue=true"],
  ["refunds_failed", "refundsFailed", "/commerce/refunds?status=failed"],
  ["settlements_failed", "settlementsFailed", "/commerce/settlements?status=failed"],
  ["settlements_on_hold", "settlementsOnHold", "/commerce/settlements?status=on_hold"],
  ["open_reconciliation_mismatches", "openReconciliationMismatches", "/commerce/reports?tab=reconciliation"],
] as const;

/** Counts returned by the tax provider logs endpoint for the selected scope. */
export type TaxProviderIssueCounts = {
  transactionFailures: number;
  reversalFailures: number;
  blockedCalculations: number;
};

const TAX_ATTENTION_FIELDS = [
  ["transactionFailures", "taxTransactionFailures", "/commerce/tax"],
  ["reversalFailures", "taxReversalFailures", "/commerce/tax"],
  ["blockedCalculations", "taxBlockedCalculations", "/commerce/tax"],
] as const;

/** Counts that need monitoring on the Overview page. */
export type NeedsAttentionSummary = {
  metrics: readonly NeedsAttentionMetric[];
  hasUnreportedMetrics: boolean;
};

/** Keeps only actionable attention counts and distinguishes missing data from a clear state. */
export function getNeedsAttentionSummary(
  value: CommerceOverview["needs_attention"],
  taxIssues?: TaxProviderIssueCounts | null,
  taxIssuesUnavailable = false,
): NeedsAttentionSummary {
  const metrics: NeedsAttentionMetric[] = [];
  let hasUnreportedMetrics = taxIssuesUnavailable;
  for (const [field, label, href] of NEEDS_ATTENTION_FIELDS) {
    const count = parseCount(value[field]);
    if (count === null) {
      hasUnreportedMetrics = true;
    } else if (count > 0) {
      metrics.push({ labelKey: label, value: String(count), href });
    }
  }
  if (taxIssues) {
    for (const [field, label, href] of TAX_ATTENTION_FIELDS) {
      const count = parseCount(taxIssues[field]);
      if (count === null) {
        hasUnreportedMetrics = true;
      } else if (count > 0) {
        metrics.push({ labelKey: label, value: String(count), href });
      }
    }
  }
  return { metrics, hasUnreportedMetrics };
}

/** Carries applied filters to a drill-down only when the target route supports them. */
export function buildCommerceDrilldownHref(href: string, filters: OverviewDrilldownFilters): string {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  if (path === "/commerce/reports" || path === "/commerce/tax") {
    if (filters.from) params.set("date_from", filters.from);
    if (filters.to) params.set("date_to", filters.to);
    if (path === "/commerce/tax" && filters.enterprise.trim()) params.set("tenant_id", filters.enterprise.trim());
  } else {
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.enterprise.trim()) params.set(path === "/commerce/transactions" ? "enterprise" : "tenant_id", filters.enterprise.trim());
    if (path === "/commerce/transactions") {
      if (filters.currency) params.set("currency", filters.currency.toUpperCase());
      if (filters.module) params.set("purchase_type", filters.module);
      if (filters.status && !params.has("status")) params.set("status", filters.status);
    }
  }
  const queryString = params.toString();
  return queryString ? `${path}?${queryString}` : path;
}
