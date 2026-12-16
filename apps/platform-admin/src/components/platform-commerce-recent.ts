import type { OverviewQueryParams, RecentTransactionFilterValues } from "./platform-commerce-overview";

/** Minimal backend payment fields required by the Recent Transactions preview. */
export interface RecentPaymentInput {
  id: string;
  status: string;
  status_label?: string | null;
  purchase_type?: string | null;
  tenant_id?: string | null;
  customer_name?: string | null;
  user_name?: string | null;
  buyer_name?: string | null;
  customer_email?: string | null;
  total_amount: string;
  item_currency: string;
  created_at?: string | null;
}

/** A normalized row rendered by the Recent Transactions table. */
export interface RecentTransactionRow {
  id: string;
  customer: string;
  customerEmail: string;
  enterprise: string;
  module: string;
  amount: string;
  currency: string;
  status: string;
  statusLabel: string;
  createdAt: string | null;
  href: string;
}

export type RecentTransactionsState = "loading" | "error" | "ready";

const PAYMENT_STATUS_LABEL_KEYS: Readonly<Record<string, string>> = {
  paid: "succeeded",
  pending: "processing",
  created: "created",
  requires_action: "requiresAction",
  requires_payment_method: "requiresPaymentMethod",
  processing: "processing",
  authorized: "authorized",
  succeeded: "succeeded",
  partially_refunded: "partiallyRefunded",
  refunded: "refunded",
  failed: "failed",
  cancelled: "cancelled",
  expired: "expired",
  review: "review",
  on_hold: "onHold",
};

/** Returns the localized status label key for known payment statuses. */
export function getRecentTransactionStatusLabelKey(status: string): string | null {
  return PAYMENT_STATUS_LABEL_KEYS[status.trim().toLowerCase()] ?? null;
}

/** Builds documented payment-list params from the applied scope and transaction filters. */
export function buildRecentTransactionsParams(
  filters: OverviewQueryParams,
  transactionFilters: RecentTransactionFilterValues = { status: "", currency: "", module: "" },
): OverviewQueryParams & { status?: string; currency?: string; purchase_type?: string; page: number; page_size: number } {
  const currency = transactionFilters.currency.trim();
  return {
    ...filters,
    ...(transactionFilters.status ? { status: transactionFilters.status } : {}),
    ...(currency ? { currency: currency.toUpperCase() } : {}),
    ...(transactionFilters.module ? { purchase_type: transactionFilters.module } : {}),
    page: 1,
    page_size: 5,
  };
}

function firstNonEmpty(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "—";
}

/** Maps backend payment rows to deterministic preview rows without numeric coercion. */
export function buildRecentTransactionRows(payments: readonly RecentPaymentInput[]): RecentTransactionRow[] {
  return payments.map((payment) => ({
    id: payment.id,
    customer: firstNonEmpty(payment.customer_name, payment.user_name, payment.buyer_name, "Not supplied"),
    customerEmail: firstNonEmpty(payment.customer_email),
    enterprise: firstNonEmpty(payment.tenant_id, "Not supplied"),
    module: firstNonEmpty(payment.purchase_type).replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    amount: payment.total_amount,
    currency: payment.item_currency,
    status: payment.status,
    statusLabel: firstNonEmpty(payment.status_label, payment.status).replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    createdAt: payment.created_at ?? null,
    href: `/commerce/transactions?id=${encodeURIComponent(payment.id)}`,
  }));
}

/** Resolves the single render state so loading, error and empty never overlap. */
export function getRecentTransactionsState(isLoading: boolean, isError: boolean): RecentTransactionsState {
  if (isLoading) return "loading";
  if (isError) return "error";
  return "ready";
}

/** True when the preview is ready but the backend returned no rows. */
export function isRecentTransactionsEmpty(state: RecentTransactionsState, rowCount: number): boolean {
  return state === "ready" && rowCount === 0;
}
