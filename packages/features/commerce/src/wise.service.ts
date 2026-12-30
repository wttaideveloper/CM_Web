import { commerceGet, commerceGetResponse, commercePost, commercePut, type CommerceRequestOptions } from "./commerce-client";
import { commercePathSegment } from "./commerce-url";
import type {
  Sweep,
  SweepCreatePayload,
  SweepList,
  SweepListParams,
  SweepQuote,
  SweepQuotePayload,
  SweepReconcilePayload,
  WiseAccount,
  WiseAccountList,
  WiseAccountListParams,
  WiseSettingsPayload,
  WiseStatus,
} from "./wise.types";

/** Retrieves the current Wise integration status and effective configuration. */
export function getWiseStatus(options?: CommerceRequestOptions): Promise<WiseStatus> {
  return commerceGet<WiseStatus>("/finance/wise/status", undefined, options);
}

/** Saves only the documented Wise settings fields, preserving explicit null resets. */
export function updateWiseSettings(payload: WiseSettingsPayload, options?: CommerceRequestOptions): Promise<WiseStatus> {
  return commercePut<WiseStatus, WiseSettingsPayload>("/finance/wise/settings", payload, options);
}

/** Lists Wise balance accounts with the documented filters and offset pagination. */
export function listWiseAccounts(params: WiseAccountListParams = {}, options?: CommerceRequestOptions): Promise<WiseAccountList> {
  return commerceGet<WiseAccountList>("/finance/wise/accounts", params, options);
}

/** Retrieves one balance account by its opaque, non-UUID Wise identifier. */
export function getWiseAccount(accountId: string, options?: CommerceRequestOptions): Promise<WiseAccount> {
  return commerceGet<WiseAccount>(`/finance/wise/accounts/${commercePathSegment(accountId, "accountId")}`, undefined, options);
}

/** Requests a backend-authoritative quote; omitting amount means all available funds. */
export function quoteWiseSweep(payload: SweepQuotePayload, options?: CommerceRequestOptions): Promise<SweepQuote> {
  return commercePost<SweepQuote, SweepQuotePayload>("/finance/wise/sweeps/quote", payload, options);
}

/** Submits a quoted sweep using the required idempotency key. */
export function createWiseSweep(
  payload: SweepCreatePayload,
  idempotencyKey: string,
  options?: CommerceRequestOptions,
): Promise<Sweep> {
  return commercePost<Sweep, SweepCreatePayload>("/finance/wise/sweeps", payload, { ...options, idempotencyKey });
}

/** Lists sweep history with the documented filters and offset pagination. */
export function listWiseSweeps(params: SweepListParams = {}, options?: CommerceRequestOptions): Promise<SweepList> {
  return commerceGet<SweepList>("/finance/wise/sweeps", params, options);
}

/** Retrieves one sweep by its UUID identifier. */
export function getWiseSweep(sweepId: string, options?: CommerceRequestOptions): Promise<Sweep> {
  return commerceGet<Sweep>(`/finance/wise/sweeps/${commercePathSegment(sweepId, "sweepId")}`, undefined, options);
}

/** Requests a retry for an eligible sweep. */
export function retryWiseSweep(sweepId: string, options?: CommerceRequestOptions): Promise<Sweep> {
  return commercePost<Sweep, Record<string, never>>(
    `/finance/wise/sweeps/${commercePathSegment(sweepId, "sweepId")}/retry`,
    {},
    options,
  );
}

/** Reconciles an ambiguous sweep using the exact documented outcome and note fields. */
export function reconcileWiseSweep(
  sweepId: string,
  payload: SweepReconcilePayload,
  options?: CommerceRequestOptions,
): Promise<Sweep> {
  return commercePost<Sweep, SweepReconcilePayload>(
    `/finance/wise/sweeps/${commercePathSegment(sweepId, "sweepId")}/reconcile`,
    payload,
    options,
  );
}

/** Downloads the Wise sweep CSV export as a browser Blob. */
export async function exportWiseSweepsCsv(params: Omit<SweepListParams, "format" | "offset" | "limit"> = {}, options?: CommerceRequestOptions): Promise<Blob> {
  const response = await commerceGetResponse("/finance/wise/sweeps", { ...params, format: "csv" }, {
    ...options,
    accept: "text/csv",
  });
  return response.blob();
}
