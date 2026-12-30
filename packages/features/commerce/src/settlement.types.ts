import type { CommerceDateRangeParams, CommercePageParams, CommercePageResponse, CommerceRecord } from "./common.types";

export interface SettlementListParams extends CommercePageParams, CommerceDateRangeParams {
  status?: string;
  tenant_id?: string;
}

export interface SettlementResponse {
  id: string;
  reference: string;
  tenant_id: string;
  status: string;
  period_start: string;
  period_end: string;
  currency: string;
  base_currency: string;
  exchange_rate: string;
  gross_amount: string;
  refund_amount: string;
  commission_amount: string;
  fee_amount: string;
  fixed_fee_amount: string;
  tax_collected: string;
  net_amount: string;
  items_count: number;
  payout_reference?: string | null;
  paid_at?: string | null;
  failure_reason?: string | null;
  created_at: string;
  actions?: readonly string[];
}

/** Some deployed collection responses omit page metadata; the client falls back to its requested values. */
export interface SettlementListResponse {
  items: readonly SettlementResponse[];
  total: number;
  page?: number;
  page_size?: number;
}

export interface SettlementItemResponse {
  id: string;
  kind: string;
  payment_id?: string | null;
  refund_id?: string | null;
  charge_currency: string;
  charge_amount: string;
  gross: string;
  commission: string;
  fee: string;
  fixed_fee: string;
  net: string;
  service_fee?: string;
  commission_percent?: string | null;
  commission_source?: "product" | "service" | "enterprise" | "platform_default" | "mixed";
  commission_lines?: readonly CommerceRecord[];
  exchange_rate?: string | null;
  fee_source?: "gateway" | "estimated" | null;
}

export interface SettlementDetailResponse extends SettlementResponse {
  items?: readonly SettlementItemResponse[];
}

export interface SettlementConfigParams {
  tenant_id?: string;
}

export interface SettlementConfigResponse {
  tenant_id: string;
  schedule: string;
  weekday: number;
  month_day: number;
  currency: string;
  base_currency?: string | null;
  bank_currency?: string | null;
  payout_matches_base_currency?: boolean | null;
  payout_account_configured?: boolean;
  net_by_currency?: boolean | null;
  effective_net_by_currency?: boolean | null;
  commission_percent?: string | null;
  effective_commission_percent?: string | null;
  fixed_fee: string;
  min_payout: string;
  hold: boolean;
  payout_account?: CommerceRecord | null;
  last_run_at?: string | null;
  updated_at?: string | null;
  effective_payment_gateway?: "stripe" | "razorpay" | "paypal" | "plaid" | "test" | null;
  payment_gateway?: "stripe" | "razorpay" | "paypal" | "plaid" | "test" | null;
  payment_gateway_source?: "enterprise" | "platform_default" | null;
  payment_gateway_configured?: boolean;
  effective_buyer_service_fee_enabled?: boolean;
  effective_buyer_service_fee_percent?: string;
  effective_buyer_service_fee_fixed?: string;
  effective_buyer_service_fee_currency?: string | null;
  effective_buyer_service_fee_label?: string | null;
  buyer_service_fee_taxable?: boolean;
}

export interface PayoutAttemptListParams {
  offset?: number;
  limit?: number;
}

/** Fields returned by GET /billing/payout-attempts. The current endpoint omits updated_at. */
export interface PayoutAttemptResponse {
  id: string;
  settlement_id: string;
  provider: string;
  status: string;
  gateway_reference: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface PayoutAttemptListResponse {
  items: readonly PayoutAttemptResponse[];
  total: number;
}

/** Mutation response returned by payout retry and reconcile routes. */
export interface PayoutAttemptActionResponse {
  id: string;
  status: string;
  reference: string | null;
}

/** Supported merchant payout schedules for settlement configuration updates. */
export type SettlementSchedule = "daily" | "weekly" | "monthly";

/** Masked payout bank account details accepted by the settlement configuration API. */
export interface SettlementPayoutAccount {
  bank_name?: string | null;
  holder?: string | null;
  account_last4?: string | null;
  ifsc?: string | null;
  routing?: string | null;
  swift?: string | null;
}

/** Merchant-editable fields for PUT /settlements/config (gateway assignment is permitted only in Open Mode). */
export interface SettlementConfigUpdatePayload {
  schedule?: SettlementSchedule;
  weekday?: number;
  month_day?: number;
  currency?: string;
  min_payout?: string;
  payment_gateway?: SettlementPaymentGateway | null;
  payout_account?: SettlementPayoutAccount | null;
}

/** Supported gateway identifiers for per-enterprise settlement configuration. */
export type SettlementPaymentGateway = "stripe" | "razorpay" | "paypal" | "plaid" | "test";

/** Super Admin-editable fields for PUT /settlements/config?tenant_id=<uuid> (includes platform-only fee/hold fields). */
export interface PlatformSettlementConfigUpdatePayload {
  schedule?: SettlementSchedule;
  weekday?: number;
  month_day?: number;
  currency?: string;
  net_by_currency?: boolean | null;
  min_payout?: string;
  commission_percent?: string | null;
  fixed_fee?: string;
  hold?: boolean;
  payment_gateway?: SettlementPaymentGateway | null;
  payout_account?: SettlementPayoutAccount | null;
}