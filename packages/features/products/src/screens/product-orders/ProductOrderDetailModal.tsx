"use client";

import type { ProductOrder, ProductOrderStatus } from "../../types/product-order.types";
import { DateCell, MoneyCell, ShortId } from "@ihp/ui";
import {
  formatOrderDateTime,
  orderActionClass,
  orderActions,
  orderNumber,
} from "./product-order-ui";

export interface ProductOrderDetailActions {
  onAdvance: (order: ProductOrder, status: ProductOrderStatus) => void;
  onShip: (order: ProductOrder) => void;
  onCancel: (order: ProductOrder) => void;
  onApproveCancel: (order: ProductOrder) => void;
  onRejectCancel: (order: ProductOrder) => void;
  onApproveRefund: (order: ProductOrder) => void;
  onRejectRefund: (order: ProductOrder) => void;
}

export interface ProductOrderDetailModalProps {
  order: ProductOrder;
  readOnly: boolean;
  busy: boolean;
  detailLoading?: boolean;
  actions: ProductOrderDetailActions;
  onClose: () => void;
}

export function ProductOrderDetailModal({
  order,
  readOnly,
  busy,
  detailLoading = false,
  actions,
  onClose,
}: ProductOrderDetailModalProps) {
  const pipelineActions = orderActions(order.status);
  const address = order.shipping_address;
  const addressName = address?.recipient_name ?? address?.full_name ?? null;
  const addressLine = address
    ? [address.street ?? address.line1, address.line2, address.city, address.state, address.postal_code ?? address.zip, address.country]
        .filter(Boolean)
        .join(", ")
    : "";
  const items = order.items ?? [];
  const showItemSkeleton = detailLoading && items.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06201c]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-detail-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="order-detail-title" className="text-xl font-bold text-[#06201c]">
              {orderNumber(order)}
            </h2>
            <p className="text-xs text-[#52736a]"><ShortId value={order.id} /></p>
            <p className="text-xs text-[#52736a]">
              {order.customer_name || "Customer"} · {order.customer_email || order.customer_phone || "—"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold text-[#52736a] hover:bg-[#f4faf7]"
          >
            Close
          </button>
        </div>

        {!readOnly && pipelineActions.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2 rounded-xl border border-[#e1ebe6] bg-[#f8fbf9] p-3">
            {pipelineActions.map((action) => (
              <button
                key={action.label}
                type="button"
                disabled={busy}
                onClick={() => {
                  if (action.kind === "ship") actions.onShip(order);
                  else if (action.kind === "cancel") actions.onCancel(order);
                  else if (action.status) actions.onAdvance(order, action.status);
                }}
                className={orderActionClass(action.tone)}
              >
                {action.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-[#e1ebe6] bg-[#f8fafc] p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Shipping Address</p>
            {detailLoading && !address ? (
              <div role="status" aria-label="Loading shipping address" className="mt-2 space-y-2">
                <span className="block h-3 w-40 animate-pulse rounded-full bg-[#edf3f0]" />
                <span className="block h-3 w-56 animate-pulse rounded-full bg-[#f1f6f3]" />
              </div>
            ) : address ? (
              <>
                {addressName ? <p className="mt-1 text-sm text-[#06201c]">{addressName}</p> : null}
                {addressLine ? <p className="text-xs text-[#52736a]">{addressLine}</p> : null}
                {address.phone ? <p className="text-xs text-[#52736a]">Phone: {address.phone}</p> : null}
              </>
            ) : (
              <p className="mt-1 text-sm text-[#52736a]">No shipping address provided</p>
            )}
          </div>

          {order.status === "cancellation_requested" ? (
            <div className="rounded-xl border border-[#f3d0cb] bg-[#fff1f0] p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#b42318]">Cancellation Requested</p>
              <p className="mt-1 text-sm text-[#b42318]">{order.cancellation_reason || "No reason provided."}</p>
              {order.cancellation_requested_at ? (
                <p className="mt-1 text-xs text-[#52736a]">
                  Requested at <DateCell value={order.cancellation_requested_at} />
                </p>
              ) : null}
              {!readOnly ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => actions.onApproveCancel(order)}
                    className={orderActionClass("primary")}
                  >
                    Approve Cancellation
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => actions.onRejectCancel(order)}
                    className={orderActionClass("danger")}
                  >
                    Reject Cancellation
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {order.refund_status === "requested" ? (
            <div className="rounded-xl border border-[#f3e0a6] bg-[#fff8e6] p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8a6d1b]">Refund Requested</p>
              {order.refund_amount != null ? (
                <p className="mt-1 text-sm text-[#8a6d1b]">Amount: {order.refund_amount}</p>
              ) : null}
              {order.refund_reason ? <p className="mt-1 text-sm text-[#8a6d1b]">Reason: {order.refund_reason}</p> : null}
              {!readOnly ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => actions.onApproveRefund(order)}
                    className={orderActionClass("primary")}
                  >
                    Approve Refund
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => actions.onRejectRefund(order)}
                    className={orderActionClass("danger")}
                  >
                    Reject Refund
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {order.cancellation_reason && order.status !== "cancellation_requested" ? (
            <div className="rounded-xl border border-[#f3d0cb] bg-[#fff1f0] p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#b42318]">Cancellation Reason</p>
              <p className="mt-1 text-sm text-[#b42318]">{order.cancellation_reason}</p>
              {order.cancellation_rejection_reason ? (
                <p className="mt-2 text-xs text-[#52736a]">Rejection: {order.cancellation_rejection_reason}</p>
              ) : null}
            </div>
          ) : null}

          {order.shipping_carrier ? (
            <div className="rounded-xl border border-[#e1ebe6] bg-[#f8fafc] p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Shipping</p>
              <p className="mt-1 text-sm text-[#06201c]">
                {order.shipping_carrier} · {order.tracking_number || "No tracking number"}
              </p>
              {order.tracking_url ? (
                <a
                  href={order.tracking_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-xs font-semibold text-[#1f6a58] underline"
                >
                  Track shipment
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-xl border border-[#e1ebe6] bg-white p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Items</p>
            {showItemSkeleton ? (
              <div role="status" aria-label="Loading order items" className="space-y-3">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <span className="block h-3 w-48 animate-pulse rounded-full bg-[#edf3f0]" />
                      <span className="block h-3 w-28 animate-pulse rounded-full bg-[#f1f6f3]" />
                    </div>
                    <span className="h-3 w-16 animate-pulse rounded-full bg-[#edf3f0]" />
                  </div>
                ))}
              </div>
            ) : items.length > 0 ? (
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id || `${item.product_id}-${item.product_name}`} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#06201c]" title={item.product_name}>
                        {item.product_name}
                      </p>
                      <p className="text-xs text-[#52736a]">
                        SKU: {item.sku || "—"} · Qty: {item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-[#06201c]">
                      {<MoneyCell value={item.line_total ?? item.total_price} currency={order.currency} />}
                    </span>
                  </li>
                ))}
              </ul>
            ) : order.items_preview?.length ? (
              <ul className="space-y-1.5">
                {order.items_preview.map((name, index) => (
                  <li
                    key={`${name}-${index}`}
                    className="truncate text-sm text-[#06201c]"
                    title={name}
                  >
                    {name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#52736a]">No line items available for this order.</p>
            )}
            <div className="mt-3 space-y-1 border-t border-[#edf3f0] pt-3 text-xs text-[#52736a]">
              {order.subtotal !== undefined ? (
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span><MoneyCell value={order.subtotal} currency={order.currency} /></span>
                </div>
              ) : null}
              {order.shipping_fee !== undefined ? (
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span><MoneyCell value={order.shipping_fee} currency={order.currency} /></span>
                </div>
              ) : null}
              {order.tax !== undefined ? (
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span><MoneyCell value={order.tax} currency={order.currency} /></span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm font-bold text-[#06201c]">
                <span>Total</span>
                <span><MoneyCell value={order.total_amount ?? order.total} currency={order.currency} /></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
