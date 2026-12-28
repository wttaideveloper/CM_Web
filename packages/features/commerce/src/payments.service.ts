import { commerceGet, commercePathSegment, commercePost, commercePut, type CommerceRequestOptions } from "./commerce-client";
import type { CommerceJsonValue, CommerceRecord } from "./common.types";
import type {
  PaymentEligibilityResponse,
  PaymentGatewayTransactionHistory,
  PaymentListParams,
  PaymentListResponse,
  PaymentPolicyResponse,
  PaymentResponse,
  PaymentVerifyPayload,
  CheckoutResponse,
  PaymentRequest,
  QuoteResponse,
} from "./payments.types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPaymentGateway(value: unknown): value is PaymentPolicyResponse["platform_gateway"] {
  return value === "stripe" || value === "razorpay" || value === "paypal" || value === "plaid" || value === "test";
}

function parsePaymentPolicyResponse(value: unknown): PaymentPolicyResponse {
  if (!isRecord(value)
    || typeof value.enterprise_gateway_selection !== "boolean"
    || !isPaymentGateway(value.platform_gateway)
    || (value.settlement_mode !== "manual" && value.settlement_mode !== "automatic")
    || typeof value.hold_days !== "number"
    || !Number.isInteger(value.hold_days)
    || value.hold_days < 0
    || value.hold_days > 365
    || typeof value.saved_methods_enabled !== "boolean") {
    throw new Error("The Commerce service returned an invalid payment policy.");
  }
  return {
    enterprise_gateway_selection: value.enterprise_gateway_selection,
    platform_gateway: value.platform_gateway,
    settlement_mode: value.settlement_mode,
    hold_days: value.hold_days,
    saved_methods_enabled: value.saved_methods_enabled,
  };
}

function parsePaymentEligibilityResponse(value: unknown): PaymentEligibilityResponse {
  const reasons = isRecord(value) ? value.reasons : undefined;
  const eligibleAt = isRecord(value) ? value.eligible_at : undefined;
  if (!isRecord(value)
    || typeof value.eligible !== "boolean"
    || !(eligibleAt === null || (typeof eligibleAt === "string" && Number.isFinite(Date.parse(eligibleAt))))
    || !Array.isArray(reasons)
    || !reasons.every((reason): reason is string => typeof reason === "string")) {
    throw new Error("The Commerce service returned an invalid payment eligibility response.");
  }
  return {
    eligible: value.eligible,
    eligible_at: eligibleAt,
    reasons,
  };
}

/** Lists payments using only filters documented by the deployed Payments API. */
export function listPayments(params: PaymentListParams = {}, options?: CommerceRequestOptions): Promise<PaymentListResponse> {
  return commerceGet<PaymentListResponse>("/payments", params, options);
}

/** Reads the platform payment policy returned by GET /billing/policy. */
export async function getPaymentPolicy(options?: CommerceRequestOptions): Promise<PaymentPolicyResponse> {
  return parsePaymentPolicyResponse(await commerceGet<unknown>("/billing/policy", undefined, options));
}

/** Saves the platform payment policy using the deployed PUT /billing/policy contract. */
export async function savePaymentPolicy(
  policy: PaymentPolicyResponse,
  options?: CommerceRequestOptions,
): Promise<PaymentPolicyResponse> {
  return parsePaymentPolicyResponse(await commercePut<unknown, PaymentPolicyResponse>("/billing/policy", policy, options));
}

/** Reads backend-calculated payout eligibility for a payment. */
export async function getPaymentEligibility(
  paymentId: string,
  options?: CommerceRequestOptions,
): Promise<PaymentEligibilityResponse> {
  const path = `/billing/payments/${commercePathSegment(paymentId, "paymentId")}/eligibility`;
  return parsePaymentEligibilityResponse(await commerceGet<unknown>(path, undefined, options));
}

/** Creates a payment for a purchased training order (POST /payments). */
export function createPayment(payload: CommerceRecord, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, CommerceRecord>("/payments", payload, options);
}

/** Requests a backend-calculated payment quote. */
export function getPaymentQuote(
  payload: PaymentRequest,
  options?: CommerceRequestOptions,
): Promise<QuoteResponse> {
  return commercePost<QuoteResponse, PaymentRequest>("/payments/quote", payload, options);
}

/** Opens an existing unpaid payment and receives dynamic gateway SDK parameters. */
export function getPaymentCheckout(
  paymentId: string,
  options?: CommerceRequestOptions,
): Promise<CheckoutResponse> {
  return commerceGet<CheckoutResponse>(`/payments/${commercePathSegment(paymentId, "paymentId")}/checkout`, undefined, options);
}

/** Verifies a payment (POST /payments/{id}/verify). */
export function verifyPayment(
  paymentId: string,
  payload: Record<string, unknown> = {},
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, Record<string, unknown>>(`/payments/${commercePathSegment(paymentId, "paymentId")}/verify`, payload, options);
}

/** Cancels a payment when the backend includes `cancel` in its advertised actions. */
export function cancelPayment(paymentId: string, options?: CommerceRequestOptions): Promise<PaymentResponse> {
  const path = `/payments/${commercePathSegment(paymentId, "paymentId")}/cancel`;
  return commercePost<PaymentResponse, Record<string, never>>(path, {}, options);
}

/** Retrieves one payment by its documented UUID identifier. */
export function getPayment(paymentId: string, options?: CommerceRequestOptions): Promise<PaymentResponse> {
  return commerceGet<PaymentResponse>(`/payments/${commercePathSegment(paymentId, "paymentId")}`, undefined, options);
}

/** Retrieves the gateway transaction history whose deployed schema is unconstrained JSON. */
export function getPaymentGatewayTransactions(paymentId: string, options?: CommerceRequestOptions): Promise<PaymentGatewayTransactionHistory> {
  return commerceGet<PaymentGatewayTransactionHistory>(`/payments/${commercePathSegment(paymentId, "paymentId")}/transactions`, undefined, options);
}

/** Runs a gateway health check (Super Admin only). */
export function runGatewayHealthCheck(options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, Record<string, never>>("/payments/gateway/health-check", {}, options);
}

/** Submits a Super Admin review decision for a payment (POST /payments/{id}/resolve). */
export function reviewPayment(
  paymentId: string,
  payload: { action: "approve" | "reject"; note: string },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>(`/payments/${commercePathSegment(paymentId, "paymentId")}/resolve`, payload, options);
}
