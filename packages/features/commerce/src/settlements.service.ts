import { commerceGet, commerceGetResponse, commercePathSegment, commercePost, commercePut, type CommerceRequestOptions } from "./commerce-client";
import type { CommerceJsonValue } from "./common.types";
import type { PlatformSettlementConfigUpdatePayload } from "./settlements-reports.types";
import type {
  PayoutAttemptActionResponse,
  PayoutAttemptListParams,
  PayoutAttemptListResponse,
  SettlementConfigParams,
  SettlementConfigResponse,
  SettlementConfigUpdatePayload,
  SettlementDetailResponse,
  SettlementListParams,
  SettlementListResponse,
} from "./settlements-reports.types";

/** Lists settlements using the documented tenant, status and date filters. */
export function listSettlements(params: SettlementListParams = {}, options: CommerceRequestOptions = {}): Promise<SettlementListResponse> {
  return commerceGet<SettlementListResponse>("/settlements", params, options);
}

/** Retrieves one settlement and its backend-provided line items. */
export function getSettlement(settlementId: string, options: CommerceRequestOptions = {}): Promise<SettlementDetailResponse> {
  return commerceGet<SettlementDetailResponse>(`/settlements/${commercePathSegment(settlementId, "settlementId")}`, undefined, options);
}

/** Retrieves settlement configuration without exposing or mutating payout credentials. */
export function getSettlementConfig(params: SettlementConfigParams = {}, options: CommerceRequestOptions = {}): Promise<SettlementConfigResponse> {
  return commerceGet<SettlementConfigResponse>("/settlements/config", params, options);
}

/** Updates merchant-editable settlement fields; gateway assignment is accepted only in Open Mode. */
export function updateSettlementConfig(
  payload: SettlementConfigUpdatePayload,
  options: CommerceRequestOptions = {},
): Promise<SettlementConfigResponse> {
  return commercePut<SettlementConfigResponse, SettlementConfigUpdatePayload>("/settlements/config", payload, options);
}

/** Runs settlements for a tenant (or all due enterprises). Super Admin only. */
export function runSettlements(
  payload: { tenant_id: string | null; force?: boolean; dry_run?: boolean },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>("/settlements/run", payload, options);
}

/** Marks a settlement as paid with a payout reference. */
export function paySettlement(
  settlementId: string,
  payload: { payout_reference: string },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>(`/settlements/${commercePathSegment(settlementId, "settlementId")}/pay`, payload, options);
}

/** Marks a settlement as failed with a reason. */
export function failSettlement(
  settlementId: string,
  payload: { reason: string },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>(`/settlements/${commercePathSegment(settlementId, "settlementId")}/fail`, payload, options);
}

/** Cancels a settlement with a reason. */
export function cancelSettlement(
  settlementId: string,
  payload: { reason: string },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>(`/settlements/${commercePathSegment(settlementId, "settlementId")}/cancel`, payload, options);
}

/** Super Admin updates platform fee/hold config for a tenant via PUT /settlements/config?tenant_id=<uuid>. */
export function updatePlatformSettlementConfig(
  tenantId: string,
  payload: PlatformSettlementConfigUpdatePayload,
  options?: CommerceRequestOptions,
): Promise<SettlementConfigResponse> {
  return commercePut<SettlementConfigResponse, PlatformSettlementConfigUpdatePayload>(
    `/settlements/config?tenant_id=${encodeURIComponent(tenantId)}`,
    payload,
    options,
  );
}

/** Verifies 1:1 math for a settlement. */
export function verifySettlement(settlementId: string, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commerceGet<CommerceJsonValue>(`/settlements/${commercePathSegment(settlementId, "settlementId")}/verify`, undefined, options);
}

/** Exports a settlement as CSV (returns a Blob). */
export async function exportSettlementCsv(settlementId: string, options?: CommerceRequestOptions): Promise<Blob> {
  const response = await commerceGetResponse(
    `/settlements/${commercePathSegment(settlementId, "settlementId")}/export`,
    undefined,
    { ...options, accept: "text/csv" },
  );
  return response.blob();
}

/** Lists Super Admin payout attempts using the backend's offset/limit pagination. */
export function listPayoutAttempts(
  params: PayoutAttemptListParams = {},
  options: CommerceRequestOptions = {},
): Promise<PayoutAttemptListResponse> {
  return commerceGet<PayoutAttemptListResponse>("/billing/payout-attempts", params, options);
}

/** Reconciles an ambiguous payout attempt with the provider's transfer reference. */
export function reconcilePayoutAttempt(
  attemptId: string,
  payload: { reference: string },
  options?: CommerceRequestOptions,
): Promise<PayoutAttemptActionResponse> {
  return commercePost<PayoutAttemptActionResponse, typeof payload>(
    `/billing/payout-attempts/${commercePathSegment(attemptId, "attemptId")}/reconcile`,
    payload,
    options,
  );
}

/** Requests a retry for an eligible payout attempt. */
export function retryPayoutAttempt(
  attemptId: string,
  options?: CommerceRequestOptions,
): Promise<PayoutAttemptActionResponse> {
  return commercePost<PayoutAttemptActionResponse, Record<string, never>>(
    `/billing/payout-attempts/${commercePathSegment(attemptId, "attemptId")}/retry`,
    {},
    options,
  );
}
