"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";

import { listSettlements } from "@ihp/commerce";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";

import { buildSettlementListParams, settlementFiltersFromQuery, type SettlementFilters } from "./platform-settlements-live";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

import {
  card,
  PAGE_SIZE,
  PlatformFeeCard,
  RunSettlementCard,
  SettlementConfiguration,
  SettlementDetails,
  SettlementError,
  SettlementList,
} from "./PlatformSettlementsLiveParts";
import PlatformPayoutAttemptsPanel from "./PlatformPayoutAttemptsPanel";

const emptyFilters: SettlementFilters = { tenantId: "", status: "", from: "", to: "" };

/** Renders backend settlement data through the authenticated, GET-only Super Admin Commerce BFF. */
export default function PlatformSettlementsLiveScreen() {
  const { t } = useTranslation("platform");
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(() => settlementFiltersFromQuery(searchParams));
  const [appliedFilters, setAppliedFilters] = useState(() => settlementFiltersFromQuery(searchParams));
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (selectedId) detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);
  const tenantsQuery = usePlatformEnterpriseTenants();
  const selectedEnterpriseName = tenantsQuery.data?.items.find((tenant) => tenant.id === appliedFilters.tenantId)?.name;
  const enterpriseOptions: SearchableSelectOption[] = [
    { value: "", label: "All enterprises" },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ];
  const statusOptions = [
    { value: "", label: "All statuses" },
    ...["pending", "processing", "paid", "completed", "failed", "cancelled", "on_hold", "review"].map((status) => ({
      value: status,
      label: status.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    })),
  ];
  const params = useMemo(() => buildSettlementListParams(appliedFilters, page, PAGE_SIZE), [appliedFilters, page]);
  const listQuery = useQuery({
    queryKey: ["platform-commerce", "settlements", params],
    queryFn: () => listSettlements(params, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });
  const updateFilter = <K extends keyof SettlementFilters>(key: K, value: SettlementFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return <div className="space-y-5" aria-labelledby="settlements-page-title">
    <h2 id="settlements-page-title" className="sr-only">{t("commerceSettlements.pageTitle")}</h2>
    <section className={card} aria-labelledby="settlements-filters-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 id="settlements-filters-title" className="text-base font-bold text-[#06201c]">{t("commerceSettlements.filtersTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceSettlements.filtersDescription")}</p></div><div className="flex gap-2"><button type="button" onClick={() => { setAppliedFilters(filters); setPage(1); }} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white">{t("commerceSettlements.applyFilters")}</button><button type="button" disabled={!Object.values(filters).some(Boolean) && !Object.values(appliedFilters).some(Boolean)} onClick={() => { setFilters(emptyFilters); setAppliedFilters(emptyFilters); setPage(1); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45">{t("commerceSettlements.resetFilters")}</button></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold text-[#31594d]">Enterprise<SearchableSelectField value={filters.tenantId} options={enterpriseOptions} placeholder="Search enterprises" onChange={(value) => updateFilter("tenantId", value)} /></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.status")}<SearchableSelectField value={filters.status} options={statusOptions} placeholder="Search statuses" onChange={(value) => updateFilter("status", value)} /></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.from")}<input type="date" value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" /></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.to")}<input type="date" value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" /></label>
      </div>
    </section>

    {listQuery.isPending && !listQuery.data ? <section className={card} role="status" aria-live="polite">{t("commerceSettlements.loadingList")}</section> : null}
    {listQuery.isError ? <SettlementError error={listQuery.error} retry={() => void listQuery.refetch()} busy={listQuery.isFetching} label={t("commerceSettlements.listTitle")} /> : null}
    {listQuery.data ? <SettlementList data={listQuery.data} requestedPage={page} busy={listQuery.isFetching} onPage={setPage} onSelect={setSelectedId} /> : null}

    <div ref={detailsRef} className="scroll-mt-24">
      {selectedId ? <SettlementDetails settlementId={selectedId} onClose={() => setSelectedId(null)} /> : <section className={card} aria-labelledby="settlement-detail-empty-title"><h2 id="settlement-detail-empty-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.detailsTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceSettlements.selectSettlement")}</p></section>}
    </div>
    <SettlementConfiguration tenantId={appliedFilters.tenantId} tenantName={selectedEnterpriseName} />
    <RunSettlementCard />
    <PlatformPayoutAttemptsPanel />
    <PlatformFeeCard />
    <p className="text-xs leading-5 text-[#52736a]">{t("commerceSettlements.financialNote")}</p>
  </div>;
}