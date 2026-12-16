import type {
  ProductOrder,
  ProductOrderCancellation,
  ProductOrderCustomer,
  ProductOrderItem,
  ProductOrderShippingAddress,
  ProductOrderStatus,
  ProductRefundStatus,
} from "../types/product-order.types";

const ORDERS_API_BASE = "/api/v1/cart/orders";

const ORDER_STATUSES: ProductOrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancellation_requested",
  "cancelled",
  "refund_requested",
  "refunded",
];

const REFUND_STATUSES: ProductRefundStatus[] = ["requested", "approved", "rejected", "completed"];

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as UnknownRecord) : null;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asIdentifier(value: unknown): string | null {
  if (typeof value === "string") return asString(value);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asStatus(value: unknown): ProductOrderStatus | null {
  return typeof value === "string" && (ORDER_STATUSES as string[]).includes(value) ? (value as ProductOrderStatus) : null;
}

function asRefundStatus(value: unknown): ProductRefundStatus | null {
  return typeof value === "string" && (REFUND_STATUSES as string[]).includes(value)
    ? (value as ProductRefundStatus)
    : null;
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.map((entry) => asString(entry)).filter((entry): entry is string => entry !== null);
  return items.length ? items : null;
}

function normalizeItem(raw: unknown): ProductOrderItem | null {
  const record = asRecord(raw);
  if (!record) return null;
  const quantity = asNumber(record.quantity) ?? 0;
  const unitPrice = asNumber(record.unit_price) ?? 0;
  const lineTotal = asNumber(record.line_total) ?? asNumber(record.total_price) ?? unitPrice * quantity;
  const image = asString(record.product_image);
  return {
    id: asIdentifier(record.id) ?? "",
    product_id: asIdentifier(record.product_id) ?? "",
    product_name: asString(record.product_name) ?? "—",
    product_image: image,
    sku: asString(record.sku),
    quantity,
    unit_price: unitPrice,
    total_price: lineTotal,
    line_total: lineTotal,
  };
}

function normalizeCustomer(record: UnknownRecord): ProductOrderCustomer | undefined {
  const raw = asRecord(record.customer);
  if (!raw) return undefined;
  const name = asString(raw.name);
  const phone = asString(raw.phone);
  const userId = asIdentifier(raw.user_id);
  if (!name && !phone && !userId) return undefined;
  return { user_id: userId ?? undefined, name, phone };
}

function normalizeAddress(record: UnknownRecord): ProductOrderShippingAddress | undefined {
  const raw = asRecord(record.shipping_address);
  if (raw) {
    const address: ProductOrderShippingAddress = {
      recipient_name: asString(raw.recipient_name) ?? undefined,
      full_name: asString(raw.full_name) ?? undefined,
      phone: asString(raw.phone) ?? undefined,
      street: asString(raw.street) ?? undefined,
      line1: asString(raw.line1) ?? undefined,
      line2: asString(raw.line2) ?? undefined,
      city: asString(raw.city) ?? undefined,
      state: asString(raw.state) ?? undefined,
      postal_code: asString(raw.postal_code) ?? undefined,
      zip: asString(raw.zip) ?? undefined,
      country: asString(raw.country) ?? undefined,
    };
    const hasDetails = Object.values(address).some((value) => value !== undefined);
    return hasDetails ? address : undefined;
  }
  // The staff list row only carries the delivery city, so keep that partial address truthful.
  const city = asString(record.city);
  return city ? { city } : undefined;
}

function normalizeCancellation(record: UnknownRecord): ProductOrderCancellation | undefined {
  const raw = asRecord(record.cancellation);
  if (!raw) return undefined;
  return {
    requested_at: asString(raw.requested_at),
    reason: asString(raw.reason),
    decision_reason: asString(raw.decision_reason),
    cancelled_at: asString(raw.cancelled_at),
    cancelled_by_role: asString(raw.cancelled_by_role),
  };
}

/**
 * Maps the live staff list/detail payloads onto the shape the UI renders.
 * Returns `null` for values that are not objects so callers can drop them.
 */
export function normalizeProductOrder(raw: unknown): ProductOrder | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = asIdentifier(record.id) ?? "";
  const cancellation = normalizeCancellation(record);
  const customer = normalizeCustomer(record);
  const customerName = asString(record.customer_name) ?? customer?.name ?? "Customer";
  const customerPhone = asString(record.customer_phone) ?? customer?.phone ?? undefined;
  const customerEmail = asString(record.customer_email) ?? customerPhone ?? "—";
  const items = Array.isArray(record.items)
    ? record.items.map(normalizeItem).filter((item): item is ProductOrderItem => item !== null)
    : [];
  const itemCount = asNumber(record.item_count) ?? items.length;
  const totalAmount = asNumber(record.total_amount) ?? asNumber(record.total) ?? 0;
  const orderNumber =
    asString(record.order_number) ?? (id ? `ORD-${id.slice(0, 8).toUpperCase()}` : "ORD-UNKNOWN");
  const enterpriseName = asString(record.enterprise_name);
  const paymentStatus = asString(record.payment_status);
  const refundStatus = asRefundStatus(record.refund_status);
  const refundAmount =
    typeof record.refund_amount === "number" || typeof record.refund_amount === "string" ? record.refund_amount : null;
  const subtotal = asNumber(record.subtotal);
  const shippingFee = asNumber(record.shipping_fee);
  const tax = asNumber(record.tax);
  const itemsPreview = asStringArray(record.items_preview);
  const city = asString(record.city);
  const shippingCarrier = asString(record.shipping_carrier) ?? asString(record.carrier);
  const allowedStatuses = Array.isArray(record.allowed_statuses)
    ? record.allowed_statuses.map(asStatus).filter((status): status is ProductOrderStatus => status !== null)
    : null;

  return {
    ...record,
    id,
    order_number: orderNumber,
    enterprise_id: asString(record.enterprise_id) ?? asString(record.tenant_id) ?? "",
    enterprise_name: enterpriseName,
    customer_name: customerName,
    customer_email: customerEmail,
    customer_phone: customerPhone,
    customer,
    status: asStatus(record.status) ?? "pending",
    payment_status: paymentStatus,
    refund_status: refundStatus,
    refund_amount: refundAmount,
    refund_reason: asString(record.refund_reason),
    cancellation_reason: asString(record.cancellation_reason) ?? cancellation?.reason ?? null,
    cancellation_requested_at: asString(record.cancellation_requested_at) ?? cancellation?.requested_at ?? null,
    cancellation_rejection_reason: asString(record.cancellation_rejection_reason) ?? cancellation?.decision_reason ?? null,
    cancellation,
    items,
    item_count: itemCount,
    items_preview: itemsPreview ?? undefined,
    subtotal: subtotal ?? undefined,
    shipping_fee: shippingFee ?? undefined,
    tax: tax ?? undefined,
    total_amount: totalAmount,
    total: totalAmount,
    currency: asString(record.currency),
    created_at: asString(record.created_at),
    city,
    shipping_address: normalizeAddress(record),
    shipping_carrier: shippingCarrier,
    tracking_number: asString(record.tracking_number),
    tracking_url: asString(record.tracking_url),
    allowed_statuses: allowedStatuses ?? undefined,
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const response = await fetch(`${ORDERS_API_BASE}${path}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(method !== "GET" ? { "X-Requested-With": "XMLHttpRequest" } : {}),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    let message = `Order request failed (${response.status}).`;
    try {
      const detail = await response.json();
      if (detail && typeof detail.detail === "string") message = detail.detail;
      else if (detail && typeof detail.message === "string") message = detail.message;
    } catch {
      // ignore parse errors
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return qs ? `?${qs}` : "";
}

export interface ListProductOrdersParams {
  enterpriseId?: string;
  productId?: string;
  status?: ProductOrderStatus | "all";
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface UpdateOrderStatusPayload {
  status: ProductOrderStatus;
  carrier?: string;
  tracking_number?: string;
  tracking_url?: string;
  reason?: string;
}

/** `PATCH /orders/{id}/status` answers with `{ id, status, message }`, not the order. */
export interface OrderStatusUpdateResult {
  id: string;
  status: ProductOrderStatus;
  message?: string;
}

/** `POST /orders/{id}/refund/approve` answers with a refund record. */
export interface OrderRefundDecisionResult {
  id?: string;
  status?: string;
  message?: string;
}

export async function listProductOrders(params: ListProductOrdersParams = {}): Promise<{ items: ProductOrder[] }> {
  const { enterpriseId, productId, status, search, page, pageSize } = params;
  const safePageSize = pageSize ? Math.min(Math.max(pageSize, 1), 100) : 50;
  // The staff list endpoint currently ignores `product_id` and reads its search term from `q`.
  const query = buildQuery({
    enterprise_id: enterpriseId,
    product_id: productId,
    status: status && status !== "all" ? status : undefined,
    search,
    page: page ?? 1,
    page_size: safePageSize,
  });
  const data = await request<unknown>(query);
  const record = asRecord(data);
  const rawItems = Array.isArray(data) ? data : record && Array.isArray(record.items) ? record.items : [];
  const items = rawItems
    .map(normalizeProductOrder)
    .filter((order): order is ProductOrder => order !== null);
  return { items };
}

export async function getProductOrder(id: string): Promise<ProductOrder> {
  const data = await request<unknown>(`/${encodeURIComponent(id)}`);
  const order = normalizeProductOrder(data);
  if (!order) throw new Error("The order response was empty.");
  return order;
}

export async function updateOrderStatus(
  id: string,
  payload: UpdateOrderStatusPayload,
): Promise<OrderStatusUpdateResult> {
  const data = await request<unknown>(`/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  const record = asRecord(data);
  return {
    id: asIdentifier(record?.id) ?? id,
    status: asStatus(record?.status) ?? payload.status,
    message: asString(record?.message) ?? undefined,
  };
}

export async function approveOrderCancellation(id: string): Promise<ProductOrder> {
  const data = await request<unknown>(`/${encodeURIComponent(id)}/cancel/decision`, {
    method: "POST",
    body: JSON.stringify({ action: "approve" }),
  });
  const order = normalizeProductOrder(data);
  if (!order) throw new Error("The order response was empty.");
  return order;
}

export async function rejectOrderCancellation(id: string, reason: string): Promise<ProductOrder> {
  const data = await request<unknown>(`/${encodeURIComponent(id)}/cancel/decision`, {
    method: "POST",
    body: JSON.stringify({ action: "reject", reason }),
  });
  const order = normalizeProductOrder(data);
  if (!order) throw new Error("The order response was empty.");
  return order;
}

function normalizeRefundDecision(raw: unknown): OrderRefundDecisionResult {
  const record = asRecord(raw);
  return {
    id: asIdentifier(record?.id) ?? undefined,
    status: asString(record?.status) ?? undefined,
    message: asString(record?.message) ?? undefined,
  };
}

export async function approveOrderRefund(id: string): Promise<OrderRefundDecisionResult> {
  const data = await request<unknown>(`/${encodeURIComponent(id)}/refund/approve`, {
    method: "POST",
    body: JSON.stringify({ action: "approve" }),
  });
  return normalizeRefundDecision(data);
}

export async function rejectOrderRefund(id: string, reason: string): Promise<OrderRefundDecisionResult> {
  const data = await request<unknown>(`/${encodeURIComponent(id)}/refund/approve`, {
    method: "POST",
    body: JSON.stringify({ action: "reject", reason }),
  });
  return normalizeRefundDecision(data);
}

export function resetProductOrders(): void {
  // no-op in real backend mode
}
