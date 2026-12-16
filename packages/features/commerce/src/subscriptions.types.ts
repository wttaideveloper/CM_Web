/** Tenant-scoped subscription plan returned by the billing plans API. */
export interface BillingPlan {
  id: string;
  tenant_id?: string | null;
  name: string;
  kind: "product" | "service";
  item_reference: string;
  amount: string;
  currency: string;
  interval: "day" | "week" | "month" | "year";
  interval_count: number;
  active?: boolean;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Create-plan payload. Enterprise clients omit `tenant_id`; it is server-derived. */
export interface CreateBillingPlanInput {
  tenant_id?: string;
  name: string;
  kind: "product" | "service";
  item_reference: string;
  amount: string;
  currency: string;
  interval: "day" | "week" | "month" | "year";
  interval_count: number;
}

/** Subscription record returned by the billing subscriptions API. */
export interface BillingPlanSnapshot {
  name?: string;
  kind?: string;
  item_reference?: string;
  amount?: string;
  currency?: string;
  interval?: string;
  interval_count?: string | number;
}

export interface BillingSubscription {
  id: string;
  tenant_id?: string | null;
  plan_id: string;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_user_id?: string | null;
  provider?: string | null;
  status: string;
  plan_snapshot?: Readonly<BillingPlanSnapshot> | null;
  currency?: string | null;
  amount?: string | null;
  interval?: string | null;
  interval_count?: number | null;
  next_billing_at?: string | null;
  cancel_at_period_end?: boolean | null;
  cancelled_at?: string | null;
  consent_at?: string | null;
  current_period_start?: string | null;
  current_period_end?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

/** A billing cycle entry returned by a subscription's history endpoint. */
export interface BillingSubscriptionCycle {
  id: string;
  period_start: string;
  period_end: string;
  payment_id?: string | null;
  status: string;
  attempts: number;
  retry_at?: string | null;
  fulfillment_order_id?: string | null;
  completed_at?: string | null;
}

/** Pagination and tenant filter for billing lists; the billing plans endpoint requires tenant_id. */
export interface BillingListParams {
  tenant_id?: string;
  offset?: number;
  limit?: number;
}

/** Pagination for subscription-cycle history. */
export interface BillingHistoryParams {
  offset?: number;
  limit?: number;
}

/** Request to cancel a subscription immediately or at its next period boundary. */
export interface CancelBillingSubscriptionInput {
  at_period_end: boolean;
}

/** Offset-paginated response for billing plans. */
export interface BillingPlansResponse {
  items: readonly BillingPlan[];
  total: number;
  offset?: number;
  limit?: number;
}

/** Paginated subscription response. */
export interface BillingSubscriptionsResponse {
  items: readonly BillingSubscription[];
  total: number;
  offset?: number;
  limit?: number;
}

/** Paginated billing-cycle history response. */
export interface BillingSubscriptionHistoryResponse {
  items: readonly BillingSubscriptionCycle[];
  total: number;
}
