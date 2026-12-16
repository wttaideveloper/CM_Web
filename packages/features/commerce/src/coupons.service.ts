import { commerceDelete, commerceGet, commercePatch, commercePost, type CommerceRequestOptions } from "./commerce-client";
import type {
  CouponCreatePayload,
  CouponListParams,
  CouponListResponse,
  CouponRedemptionListParams,
  CouponRedemptionListResponse,
  CouponResponse,
  CouponUpdatePayload,
} from "./coupons.types";

/** Lists coupons with backend-supported scope, state, search, and pagination filters. */
export function listCoupons(params: CouponListParams = {}, options?: CommerceRequestOptions): Promise<CouponListResponse> {
  return commerceGet<CouponListResponse>("/coupons", params, options);
}

/** Loads one coupon record visible to the authenticated admin. */
export function getCoupon(couponId: string, options?: CommerceRequestOptions): Promise<CouponResponse> {
  return commerceGet<CouponResponse>(`/coupons/${encodeURIComponent(couponId)}`, undefined, options);
}

/** Creates a coupon through the authenticated Commerce transport. */
export function createCoupon(payload: CouponCreatePayload, options?: CommerceRequestOptions): Promise<CouponResponse> {
  return commercePost<CouponResponse, CouponCreatePayload>("/coupons", payload, options);
}

/** Updates editable coupon properties without changing its scope or owning tenant. */
export function updateCoupon(
  couponId: string,
  payload: CouponUpdatePayload,
  options?: CommerceRequestOptions,
): Promise<CouponResponse> {
  return commercePatch<CouponResponse, CouponUpdatePayload>(
    `/coupons/${encodeURIComponent(couponId)}`,
    payload,
    options,
  );
}

/** Soft-deletes a coupon while retaining redemption and payment history. */
export function deleteCoupon(couponId: string, options?: CommerceRequestOptions): Promise<{ message: string }> {
  return commerceDelete<{ message: string }>(`/coupons/${encodeURIComponent(couponId)}`, options)
    .then((response) => {
      if (!response) throw new Error("The Commerce service returned an empty coupon-delete response.");
      return response;
    });
}

/** Lists paginated redemption and reservation history for one coupon. */
export function listCouponRedemptions(
  couponId: string,
  params: CouponRedemptionListParams = {},
  options?: CommerceRequestOptions,
): Promise<CouponRedemptionListResponse> {
  return commerceGet<CouponRedemptionListResponse>(
    `/coupons/${encodeURIComponent(couponId)}/redemptions`,
    params,
    options,
  );
}