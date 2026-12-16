export type ProductOrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancellation_requested"
  | "cancelled"
  | "refund_requested"
  | "refunded";

export type ProductRefundStatus = "requested" | "approved" | "rejected" | "completed";

export interface ProductOrderItem {
  id: string;
  product_id: string;
  product_name: string;
  product_image?: string | null;
  sku?: string | null;
  quantity: number;
  unit_price: number;
  /** The backend sends `line_total`; `total_price` is kept for older payloads. */
  total_price?: number;
  line_total?: number;
}

export interface ProductOrderShippingAddress {
  recipient_name?: string;
  full_name?: string;
  phone?: string;
  street?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  zip?: string;
  country?: string;
}

/** The detail endpoint nests cancellation data under `cancellation`. */
export interface ProductOrderCancellation {
  requested_at?: string | null;
  reason?: string | null;
  decision_reason?: string | null;
  cancelled_at?: string | null;
  cancelled_by_role?: string | null;
}

/** Staff list/detail responses carry the buyer's name and phone from the shipping address. */
export interface ProductOrderCustomer {
  user_id?: string;
  name?: string | null;
  phone?: string | null;
}

export interface ProductOrder {
  id: string;
  order_number: string;
  enterprise_id: string;
  enterprise_name?: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  customer?: ProductOrderCustomer;
  status: ProductOrderStatus;
  payment_status?: string | null;
  refund_status?: ProductRefundStatus | null;
  refund_amount?: string | number | null;
  refund_reason?: string | null;
  cancellation_reason?: string | null;
  cancellation_requested_at?: string | null;
  cancellation_rejection_reason?: string | null;
  cancellation?: ProductOrderCancellation;
  items: ProductOrderItem[];
  item_count?: number;
  items_preview?: string[];
  subtotal?: number;
  shipping_fee?: number;
  tax?: number;
  total_amount: number;
  /** Raw backend alias for `total_amount`. */
  total?: number;
  currency: string | null;
  created_at: string | null;
  city?: string | null;
  shipping_address?: ProductOrderShippingAddress;
  shipping_carrier?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  allowed_statuses?: ProductOrderStatus[];
}

export interface ListOrdersResponse {
  items: ProductOrder[];
  total: number;
  page?: number;
  page_size?: number;
}
