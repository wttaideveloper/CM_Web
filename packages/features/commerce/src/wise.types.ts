export type WiseFundingMode = "manual" | "gateway_settlement";
export type WiseAccountStatus = "active" | "not_actionable";
export type WiseSweepStatus = "submitting" | "pending" | "completed" | "cancelled" | "reversed" | "failed" | "unknown";
export type WiseSweepReconcileOutcome = "completed" | "failed" | "cancelled" | "reversed";

/** Backend status and effective Wise configuration returned by the Wise integration. */
export interface WiseStatus {
  configured: boolean;
  reachable: boolean;
  mode: "sandbox" | "live";
  webhook_ready: boolean;
  wise_funding_mode: WiseFundingMode;
  wise_account_country: string | null;
  wise_account_country_source: string | null;
  wise_target_sweep_currency: string | null;
  wise_target_sweep_currency_source: string | null;
  configured_account_country: string | null;
  configured_target_sweep_currency: string | null;
  unsupported_countries: string[];
  multi_currency_supported: boolean | null;
  sweeps_supported: boolean;
  unsupported_reason: string | null;
  warnings: string[];
}

/** Exact editable fields accepted by PUT /finance/wise/settings. */
export interface WiseSettingsPayload {
  wise_account_country?: string | null;
  wise_target_sweep_currency?: string | null;
  wise_funding_mode?: WiseFundingMode | null;
  unsupported_countries?: string[] | null;
}

/** A Wise balance account. All monetary values remain backend-provided decimal strings. */
export interface WiseAccount {
  account_id: string;
  currency: string;
  balance_type: string;
  name: string | null;
  available_amount: string;
  reserved_amount: string;
  total_amount: string;
  investment_state: string;
  status: WiseAccountStatus;
  actionable: boolean;
  ineligible_reason: string | null;
  last_synced_at: string;
}

/** Offset-paginated Wise balance account response. */
export interface WiseAccountList {
  items: WiseAccount[];
  total: number;
  offset: number;
  limit: number;
}

/** Query parameters documented for GET /finance/wise/accounts. */
export interface WiseAccountListParams {
  currency?: string;
  status?: WiseAccountStatus;
  offset?: number;
  limit?: number;
}

/** Quote returned by the backend before a sweep is confirmed. */
export interface SweepQuote {
  quote_key: string;
  source_account_id: string;
  source_currency: string;
  target_currency: string;
  source_amount: string;
  target_amount: string;
  exchange_rate: string;
  fee_amount: string;
  fee_currency: string;
  quote_expires_at: string;
  warnings: string[];
}

/** Request body for POST /finance/wise/sweeps/quote. */
export interface SweepQuotePayload {
  source_account_id: string;
  amount?: string;
}

/** Request body for POST /finance/wise/sweeps. */
export interface SweepCreatePayload {
  source_account_id: string;
  amount: string;
  quote_key: string;
}

/** Exact Wise sweep response. */
export interface Sweep {
  sweep_id: string;
  status: WiseSweepStatus;
  wise_movement_id: string | null;
  source_account_id: string;
  source_currency: string;
  source_amount: string;
  target_currency: string;
  target_amount: string;
  fee_amount: string;
  fee_currency: string;
  exchange_rate: string;
  failure_message: string | null;
  note: string | null;
  can_retry: boolean;
  retry_window_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Offset-paginated Wise sweep response. */
export interface SweepList {
  items: Sweep[];
  total: number;
  offset: number;
  limit: number;
}

/** Query parameters documented for GET /finance/wise/sweeps. */
export interface SweepListParams {
  status?: WiseSweepStatus;
  source_currency?: string;
  from?: string;
  to?: string;
  offset?: number;
  limit?: number;
  format?: "json" | "csv";
}

/** Exact request body for POST /finance/wise/sweeps/{sweep_id}/reconcile. */
export interface SweepReconcilePayload {
  outcome: WiseSweepReconcileOutcome;
  note: string;
  wise_movement_id?: string;
}
