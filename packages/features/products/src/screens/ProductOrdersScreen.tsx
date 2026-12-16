"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  approveOrderCancellation,
  approveOrderRefund,
  getProductOrder,
  listProductOrders,
  rejectOrderCancellation,
  rejectOrderRefund,
  updateOrderStatus,
} from "../services/product-order.service";
import type { ProductOrder, ProductOrderStatus } from "../types/product-order.types";
import { ORDER_STATUS_TABS, orderNumber } from "./product-orders/product-order-ui";
import { ProductOrdersTable, type ProductOrderActions } from "./product-orders/ProductOrdersTable";
import { ProductOrderDetailModal, type ProductOrderDetailActions } from "./product-orders/ProductOrderDetailModal";
import { ShipOrderModal, type ShipOrderValues } from "./product-orders/ShipOrderModal";
import { ReasonDialogModal } from "./product-orders/ReasonDialogModal";

export interface ProductOrdersScreenProps {
  enterpriseId?: string;
  productId?: string;
  readOnly?: boolean;
}

type ReasonDialogKind = "reject_cancel" | "reject_refund" | "cancel_order";

type ReasonDialogState = { order: ProductOrder; kind: ReasonDialogKind };

function reasonDialogCopy(kind: ReasonDialogKind, order: ProductOrder) {
  const reference = orderNumber(order);
  if (kind === "reject_cancel") {
    return {
      title: `Reject Cancellation — ${reference}`,
      description: "Explain why the customer's cancellation request cannot be approved. They will see this reason.",
      placeholder: "e.g. The parcel has already been dispatched.",
      confirmLabel: "Reject Cancellation",
    };
  }
  if (kind === "reject_refund") {
    return {
      title: `Reject Refund — ${reference}`,
      description: "Explain why the customer's refund request cannot be approved. They will see this reason.",
      placeholder: "e.g. The item was delivered and used.",
      confirmLabel: "Reject Refund",
    };
  }
  return {
    title: `Cancel Order — ${reference}`,
    description: "Cancel this order and restore its items to stock. The customer will be notified.",
    placeholder: "e.g. Customer asked to cancel before dispatch.",
    confirmLabel: "Cancel Order",
  };
}

function ProductOrdersScreenContent({ enterpriseId, productId, readOnly = false }: ProductOrdersScreenProps) {
  const searchParams = useSearchParams();
  const orderIdParam = searchParams.get("order_id");

  const [orders, setOrders] = useState<ProductOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductOrderStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selected, setSelected] = useState<ProductOrder | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [shipModal, setShipModal] = useState<ProductOrder | null>(null);
  const [reasonDialog, setReasonDialog] = useState<ReasonDialogState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listProductOrders({ enterpriseId, productId, page: 1, pageSize: 100 });
      // The list endpoint may not apply product scoping itself; filter defensively when items are present.
      const scopedOrders = productId
        ? data.items.filter((order) =>
            order.items?.length ? order.items.some((item) => item.product_id === productId) : true,
          )
        : data.items;
      setOrders(scopedOrders);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enterpriseId, productId]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!orderIdParam) return;
    let active = true;
    setDetailLoadingId(orderIdParam);
    getProductOrder(orderIdParam)
      .then((order) => {
        if (active) setSelected(order);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Unable to fetch order details.");
      })
      .finally(() => {
        if (active) setDetailLoadingId((prev) => (prev === orderIdParam ? null : prev));
      });
    return () => {
      active = false;
    };
  }, [orderIdParam]);

  useEffect(() => {
    if (!selected && !shipModal && !reasonDialog) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSelected(null);
      setShipModal(null);
      setReasonDialog(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selected, shipModal, reasonDialog]);

  const reportError = (e: unknown, fallback: string) => {
    setError(e instanceof Error ? e.message : fallback);
  };

  const mergeStatus = (order: ProductOrder, status: ProductOrderStatus, extra?: Partial<ProductOrder>) => {
    const patch = { status, ...extra };
    setOrders((prev) => prev.map((item) => (item.id === order.id ? { ...item, ...patch } : item)));
    setSelected((prev) => (prev && prev.id === order.id ? { ...prev, ...patch } : prev));
  };

  const refreshOrder = async (id: string): Promise<ProductOrder | null> => {
    try {
      return await getProductOrder(id);
    } catch {
      return null;
    }
  };

  const openOrder = (order: ProductOrder) => {
    setSelected(order);
    setDetailLoadingId(order.id);
    void refreshOrder(order.id).then((detailed) => {
      if (detailed) {
        setSelected((prev) => (prev && prev.id === order.id ? { ...prev, ...detailed } : prev));
        setOrders((prev) => prev.map((item) => (item.id === order.id ? { ...item, ...detailed } : item)));
      }
      setDetailLoadingId((prev) => (prev === order.id ? null : prev));
    });
  };

  const handleAdvance = async (order: ProductOrder, status: ProductOrderStatus) => {
    setBusy(true);
    setError("");
    try {
      const updated = await updateOrderStatus(order.id, { status });
      mergeStatus(order, updated.status ?? status);
    } catch (e) {
      reportError(e, "Unable to update this order.");
    } finally {
      setBusy(false);
    }
  };

  const handleShip = async (order: ProductOrder, values: ShipOrderValues) => {
    setBusy(true);
    setError("");
    try {
      const updated = await updateOrderStatus(order.id, {
        status: "shipped",
        carrier: values.carrier,
        tracking_number: values.tracking,
        tracking_url: values.trackingUrl || undefined,
      });
      mergeStatus(order, updated.status ?? "shipped", {
        shipping_carrier: values.carrier,
        tracking_number: values.tracking,
        tracking_url: values.trackingUrl || null,
      });
      setShipModal(null);
    } catch (e) {
      reportError(e, "Unable to mark this order as shipped.");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveCancel = async (order: ProductOrder) => {
    setBusy(true);
    setError("");
    try {
      await approveOrderCancellation(order.id);
      const refreshed = await refreshOrder(order.id);
      setOrders((prev) => prev.map((item) => (item.id === order.id ? (refreshed ?? { ...item, status: "cancelled" }) : item)));
      setSelected((prev) => (prev && prev.id === order.id ? (refreshed ?? { ...prev, status: "cancelled" }) : prev));
    } catch (e) {
      reportError(e, "Unable to approve this cancellation.");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveRefund = async (order: ProductOrder) => {
    setBusy(true);
    setError("");
    try {
      await approveOrderRefund(order.id);
      const refreshed = await refreshOrder(order.id);
      setOrders((prev) =>
        prev.map((item) => (item.id === order.id ? (refreshed ?? { ...item, refund_status: "approved", status: "refunded" }) : item)),
      );
      setSelected((prev) =>
        prev && prev.id === order.id ? (refreshed ?? { ...prev, refund_status: "approved", status: "refunded" }) : prev,
      );
    } catch (e) {
      reportError(e, "Unable to approve this refund.");
    } finally {
      setBusy(false);
    }
  };

  const handleReasonSubmit = async (reason: string) => {
    if (!reasonDialog) return;
    const { order, kind } = reasonDialog;
    setBusy(true);
    setError("");
    try {
      if (kind === "cancel_order") {
        const updated = await updateOrderStatus(order.id, { status: "cancelled", reason });
        mergeStatus(order, updated.status ?? "cancelled");
      } else if (kind === "reject_cancel") {
        await rejectOrderCancellation(order.id, reason);
        const refreshed = await refreshOrder(order.id);
        setOrders((prev) =>
          prev.map((item) =>
            item.id === order.id ? (refreshed ?? { ...item, cancellation_rejection_reason: reason }) : item,
          ),
        );
        setSelected((prev) =>
          prev && prev.id === order.id ? (refreshed ?? { ...prev, cancellation_rejection_reason: reason }) : prev,
        );
      } else {
        await rejectOrderRefund(order.id, reason);
        const refreshed = await refreshOrder(order.id);
        setOrders((prev) =>
          prev.map((item) => (item.id === order.id ? (refreshed ?? { ...item, refund_status: "rejected" }) : item)),
        );
        setSelected((prev) =>
          prev && prev.id === order.id ? (refreshed ?? { ...prev, refund_status: "rejected" }) : prev,
        );
      }
      setReasonDialog(null);
    } catch (e) {
      reportError(e, "Unable to save this decision.");
    } finally {
      setBusy(false);
    }
  };

  const query = debouncedSearch.trim().toLowerCase();
  const filtered = orders.filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) return false;
    if (!query) return true;
    return (
      (order.order_number || "").toLowerCase().includes(query) ||
      (order.customer_name || "").toLowerCase().includes(query) ||
      (order.customer_email || "").toLowerCase().includes(query)
    );
  });

  const counts = ORDER_STATUS_TABS.reduce<Record<string, number>>((acc, tab) => {
    acc[tab.key] = tab.key === "all" ? orders.length : orders.filter((order) => order.status === tab.key).length;
    return acc;
  }, {});

  const tableActions: ProductOrderActions = {
    onView: openOrder,
    onAdvance: (order, status) => void handleAdvance(order, status),
    onShip: setShipModal,
    onCancel: (order) => setReasonDialog({ order, kind: "cancel_order" }),
    onApproveCancel: (order) => void handleApproveCancel(order),
    onRejectCancel: (order) => setReasonDialog({ order, kind: "reject_cancel" }),
  };

  const detailActions: ProductOrderDetailActions = {
    ...tableActions,
    onApproveRefund: (order) => void handleApproveRefund(order),
    onRejectRefund: (order) => setReasonDialog({ order, kind: "reject_refund" }),
  };

  const subtitle = readOnly
    ? "Read-only fulfilment overview across all enterprises."
    : productId
      ? "Orders that include this product."
      : "Review and fulfil your store's customer orders.";

  return (
    <section className="space-y-5 text-[#06201c]">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#06201c]">Product Orders</h2>
          <p className="mt-1 text-sm text-[#52736a]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-10 items-center rounded-full border border-[#d7e5df] bg-white px-4 text-sm font-bold text-[#1f6a58] transition-colors hover:bg-[#f4faf7] disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f3d0cb] bg-[#fff1f0] px-4 py-3 text-sm text-[#b42318]">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center rounded-full border border-[#f3d0cb] px-3 text-xs font-bold text-[#b42318] hover:bg-[#fde8e6]"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter orders by status">
        {ORDER_STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${
                active
                  ? "bg-[#e8f6ee] text-[#175245]"
                  : "border border-[#d7e5df] bg-white text-[#52736a] hover:bg-[#f4faf7]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  active ? "bg-[#1f6a58] text-white" : "bg-[#edf3f0] text-[#52736a]"
                }`}
              >
                {counts[tab.key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative w-full lg:max-w-sm">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search order number, customer name or email..."
          aria-label="Search orders"
          className="h-11 w-full rounded-xl border border-[#d7e5df] bg-white pl-4 pr-11 text-sm text-[#06201c] outline-none placeholder:text-[#7f9d94] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#1f6a58]/20"
        />
        {search ? (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear order search"
            title="Clear search"
            className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] transition-colors hover:bg-[#e8f6ee] hover:text-[#1f6a58]"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
        <ProductOrdersTable
          orders={filtered}
          loading={loading}
          readOnly={readOnly}
          busy={busy}
          productId={productId}
          hasFilters={statusFilter !== "all" || query.length > 0}
          actions={tableActions}
          onClearFilters={() => {
            setStatusFilter("all");
            setSearch("");
          }}
        />
      </div>

      {selected ? (
        <ProductOrderDetailModal
          order={selected}
          readOnly={readOnly}
          busy={busy}
          detailLoading={detailLoadingId === selected.id}
          actions={detailActions}
          onClose={() => {
            setSelected(null);
            setDetailLoadingId(null);
          }}
        />
      ) : null}

      {shipModal ? (
        <ShipOrderModal
          order={shipModal}
          busy={busy}
          onClose={() => setShipModal(null)}
          onSubmit={(values) => void handleShip(shipModal, values)}
        />
      ) : null}

      {reasonDialog ? (
        <ReasonDialogModal
          {...reasonDialogCopy(reasonDialog.kind, reasonDialog.order)}
          busy={busy}
          onClose={() => setReasonDialog(null)}
          onSubmit={(reason) => void handleReasonSubmit(reason)}
        />
      ) : null}
    </section>
  );
}

export default function ProductOrdersScreen(props: ProductOrdersScreenProps) {
  return (
    <Suspense fallback={<div role="status" className="mt-5 animate-pulse rounded-2xl bg-[#edf3f0] p-8">Loading orders…</div>}>
      <ProductOrdersScreenContent {...props} />
    </Suspense>
  );
}
