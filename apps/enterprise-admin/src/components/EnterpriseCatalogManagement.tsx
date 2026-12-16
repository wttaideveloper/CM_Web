"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { isInternalUserRole, useAuth } from "@ihp/auth";
import { EnterpriseCatalogReviewsTab } from "@ihp/enterprise-trainings";
import { ProductOrdersScreen } from "@ihp/products";

type CatalogModule = "product" | "service";

/** Adds the Enterprise Admin read-only review view beside a product or service catalogue. */
export function EnterpriseCatalogManagement({ module, children, itemId = null, enterpriseId }: { module: CatalogModule; children: ReactNode; itemId?: string | null; enterpriseId?: string }) {
  return <Suspense fallback={<div role="status" className="animate-pulse rounded-2xl bg-[#edf3f0] p-8">Loading {module} management…</div>}><EnterpriseCatalogManagementContent module={module} itemId={itemId} enterpriseId={enterpriseId}>{children}</EnterpriseCatalogManagementContent></Suspense>;
}

function EnterpriseCatalogManagementContent({ module, children, itemId, enterpriseId }: { module: CatalogModule; children: ReactNode; itemId: string | null; enterpriseId?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const { roles } = useAuth();
  // Staff/provider accounts can view orders but must not mutate fulfilment state.
  const readOnly = isInternalUserRole(roles?.tenantRole);
  const ordersSelected = module === "product" && (params.get("view") === "orders" || params.get("tab") === "orders");
  const reviewsSelected = params.get("view") === "reviews" || params.get("tab") === "reviews";
  const currentView: "catalog" | "orders" | "reviews" = reviewsSelected ? "reviews" : ordersSelected ? "orders" : "catalog";

  const setView = (view: "catalog" | "orders" | "reviews") => {
    const next = new URLSearchParams(params.toString());
    if (view === "catalog") {
      for (const key of ["view", "tab", "item_id", "review_id", "status", "show_audit"]) next.delete(key);
    } else {
      next.set(itemId ? "tab" : "view", view);
      if (itemId) next.set("item_id", itemId);
    }
    router.replace(`${pathname}${next.size ? `?${next.toString()}` : ""}`, { scroll: false });
  };

  const requestedStatus = params.get("status");
  const initialStatus = requestedStatus === "approved" || requestedStatus === "pending" || requestedStatus === "rejected" ? requestedStatus : "all";
  return <>
    <div className="mb-4 flex gap-2 border-b border-[#e1ebe6]" role="tablist" aria-label={`${module} management`}>
      <button
        type="button"
        role="tab"
        aria-selected={currentView === "catalog"}
        onClick={() => setView("catalog")}
        className={`border-b-2 px-4 py-3 text-sm font-semibold ${currentView === "catalog" ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}
      >
        {itemId ? `${module === "product" ? "Product" : "Service"} details` : module === "product" ? "Products" : "Services"}
      </button>

      {module === "product" && (
        <button
          type="button"
          role="tab"
          aria-selected={currentView === "orders"}
          onClick={() => setView("orders")}
          className={`border-b-2 px-4 py-3 text-sm font-semibold ${currentView === "orders" ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}
        >
          Orders
        </button>
      )}

      <button
        type="button"
        role="tab"
        aria-selected={currentView === "reviews"}
        onClick={() => setView("reviews")}
        className={`border-b-2 px-4 py-3 text-sm font-semibold ${currentView === "reviews" ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}
      >
        Reviews
      </button>
    </div>
    {currentView === "reviews" ? (
      <EnterpriseCatalogReviewsTab module={module} itemId={params.get("item_id") ?? itemId} reviewId={params.get("review_id")} initialStatus={initialStatus} openAuditOnLoad={params.get("show_audit") === "true"} />
    ) : currentView === "orders" ? (
      <ProductOrdersScreen enterpriseId={enterpriseId} productId={itemId ?? undefined} readOnly={readOnly} />
    ) : (
      children
    )}
  </>;
}