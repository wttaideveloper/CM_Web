"use client";

import type { ProductOrder, ProductOrderStatus } from "../../types/product-order.types";
import {
  orderNumber,
} from "./product-order-ui";
import { DateCell, MoneyCell, ShortId, StatusPill } from "@ihp/ui";
import { ProductOrderActionsMenu } from "./ProductOrderActionsMenu";

export interface ProductOrderActions {
  onView: (order: ProductOrder) => void;
  onAdvance: (order: ProductOrder, status: ProductOrderStatus) => void;
  onShip: (order: ProductOrder) => void;
  onCancel: (order: ProductOrder) => void;
  onApproveCancel: (order: ProductOrder) => void;
  onRejectCancel: (order: ProductOrder) => void;
}

export interface ProductOrdersTableProps {
  orders: ProductOrder[];
  loading: boolean;
  readOnly: boolean;
  busy: boolean;
  productId?: string;
  hasFilters: boolean;
  actions: ProductOrderActions;
  onClearFilters: () => void;
}

export function ProductOrdersTable({
  orders,
  loading,
  readOnly,
  busy,
  productId,
  hasFilters,
  actions,
  onClearFilters,
}: ProductOrdersTableProps) {
  if (loading) {
    return (
      <div role="status" aria-label="Loading orders" className="divide-y divide-[#edf3f0]">
        {[1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="flex h-[73px] items-center gap-3 px-4">
            <span className="h-3 w-24 animate-pulse rounded-full bg-[#edf3f0]" />
            <span className="h-3 w-32 animate-pulse rounded-full bg-[#f1f6f3]" />
            <span className="h-3 w-16 animate-pulse rounded-full bg-[#f1f6f3]" />
            <span className="ml-auto h-6 w-24 animate-pulse rounded-full bg-[#edf3f0]" />
          </div>
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f6ee] text-[#1f6a58]">
          <svg aria-hidden="true" className="h-7 w-7" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M3 6h18v12H3z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <path d="M3 10h18M7 15h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <h2 className="mt-4 text-base font-bold text-[#06201c]">
          {hasFilters
            ? "No orders match your filters."
            : productId
              ? "No orders for this product yet."
              : "No orders found."}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#52736a]">
          {hasFilters
            ? "Try a different search term or reset the status filter."
            : productId
              ? "Orders that include this product will appear here once customers buy it."
              : "Customer orders will appear here once they are placed."}
        </p>
        {hasFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex h-11 items-center rounded-full border border-[#d7e5df] px-5 text-sm font-bold text-[#1f6a58] hover:bg-[#f4faf7]"
          >
            Clear filters
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="bg-[#f4faf7] text-xs uppercase tracking-[0.08em] text-[#52736a]">
          <tr>
            <th scope="col" className="px-4 py-3 text-left font-bold">Order</th>
            <th scope="col" className="px-4 py-3 text-left font-bold">Customer</th>
            <th scope="col" className="px-4 py-3 text-left font-bold">Items</th>
            <th scope="col" className="px-4 py-3 text-left font-bold">Total</th>
            <th scope="col" className="px-4 py-3 text-left font-bold">Status</th>
            <th scope="col" className="w-16 px-4 py-3 text-right font-bold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#edf3f0]">
          {orders.map((order) => {
            return (
              <tr key={order.id} className="align-middle transition-colors hover:bg-[#f8fbf9]">
                <td className="whitespace-nowrap px-4 py-3">
                  <div className="font-semibold text-[#06201c]">{orderNumber(order)}</div>
                  <div className="text-xs text-[#7f9d94]"><DateCell value={order.created_at} /></div>
                  <div className="mt-0.5"><ShortId value={order.id} /></div>
                </td>
                <td className="px-4 py-3">
                  <div className="max-w-[220px] truncate font-medium text-[#06201c]" title={order.customer_name || "Customer"}>
                    {order.customer_name || "Customer"}
                  </div>
                  <div className="max-w-[220px] truncate text-xs text-[#52736a]" title={order.customer_email || order.customer_phone || "—"}>
                    {order.customer_email || order.customer_phone || "—"}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-[#52736a]">
                  {order.item_count ?? order.items?.length ?? 0} item(s)
                  {order.items_preview?.length ? (
                    <div
                      className="max-w-[200px] truncate text-xs text-[#7f9d94]"
                      title={order.items_preview.join(", ")}
                    >
                      {order.items_preview.join(", ")}
                    </div>
                  ) : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#06201c]">
                  <MoneyCell value={order.total_amount ?? order.total} currency={order.currency} />
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={order.status} label={order.status.replace(/_/g, " ")} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <ProductOrderActionsMenu
                    order={order}
                    readOnly={readOnly}
                    busy={busy}
                    actions={actions}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
