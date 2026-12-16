import type { ProductOrder, ProductOrderStatus } from "../../types/product-order.types";

export const ORDER_STATUS_TABS: { key: ProductOrderStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "completed", label: "Completed" },
  { key: "cancellation_requested", label: "Cancellation Requests" },
  { key: "refund_requested", label: "Refund Requests" },
  { key: "cancelled", label: "Cancelled" },
];

export const CARRIERS = ["FedEx", "UPS", "DHL", "BlueDart", "Other"] as const;

/** Tracking numbers are alphanumeric, may contain dashes, and run 3-40 characters. */
export const TRACKING_PATTERN = /^[A-Za-z0-9-]{3,40}$/;

export const TRACKING_URL_PATTERN = /^https?:\/\/\S+$/i;

export const REJECT_REASON_MIN = 3;
export const REJECT_REASON_MAX = 500;

const DEFAULT_BADGE = "bg-[#f1f4f3] text-[#6b7f79] border-[#d7e5df]";

const STATUS_BADGE: Record<ProductOrderStatus, string> = {
  pending: "bg-[#fff8e6] text-[#8a6d1b] border-[#f3e0a6]",
  confirmed: "bg-[#e8f6ee] text-[#1f6a58] border-[#a3d7c3]",
  processing: "bg-[#eff8f3] text-[#175245] border-[#b6dfce]",
  shipped: "bg-[#eff8f3] text-[#175245] border-[#b6dfce]",
  delivered: "bg-[#eef6f2] text-[#16825b] border-[#c9e8d6]",
  completed: "bg-[#e8f6ee] text-[#1f6a58] border-[#a3d7c3]",
  cancellation_requested: "bg-[#fff1f0] text-[#b42318] border-[#f3d0cb]",
  cancelled: "bg-[#f1f4f3] text-[#6b7f79] border-[#d7e5df]",
  refund_requested: "bg-[#fff8e6] text-[#8a6d1b] border-[#f3e0a6]",
  refunded: "bg-[#f1f4f3] text-[#6b7f79] border-[#d7e5df]",
};

export function statusBadge(status: ProductOrderStatus): string {
  return STATUS_BADGE[status] || DEFAULT_BADGE;
}

export function formatMoney(amount: number | string | null | undefined, currency?: string | null): string {
  const safeAmount = amount == null ? "—" : String(amount).trim();
  const safeCurrency = currency?.trim() ? currency.trim() : "";
  if (safeAmount === "—") return "—";
  return safeCurrency ? `${safeAmount} ${safeCurrency}` : safeAmount;
}

export function orderNumber(order: Pick<ProductOrder, "id" | "order_number">): string {
  const reference = order.order_number?.trim();
  if (reference) return reference;
  const id = order.id?.trim();
  return id ? `ORD-${id.slice(0, 8).toUpperCase()}` : "ORD-UNKNOWN";
}

export function formatOrderDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

export function formatOrderDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export function isRejectReasonValid(reason: string): boolean {
  const trimmed = reason.trim();
  return trimmed.length >= REJECT_REASON_MIN && trimmed.length <= REJECT_REASON_MAX;
}

export type OrderActionTone = "primary" | "secondary" | "danger";

export interface OrderAction {
  label: string;
  kind: "advance" | "ship" | "cancel";
  status?: ProductOrderStatus;
  tone: OrderActionTone;
}

/** Mirrors the backend ADMIN_TRANSITIONS state machine. */
export function orderActions(status: ProductOrderStatus): OrderAction[] {
  switch (status) {
    case "pending":
      return [
        { label: "Confirm", kind: "advance", status: "confirmed", tone: "primary" },
        { label: "Cancel", kind: "cancel", tone: "danger" },
      ];
    case "confirmed":
      return [
        { label: "Process", kind: "advance", status: "processing", tone: "secondary" },
        { label: "Ship", kind: "ship", status: "shipped", tone: "primary" },
        { label: "Cancel", kind: "cancel", tone: "danger" },
      ];
    case "processing":
      return [
        { label: "Ship", kind: "ship", status: "shipped", tone: "primary" },
        { label: "Cancel", kind: "cancel", tone: "danger" },
      ];
    case "shipped":
      return [{ label: "Mark Delivered", kind: "advance", status: "delivered", tone: "primary" }];
    case "delivered":
      return [{ label: "Complete", kind: "advance", status: "completed", tone: "primary" }];
    default:
      return [];
  }
}

export function orderActionClass(tone: OrderActionTone): string {
  const base =
    "inline-flex h-9 items-center rounded-full px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]";
  if (tone === "primary") return `${base} bg-[#1f6a58] text-white hover:bg-[#175245]`;
  if (tone === "danger") return `${base} border border-[#f3d0cb] bg-[#fff1f0] text-[#b42318] hover:bg-[#fde8e6]`;
  return `${base} border border-[#d7e5df] bg-white text-[#175245] hover:bg-[#f4faf7]`;
}
