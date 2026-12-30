import type { CommerceJsonValue, CommerceRecord, CommercePageParams, CommerceDateRangeParams, CommercePageResponse } from "./common.types";

export interface PaymentListParams extends CommercePageParams, CommerceDateRangeParams {
  status?: string;
  currency?: string;
  purchase_type?: string;
  purchase_id?: string;
  tenant_id?: string;
  customer_user_id?: string;
  needs_reconciliation?: boolean;
}

export interface PaymentLineOut {
  ref: string;
  description: string;
  category: string;
  tax_class?: string | null;
  quantity: number;
  unit_amount: string;
  net_amount: string;
  tax_amount: string;
  gross_amount: string;
  charge_net_amount: string;
  charge_tax_amount: string;
  charge_gross_amount: string;
  taxes?: readonly CommerceRecord[];
}

export interface TaxBreakdownRow {
  tax_type: string;
  name: string;
  rate: string;
  country: string;
  state?: string | null;
  taxable_amount: string;
  tax_amount: string;
}

export interface PaymentRisk {
  score?: number | null;
  decision?: string | null;
  reasons?: readonly string[];
}

export interface PaymentResponse {
  id: string;
  status: string;
  status_label: string;
  purchase_type: string;
  purchase_id: string;
  attempt_no: number;
  retry_of_id?: string | null;
  tenant_id?: string | null;
  customer_user_id?: string | null;
  customer_email?: string | null;
  customer_name?: string | null;
  user_name?: string | null;
  buyer_name?: string | null;
  provider: string;
  capture_method: string;
  item_currency: string;
  subtotal_amount: string;
  tax_amount: string;
  total_amount: string;
  charge_currency: string;
  charge_subtotal: string;
  charge_tax: string;
  charge_total: string;
  service_fee_amount?: string | null;
  charge_service_fee?: string | null;
  charge_service_fee_tax?: string | null;
  service_fee_refundable?: boolean;
  service_fee_breakdown?: ServiceFeeBreakdown | null;
  exchange_rate: string;
  base_currency: string;
  base_total: string;
  refunded_amount: string;
  refundable_amount: string;
  method_brand?: string | null;
  method_last4?: string | null;
  failure_code?: string | null;
  failure_message?: string | null;
  next_action?: CommerceRecord | null;
  invoice_id?: string | null;
  payment_intent_id?: string | null;
  client_secret?: string | null;
  key_id?: string | null;
  order_id?: string | null;
  amount?: string | null;
  name?: string | null;
  email?: string | null;
  test_tokens?: readonly string[] | null;
  lines: readonly PaymentLineOut[];
  tax_breakdown: readonly TaxBreakdownRow[];
  reverse_charge?: boolean;
  is_tax_exempt?: boolean;
  billing?: CommerceRecord | null;
  risk?: PaymentRisk | null;
  needs_reconciliation?: boolean;
  expires_at?: string | null;
  authorized_at?: string | null;
  captured_at?: string | null;
  failed_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  updated_at?: string | null;
  actions?: readonly string[];
}

/** Exact response contract for GET /billing/policy. */
export interface PaymentPolicyResponse {
  enterprise_gateway_selection: boolean;
  platform_gateway: "stripe" | "razorpay" | "paypal" | "plaid" | "test";
  settlement_mode: "manual" | "automatic";
  hold_days: number;
  saved_methods_enabled: boolean;
}

/** Exact response contract for GET /billing/payments/{payment_id}/eligibility. */
export interface PaymentEligibilityResponse {
  eligible: boolean;
  eligible_at: string | null;
  reasons: readonly string[];
}

export type PaymentListResponse = CommercePageResponse<PaymentResponse>;

/** The deployed gateway transaction endpoint has an unconstrained JSON response schema. */
export type PaymentGatewayTransactionHistory = CommerceJsonValue;

/** Payment verification payload variants for POST /payments/{id}/verify. */
export type PaymentVerifyPayload =
  | { payment_intent_id: string }
  | { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
  | { test_token: string };

/** Billing and tax address fields accepted by POST /payments/quote and POST /payments. */
export interface PaymentBilling {
  name?: string | null;
  email?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  postal_code?: string | null;
  address_line1?: string | null;
  address_line2?: string | null;
  tax_id?: string | null;
  is_business: boolean;
}

/** Backend-authoritative payment quote request. The amount is never supplied by the client. */
export interface PaymentRequest {
  purchase_type: "cart_order" | "event_order" | "service_order" | "training_order" | "custom" | "subscription_cycle" | "provider_verification";
  purchase_id?: string | null;
  currency?: string | null;
  saved_method_id?: string | null;
  return_url?: string | null;
  billing?: PaymentBilling | null;
  coupon_code?: string | null;
  quote_key?: string | null;
  items?: readonly CommerceRecord[] | null;
  item_currency?: string | null;
  customer_user_id?: string | null;
  customer_email?: string | null;
  tenant_id?: string | null;
  description?: string | null;
  prices_include_tax?: boolean;
  capture_method?: "automatic" | "manual";
}

/** Backend tax totals for checkout; monetary values are decimal strings. */
export interface TaxSummary {
  tax_source: "third_party" | "manual_fallback" | "manual";
  provider: "stripe_tax" | "manual";
  calculation_id?: string | null;
  tax_lines: readonly CommerceRecord[];
  tax_total: string;
  subtotal: string;
  discount: string;
  grand_total: string;
  service_fee?: string;
  currency: string;
  tax_exempt: boolean;
  reverse_charge: boolean;
}

/** Backwards-compatible type name for tax data nested in a payment quote. */
export type QuoteTaxSummary = TaxSummary;

/** Buyer-facing fee metadata returned with payment quotes and payment details. */
export interface ServiceFeeBreakdown {
  label: string;
  rate_percent: string;
  fixed_amount: string;
  taxable: boolean;
  source: string;
}

/** Exact quote fields used before a customer confirms a payment. */
export interface QuoteResponse {
  gateway: "stripe" | "razorpay" | "paypal" | "plaid" | "test";
  item_currency: string;
  charge_currency: string;
  exchange_rate: string;
  rate_updated_at?: string | null;
  subtotal_amount: string;
  tax_amount: string;
  total_amount: string;
  charge_subtotal: string;
  charge_tax: string;
  charge_total: string;
  service_fee_amount?: string | null;
  charge_service_fee?: string | null;
  charge_service_fee_tax?: string | null;
  service_fee_refundable?: boolean;
  service_fee_breakdown?: ServiceFeeBreakdown | null;
  tax?: QuoteTaxSummary | null;
  tax_breakdown: readonly TaxBreakdownRow[];
  warnings: readonly string[];
  quote_expires_at?: string | null;
  quote_key?: string | null;
  description?: string;
  lines?: readonly PaymentLineOut[];
  discount_amount?: string | null;
  charge_discount?: string | null;
  coupon?: CommerceRecord | null;
  base_currency?: string;
  base_total?: string;
  is_tax_exempt?: boolean;
  reverse_charge?: boolean;
  note?: string | null;
  min_amount?: string | null;
  max_amount?: string | null;
}

export interface StripeCheckoutParams {
  gateway: "stripe";
  publishable_key?: string | null;
  client_secret: string;
  payment_intent_id: string;
}

export interface RazorpayCheckoutParams {
  gateway: "razorpay";
  key_id: string;
  order_id: string;
  amount: string | number;
  currency: string;
}

export type PaymentCheckoutParams =
  | StripeCheckoutParams
  | RazorpayCheckoutParams
  | (CommerceRecord & { gateway: "paypal" | "test" | "plaid" });

export interface CheckoutResponse {
  payment: PaymentResponse;
  checkout: PaymentCheckoutParams;
}

/** Known payment statuses returned by the Payments API. */
export type PaymentStatus =
  | "succeeded"
  | "authorized"
  | "processing"
  | "requires_action"
  | "requires_payment_method"
  | "failed"
  | "review"
  | "cancelled"
  | "expired";
