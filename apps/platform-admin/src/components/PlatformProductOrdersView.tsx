"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProductOrdersScreen } from "@ihp/products";

import EnterpriseSearchSelect from "./EnterpriseSearchSelect";

const ENTERPRISE_QUERY_PARAM = "enterprise";

interface PlatformProductOrdersViewProps {
  productId?: string;
}

function PlatformProductOrdersViewContent({ productId }: PlatformProductOrdersViewProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const enterprise = searchParams.get(ENTERPRISE_QUERY_PARAM) ?? "";

  const setEnterprise = (value: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set(ENTERPRISE_QUERY_PARAM, value);
    else next.delete(ENTERPRISE_QUERY_PARAM);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <>
      <section
        aria-label="Order enterprise filter"
        className="mb-4 rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm"
      >
        <div className="max-w-sm">
          <EnterpriseSearchSelect
            value={enterprise}
            onChange={setEnterprise}
            label="Enterprise"
            placeholder="Search by name or ID"
          />
        </div>
      </section>
      <ProductOrdersScreen enterpriseId={enterprise || undefined} productId={productId} readOnly />
    </>
  );
}

/** Super Admin read-only fulfilment view with a searchable enterprise filter. */
export function PlatformProductOrdersView({ productId }: PlatformProductOrdersViewProps) {
  return (
    <Suspense fallback={<div role="status" className="rounded-2xl bg-[#edf3f0] p-8">Loading orders…</div>}>
      <PlatformProductOrdersViewContent productId={productId} />
    </Suspense>
  );
}
