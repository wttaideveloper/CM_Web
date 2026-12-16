"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProductsListScreen } from "@ihp/products";
import { getPlatformEnterprises } from "@ihp/platform-enterprises";

import EnterpriseSearchSelect from "./EnterpriseSearchSelect";

const ENTERPRISE_QUERY_PARAM = "enterprise";

/** Keeps the selected enterprise in the URL so catalogue links stay shareable. */
function useEnterpriseQueryParam(): [string, (value: string) => void] {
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

  return [enterprise, setEnterprise];
}

function PlatformProductsCatalogContent() {
  const [enterprise, setEnterprise] = useEnterpriseQueryParam();

  return (
    <>
      <section
        aria-label="Product enterprise filter"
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
      <ProductsListScreen
        enterprisesLoader={getPlatformEnterprises}
        enterpriseFilterId={enterprise || undefined}
        readOnly
      />
    </>
  );
}

/** Super Admin read-only catalogue with a searchable cross-enterprise filter. */
export function PlatformProductsCatalog() {
  return (
    <Suspense fallback={<div role="status" className="rounded-2xl bg-[#edf3f0] p-8">Loading products…</div>}>
      <PlatformProductsCatalogContent />
    </Suspense>
  );
}
