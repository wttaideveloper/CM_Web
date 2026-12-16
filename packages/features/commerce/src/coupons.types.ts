import type { CommercePageParams, CommercePageResponse } from "./common.types";

/** Coupon status calculated by the Commerce service at read time. */
export type CouponState = "active" | "inactive" | "scheduled" | "expired" | "used_up";

/** Commerce modules to which a coupon may apply. */
export type CouponModule = "product" | "service" | "event" | "training";

/** Discount representation accepted by the current coupons API. */
export type CouponDiscountType = "percent" | "fixed";

/** Coupon record returned by the Commerce API. Monetary amounts are decimal strings. */
export interface CouponResponse {
  id: string;
  code: string;
  name: string | null;
  description: string | null;
  scope: "platform" | "enterprise";
  tenant_id: string | null;
  tenant_ids: readonly string[] | null;
  modules: readonly CouponModule[] | null;
  discount_type: CouponDiscountType;
  value: string;
  currency: string | null;
  max_discount: string | null;
  min_order_amount: string | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  is_active: boolean;
  state: CouponState;
  times_redeemed: number;
  created_by_role: string | null;
  created_at: string;
  updated_at: string | null;
}

/** Coupon list filters supported by the backend. */
export interface CouponListParams extends CommercePageParams {
  search?: string;
  scope?: "platform" | "enterprise";
  state?: CouponState;
}

/** Fields editable by either an authorized Super Admin or the owning Enterprise Admin. */
export interface CouponEditableFields {
  code: string;
  name: string | null;
  description: string | null;
  modules: readonly CouponModule[] | null;
  discount_type: CouponDiscountType;
  value: string;
  currency: string | null;
  max_discount: string | null;
  min_order_amount: string | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  is_active: boolean;
}

/** Payload accepted when creating a coupon. Tenant and scope fields are Super Admin-only. */
export interface CouponCreatePayload extends CouponEditableFields {
  scope?: "platform" | "enterprise";
  tenant_id?: string | null;
  tenant_ids?: readonly string[] | null;
}

/** Partial edit payload accepted by PATCH /coupons/{coupon_id}. */
export type CouponUpdatePayload = Partial<CouponEditableFields>;

/** Parameters for a coupon redemption history page. */
export type CouponRedemptionListParams = CommercePageParams;

/** A reservation, paid redemption, or released coupon use. */
export interface CouponRedemption {
  id: string;
  payment_id: string;
  customer_user_id: string | null;
  tenant_id: string | null;
  purchase_type: string;
  purchase_id: string;
  item_currency: string;
  discount_amount: string;
  charge_currency: string;
  charge_discount: string;
  status: string;
  created_at: string;
  redeemed_at: string | null;
  released_at: string | null;
}

/** Paginated coupon-redemption response. */
export type CouponRedemptionListResponse = CommercePageResponse<CouponRedemption>;

/** Paginated coupon list response. */
export type CouponListResponse = CommercePageResponse<CouponResponse>;
