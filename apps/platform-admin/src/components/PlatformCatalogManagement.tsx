"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlatformModuleReviewsTab } from "@ihp/platform-marketplace-static";

import { PlatformProductOrdersView } from "./PlatformProductOrdersView";

type CatalogModule = "product" | "service";
type CatalogView = "catalog" | "orders" | "reviews";

/** Adds the Super Admin review queue and read-only order fulfilment beside a Product or Service catalogue. */
export function PlatformCatalogManagement({ module, children, itemId = null }: { module: CatalogModule; children: ReactNode; itemId?: string | null }) {
  return <Suspense fallback={<div role="status" className="mt-5 animate-pulse rounded-2xl bg-[#edf3f0] p-8">Loading {module} management…</div>}><PlatformCatalogManagementContent module={module} itemId={itemId}>{children}</PlatformCatalogManagementContent></Suspense>;
}

function PlatformCatalogManagementContent({ module, children, itemId }: { module: CatalogModule; children: ReactNode; itemId: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const ordersSelected = module === "product" && (params.get("view") === "orders" || params.get("tab") === "orders");
  const reviewsSelected = params.get("view") === "reviews" || params.get("tab") === "reviews";
  const currentView: CatalogView = reviewsSelected ? "reviews" : ordersSelected ? "orders" : "catalog";
  const setView = (view: CatalogView) => {
    const next = new URLSearchParams(params.toString());
    if (view === "catalog") for (const key of ["view", "tab", "item_id", "review_id", "status", "show_audit"]) next.delete(key);
    else {
      next.set(itemId ? "tab" : "view", view);
      if (itemId) next.set("item_id", itemId);
    }
    router.replace(`${pathname}${next.size ? `?${next.toString()}` : ""}`, { scroll: false });
  };
  const statusValue = params.get("status");
  const initialStatus = statusValue === "pending" || statusValue === "approved" || statusValue === "rejected" || statusValue === "deleted" ? statusValue : "all";
  return <>
    <div className="mb-4 flex gap-2 border-b border-[#e1ebe6]" role="tablist" aria-label={`${module} management`}>
      <button type="button" role="tab" aria-selected={currentView === "catalog"} onClick={() => setView("catalog")} className={`border-b-2 px-4 py-3 text-sm font-semibold ${currentView === "catalog" ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}>{itemId ? `${module === "product" ? "Product" : "Service"} details` : module === "product" ? "Products" : "Services"}</button>
      {module === "product" && (
        <button type="button" role="tab" aria-selected={currentView === "orders"} onClick={() => setView("orders")} className={`border-b-2 px-4 py-3 text-sm font-semibold ${currentView === "orders" ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}>Orders</button>
      )}
      <button type="button" role="tab" aria-selected={currentView === "reviews"} onClick={() => setView("reviews")} className={`border-b-2 px-4 py-3 text-sm font-semibold ${currentView === "reviews" ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}>Reviews</button>
    </div>
    {currentView === "reviews" ? <PlatformModuleReviewsTab module={module} itemId={params.get("item_id") ?? itemId} reviewId={params.get("review_id")} initialStatus={initialStatus} openAuditOnLoad={params.get("show_audit") === "true"} /> : currentView === "orders" ? <PlatformProductOrdersView productId={itemId ?? undefined} /> : children}
  </>;
}
