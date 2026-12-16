"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { listPayments } from "@ihp/commerce";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";

import PlatformTransactionDetailsPanel from "./PlatformTransactionDetailsPanel";
import {
  buildPaymentListParams,
  transactionFiltersFromQuery,
  type TransactionFilterValues,
} from "./platform-transactions";
import {
  ErrorState,
  FilterBar,
  LoadingState,
  TransactionTable,
} from "./PlatformTransactionsLiveParts";

const PAGE_SIZE = 25;
const defaultFilters = transactionFiltersFromQuery({ get: () => null });

/** Renders backend-authoritative, read-only payment history for Super Admins. */
export default function PlatformTransactionsLiveScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const filters = useMemo(() => transactionFiltersFromQuery(searchParams), [searchParams]);
  const page = parsePage(searchParams.get("page"));
  const selectedPaymentId = searchParams.get("id")?.trim() || null;
  const detailsRef = useRef<HTMLDivElement | null>(null);
  const tenantsQuery = usePlatformEnterpriseTenants();
  const tenantNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tenant of tenantsQuery.data?.items ?? []) {
      map[tenant.id] = tenant.name;
    }
    return map;
  }, [tenantsQuery.data]);
  const listParams = useMemo(() => buildPaymentListParams(filters, page, PAGE_SIZE), [filters, page]);
  const paymentsQuery = useQuery({
    queryKey: ["commerce", "payments", listParams],
    queryFn: () => listPayments(listParams, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });
  useEffect(() => {
    if (!selectedPaymentId || paymentsQuery.isPending) return;
    let frameId = window.requestAnimationFrame(() => {
      frameId = window.requestAnimationFrame(() => {
        detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [paymentsQuery.isPending, selectedPaymentId]);

  const syncFilters = (nextFilters: TransactionFilterValues, nextPage = 1) => {
    const query = new URLSearchParams(queryString);
    const values: Record<string, string> = {
      enterprise: nextFilters.enterprise,
      currency: nextFilters.currency,
      status: nextFilters.status === "all" ? "" : nextFilters.status,
      needs_reconciliation: nextFilters.needsReconciliation,
      purchase_type: nextFilters.purchaseType,
      from: nextFilters.from,
      to: nextFilters.to,
      page: nextPage > 1 ? String(nextPage) : "",
    };

    for (const [key, value] of Object.entries(values)) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    query.delete("payment_status");
    query.delete("search");
    query.delete("module");
    const nextQuery = query.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
  };

  const updateFilter = (key: keyof TransactionFilterValues, value: string) => {
    syncFilters({ ...filters, [key]: value } as TransactionFilterValues);
  };
  const syncSelectedPaymentId = (paymentId: string | null) => {
    const query = new URLSearchParams(queryString);
    if (paymentId) query.set("id", paymentId);
    else query.delete("id");
    const nextQuery = query.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
  };

  return (
    <div className="space-y-5" aria-labelledby="transactions-page-title">
      <h2 id="transactions-page-title" className="sr-only">Transactions</h2>
      <FilterBar filters={filters} onChange={updateFilter} onReset={() => syncFilters(defaultFilters)} />
      {paymentsQuery.isPending && !paymentsQuery.data ? <LoadingState /> : null}
      {paymentsQuery.isError ? (
        <ErrorState error={paymentsQuery.error} onRetry={() => paymentsQuery.refetch()} isRetrying={paymentsQuery.isFetching} />
      ) : null}
      {paymentsQuery.data ? (
        <TransactionTable
          payments={paymentsQuery.data.items}
          page={paymentsQuery.data.page}
          pageSize={paymentsQuery.data.page_size || PAGE_SIZE}
          total={paymentsQuery.data.total}
          isFetching={paymentsQuery.isFetching}
          tenantNames={tenantNames}
          onPageChange={(nextPage) => syncFilters(filters, nextPage)}
          onSelect={syncSelectedPaymentId}
        />
      ) : null}
      {selectedPaymentId ? (
        <div ref={detailsRef} className="scroll-mt-24">
          <PlatformTransactionDetailsPanel paymentId={selectedPaymentId} onClose={() => syncSelectedPaymentId(null)} />
        </div>
      ) : null}
    </div>
  );
}

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}