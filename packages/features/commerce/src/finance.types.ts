/** Supported checkout purchase types that may receive an explicit service-fee policy override. */
export type ServiceFeePurchaseType = "cart_order" | "service_order" | "event_order" | "training_order" | "custom";

/** Per-purchase-type fee values; omitted values inherit the global policy. */
export interface ServiceFeePurchaseTypeOverride {
  enabled?: boolean;
  percent?: string;
  fixed?: string;
  min?: string | null;
  max?: string | null;
}

/** Complete platform buyer-facing service-fee policy returned by the Finance API. */
export interface ServiceFeePolicy {
  enabled: boolean;
  percent: string;
  fixed: string;
  currency: string | null;
  min: string | null;
  max: string | null;
  label: string;
  buyer_service_fee_taxable: boolean;
  tax_class: string | null;
  tax_supplier_country: string | null;
  tax_supplier_state: string | null;
  refundable: boolean;
  purchase_types: Partial<Record<ServiceFeePurchaseType, ServiceFeePurchaseTypeOverride>>;
  warnings?: readonly string[];
  warning?: string | null;
}

/** Write payload for PUT /finance/service-fee-policy; response-only warnings are excluded. */
export type ServiceFeePolicyUpdatePayload = Omit<ServiceFeePolicy, "warning" | "warnings">;

/** Exact effective commission readout returned for a product or service. */
export interface CommissionOverride {
  product_id: string | null;
  service_id: string | null;
  name: string;
  tenant_id: string;
  currency: string;
  commission_percent: string | null;
  commission_fixed_fee: string | null;
  effective_commission_percent: string;
  effective_commission_fixed_fee: string;
  effective_commission_fixed_fee_currency: string;
  effective_commission_fixed_fee_basis: "per_order_line" | "per_payment";
  commission_source: "product" | "service" | "enterprise" | "platform_default";
  commission_fixed_fee_source: "product" | "service" | "enterprise" | "platform_default";
}

/** Query parameters for the paginated Finance commission list. */
export interface CommissionListParams {
  enterprise_id?: string;
  offset?: number;
  limit?: number;
}

/** Paginated list response for product or service commissions. */
export interface CommissionListResponse {
  items: readonly CommissionOverride[];
  total: number;
  offset?: number;
  limit?: number;
}

/** Optional item-level override values; null explicitly inherits the parent policy. */
export interface CommissionOverrideUpdatePayload {
  commission_percent?: string | null;
  commission_fixed_fee?: string | null;
}
