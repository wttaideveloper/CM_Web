import type { CommerceDateRangeParams, CommercePageParams, CommercePageResponse, CommerceRecord } from "./common.types";

export interface CommerceReportDateParams extends CommerceDateRangeParams {
  tenant_id?: string;
}

/** Commerce overview with base amounts grouped by their stored currency. */
export interface CommerceOverview {
  base_currency: string | null;
  mixed_base_currencies: boolean;
  totals_by_base_currency: readonly OverviewBaseTotals[];
  period: OverviewPeriod;
  payments: OverviewPayments;
  refunds: OverviewRefunds;
  tax: OverviewTax;
  settlements: OverviewSettlements;
  needs_attention: OverviewAttention;
}

/** Requested interval reported by the backend. */
export interface OverviewPeriod {
  date_from?: string | null;
  date_to?: string | null;
}

/** Payment counts and base-currency amounts from the Commerce overview. */
export interface OverviewPayments {
  total: number;
  paid: number;
  waiting: number;
  failed: number;
  under_review: number;
  closed_unpaid: number;
  by_status: Readonly<Record<string, number>>;
  base_collected: string | null;
  base_refunded: string | null;
  base_net: string | null;
  success_rate_percent: number | null;
}

/** Refund counts and base-currency amounts from the Commerce overview. */
export interface OverviewRefunds {
  total: number;
  open: number;
  completed: number;
  failed: number;
  rejected: number;
  overdue: number;
  escalated: number;
  by_status: Readonly<Record<string, number>>;
  base_refunded: string | null;
  base_open_amount: string | null;
}

/** Tax amounts from the Commerce overview; amounts are null for mixed currencies. */
export interface OverviewTax {
  base_collected: string | null;
  base_refunded: string | null;
  base_net: string | null;
}

/** Settlement amounts grouped in the currency returned by the backend. */
export interface OverviewSettlementCurrency {
  currency: string;
  pending_net: string;
  paid_net: string;
}

/** Payments and base amount waiting to be included in a settlement. */
export interface OverviewAwaiting {
  payments: number;
  base_amount: string | null;
}

/** Settlement counts, currency-specific net amounts, and awaiting settlements. */
export interface OverviewSettlements {
  total: number;
  pending: number;
  paid: number;
  failed: number;
  on_hold: number;
  by_status: Readonly<Record<string, number>>;
  by_currency: readonly OverviewSettlementCurrency[];
  awaiting_settlement: OverviewAwaiting;
}

/** Actionable counts returned for the requested Commerce overview scope. */
export interface OverviewAttention {
  payments_under_review: number;
  payments_needing_reconciliation: number;
  refunds_overdue: number;
  refunds_failed: number;
  settlements_failed: number;
  settlements_on_hold: number;
  open_reconciliation_mismatches: number | null;
}

/** Overview monetary totals for one stored base currency. */
export interface OverviewBaseTotals extends CommerceRecord {
  base_currency: string;
  collected: string;
  refunded: string;
  net: string;
  completed_refunds: string;
  open_refunds: string;
  tax_collected: string;
  tax_refunded: string;
  tax_net: string;
  awaiting_settlement: string;
}

export interface PaymentReportParams extends CommerceReportDateParams {
  status?: string;
  currency?: string;
  format?: "json" | "csv";
  page?: number;
  page_size?: number;
}

export interface RefundReportParams extends CommerceReportDateParams {
  status?: string;
  format?: "json" | "csv";
  page?: number;
  page_size?: number;
}

export interface SettlementReportParams extends CommerceReportDateParams {
  status?: string;
  format?: "json" | "csv";
  page?: number;
  page_size?: number;
}

export interface CurrencyReportParams extends CommerceReportDateParams {
  format?: "json" | "csv";
}

export interface ExchangeRateReportParams extends CommerceDateRangeParams {
  quote?: string;
  format?: "json" | "csv";
}

export interface ReconciliationReportParams extends CommerceDateRangeParams {
  format?: "json" | "csv";
}

/** Payment report response with totals separated by stored base currency. */
export interface PaymentReportOut {
  base_currency: string | null;
  mixed_base_currencies: boolean;
  totals_by_base_currency: readonly PaymentBaseTotals[];
  rows: readonly PaymentReportRow[];
  total_rows: number;
  page: number;
  page_size: number;
  totals: PaymentReportTotals;
}

/** Payment row including its payment-time base amount and currency. */
export interface PaymentReportRow extends CommerceRecord {
  base_currency: string;
  base_total: string;
}

/** Backend totals for a payment report; monetary base totals are null when mixed. */
export interface PaymentReportTotals extends CommerceRecord {
  payments: number;
  paid: number;
  failed: number;
  base_collected: string | null;
  base_refunded: string | null;
  base_tax: string | null;
}

/** Payment report totals grouped by each payment's stored base currency. */
export interface PaymentBaseTotals extends CommerceRecord {
  base_currency: string;
  paid: number;
  base_collected: string;
  base_refunded: string;
  base_tax: string;
}

/** Refund report response with totals separated by stored base currency. */
export interface RefundReportOut {
  base_currency: string | null;
  mixed_base_currencies: boolean;
  totals_by_base_currency: readonly RefundBaseTotals[];
  rows: readonly RefundReportRow[];
  total_rows: number;
  page: number;
  page_size: number;
  totals: RefundReportTotals;
}

/** Refund row including the base amount and currency stored on its payment. */
export interface RefundReportRow extends CommerceRecord {
  base_currency: string;
  base_amount: string;
}

/** Backend totals for a refund report; the base refund total is null when mixed. */
export interface RefundReportTotals extends CommerceRecord {
  refunds: number;
  completed: number;
  open: number;
  escalated: number;
  base_refunded: string | null;
}

/** Refund report totals grouped by each payment's stored base currency. */
export interface RefundBaseTotals extends CommerceRecord {
  base_currency: string;
  completed: number;
  base_refunded: string;
}

export interface SettlementReportOut {
  rows: readonly CommerceRecord[];
  total_rows: number;
  page: number;
  page_size: number;
  totals: CommerceRecord;
}

/** Currency report row grouped by charge and stored base currencies. */
export interface CurrencyReportRow extends CommerceRecord {
  currency: string;
  payments: number;
  charge_total: string;
  tax: string;
  refunded: string;
  base_currency: string;
  base_total: string;
  rate_min: string;
  rate_max: string;
}

/** Currency report response with stored base-currency grouping metadata. */
export interface CurrencyReportOut {
  base_currency: string | null;
  mixed_base_currencies: boolean;
  totals_by_base_currency: readonly CurrencyBaseTotals[];
  rows: readonly CurrencyReportRow[];
  totals: CommerceRecord;
}

/** Currency report totals grouped by each payment's stored base currency. */
export interface CurrencyBaseTotals extends CommerceRecord {
  base_currency: string;
  payments: number;
  base_total: string;
}

export interface ExchangeRateReportOut {
  base_currency: string;
  summary: readonly CommerceRecord[];
  rows: readonly CommerceRecord[];
  total_rows: number;
}

export interface ReconciliationReportOut {
  rows: readonly CommerceRecord[];
  by_issue: readonly CommerceRecord[];
  totals: CommerceRecord;
}

export interface AuditListParams extends CommercePageParams, CommerceDateRangeParams {
  entity_type?: string;
  entity_id?: string;
  action?: string;
  actor_id?: string;
  tenant_id?: string;
}

export interface AuditEntryResponse {
  id: string;
  actor_id?: string | null;
  actor_name?: string | null;
  actor_role?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  tenant_id?: string | null;
  before?: CommerceRecord | null;
  after?: CommerceRecord | null;
  reason?: string | null;
  created_at: string;
}

export type AuditListResponse = CommercePageResponse<AuditEntryResponse>;

export type ReconciliationRunListParams = CommercePageParams;

export interface ReconciliationRunResponse {
  id: string;
  kind: string;
  provider?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  total_rows: number;
  matched: number;
  mismatched: number;
  created_by?: string | null;
  created_at: string;
  items?: readonly CommerceRecord[] | null;
}

export interface ReconciliationRunListResponse {
  items: readonly ReconciliationRunResponse[];
  total: number;
}

export interface ReconciliationRunDetailsParams {
  issue?: string;
  resolved?: boolean;
}