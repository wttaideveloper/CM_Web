import { commerceGet, commercePathSegment, commercePut, type CommerceRequestOptions } from "./commerce-client";
import type {
  CommissionListParams,
  CommissionListResponse,
  CommissionOverride,
  CommissionOverrideUpdatePayload,
  ServiceFeePolicy,
  ServiceFeePolicyUpdatePayload,
} from "./finance.types";

/** Retrieves the Super Admin buyer service-fee policy. */
export function getServiceFeePolicy(options?: CommerceRequestOptions): Promise<ServiceFeePolicy> {
  return commerceGet<ServiceFeePolicy>("/finance/service-fee-policy", undefined, options);
}

/** Replaces the Super Admin buyer service-fee policy, including its purchase-type map. */
export function updateServiceFeePolicy(
  payload: ServiceFeePolicyUpdatePayload,
  options?: CommerceRequestOptions,
): Promise<ServiceFeePolicy> {
  return commercePut<ServiceFeePolicy, ServiceFeePolicyUpdatePayload>("/finance/service-fee-policy", payload, options);
}

/** Lists effective product commissions using optional enterprise and offset pagination filters. */
export function listProductCommissions(
  params: CommissionListParams = {},
  options?: CommerceRequestOptions,
): Promise<CommissionListResponse> {
  return commerceGet<CommissionListResponse>("/finance/products/commission", params, options);
}

/** Retrieves the effective commission and item override for one product. */
export function getProductCommission(productId: string, options?: CommerceRequestOptions): Promise<CommissionOverride> {
  return commerceGet<CommissionOverride>(
    `/finance/products/${commercePathSegment(productId, "productId")}/commission`,
    undefined,
    options,
  );
}

/** Sets or inherits one product's commission override. */
export function updateProductCommission(
  productId: string,
  payload: CommissionOverrideUpdatePayload,
  options?: CommerceRequestOptions,
): Promise<CommissionOverride> {
  return commercePut<CommissionOverride, CommissionOverrideUpdatePayload>(
    `/finance/products/${commercePathSegment(productId, "productId")}/commission`,
    payload,
    options,
  );
}

/** Lists effective service commissions using optional enterprise and offset pagination filters. */
export function listServiceCommissions(
  params: CommissionListParams = {},
  options?: CommerceRequestOptions,
): Promise<CommissionListResponse> {
  return commerceGet<CommissionListResponse>("/finance/services/commission", params, options);
}

/** Retrieves the effective commission and item override for one service. */
export function getServiceCommission(serviceId: string, options?: CommerceRequestOptions): Promise<CommissionOverride> {
  return commerceGet<CommissionOverride>(
    `/finance/services/${commercePathSegment(serviceId, "serviceId")}/commission`,
    undefined,
    options,
  );
}

/** Sets or inherits one service's commission override. */
export function updateServiceCommission(
  serviceId: string,
  payload: CommissionOverrideUpdatePayload,
  options?: CommerceRequestOptions,
): Promise<CommissionOverride> {
  return commercePut<CommissionOverride, CommissionOverrideUpdatePayload>(
    `/finance/services/${commercePathSegment(serviceId, "serviceId")}/commission`,
    payload,
    options,
  );
}
