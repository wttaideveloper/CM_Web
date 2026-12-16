import { commerceDelete, commerceGet, commercePost, type CommerceRequestOptions } from "./commerce-client";
import type {
  BillingHistoryParams,
  BillingListParams,
  BillingPlan,
  BillingPlansResponse,
  BillingSubscription,
  BillingSubscriptionHistoryResponse,
  BillingSubscriptionsResponse,
  CancelBillingSubscriptionInput,
  CreateBillingPlanInput,
} from "./subscriptions.types";

/** Lists subscription plans through the authenticated Commerce transport. */
export function listBillingPlans(
  params: BillingListParams = {},
  options: CommerceRequestOptions = {},
): Promise<BillingPlansResponse> {
  return commerceGet<BillingPlansResponse>("/billing/plans", params, options);
}

/** Creates a subscription plan. Platform callers may include a tenant identifier. */
export function createBillingPlan(
  input: CreateBillingPlanInput,
  options: CommerceRequestOptions = {},
): Promise<BillingPlan> {
  return commercePost<BillingPlan, CreateBillingPlanInput>("/billing/plans", input, options);
}

/** Retires a subscription plan. */
export function retireBillingPlan(
  planId: string,
  options: CommerceRequestOptions = {},
): Promise<null> {
  return commerceDelete<null>(`/billing/plans/${planId}`, options).then(() => null);
}

/** Lists billing subscriptions through the authenticated Commerce transport. */
export function listBillingSubscriptions(
  params: BillingListParams = {},
  options: CommerceRequestOptions = {},
): Promise<BillingSubscriptionsResponse> {
  return commerceGet<BillingSubscriptionsResponse>("/billing/subscriptions", params, options);
}

/** Loads one subscription and its immutable plan snapshot. */
export function getBillingSubscription(
  subscriptionId: string,
  options: CommerceRequestOptions = {},
): Promise<BillingSubscription> {
  return commerceGet<BillingSubscription>(`/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, undefined, options);
}

/** Lists payment and fulfillment cycles for one subscription. */
export function listBillingSubscriptionHistory(
  subscriptionId: string,
  params: BillingHistoryParams = {},
  options: CommerceRequestOptions = {},
): Promise<BillingSubscriptionHistoryResponse> {
  return commerceGet<BillingSubscriptionHistoryResponse>(
    `/billing/subscriptions/${encodeURIComponent(subscriptionId)}/history`,
    params,
    options,
  );
}

/** Cancels a subscription immediately or at its next period boundary. */
export function cancelBillingSubscription(
  subscriptionId: string,
  input: CancelBillingSubscriptionInput,
  options: CommerceRequestOptions = {},
): Promise<BillingSubscription> {
  return commercePost<BillingSubscription, CancelBillingSubscriptionInput>(
    `/billing/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    input,
    options,
  );
}

/** Marks a paid service subscription cycle as fulfilled. */
export function completeBillingServiceCycle(
  cycleId: string,
  options: CommerceRequestOptions = {},
): Promise<{ id: string; completed_at: string }> {
  return commercePost<{ id: string; completed_at: string }, Record<string, never>>(
    `/subscription-cycles/${encodeURIComponent(cycleId)}/complete`,
    {},
    options,
  );
}
