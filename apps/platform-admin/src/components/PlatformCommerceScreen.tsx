"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CommerceApiError, getCommerceOverview, getTaxProviderLogs, listPayments, type TaxProviderLogsParams } from "@ihp/commerce";

import { buildCommerceDrilldownHref, buildOverviewQueryParams, getNeedsAttentionSummary, hasInvalidOverviewDateRange, type OverviewFilterValues } from "./platform-commerce-overview";
import { buildRecentTransactionsParams } from "./platform-commerce-recent";
import { platformCommerceRequest } from "../lib/platform-commerce-client";
import type { PlatformCommerceSection } from "../lib/platform-commerce-routes";

const PlatformCouponsScreen = dynamic(() => import("./PlatformCouponsScreen"), { loading: CommerceSectionFallback });
const PlatformAgreementsScreen = dynamic(() => import("./PlatformAgreementsScreen"), { loading: CommerceSectionFallback });
const PlatformSubscriptionsScreen = dynamic(() => import("./PlatformSubscriptionsScreen"), { loading: CommerceSectionFallback });
const PlatformCurrenciesScreen = dynamic(() => import("./PlatformCurrenciesScreen"), { loading: CommerceSectionFallback });
const PlatformPaymentSettingsScreen = dynamic(() => import("./PlatformPaymentSettingsScreen"), { loading: CommerceSectionFallback });
const PlatformTaxProviderConfigScreen = dynamic(() => import("./PlatformTaxProviderConfigScreen"), { loading: CommerceSectionFallback });
const PlatformTransactionsLiveScreen = dynamic(() => import("./PlatformTransactionsLiveScreen"), { loading: CommerceSectionFallback });
const PlatformRefundsLiveScreen = dynamic(() => import("./PlatformRefundsLiveScreen"), { loading: CommerceSectionFallback });
const PlatformInvoicesLiveScreen = dynamic(() => import("./PlatformInvoicesLiveScreen"), { loading: CommerceSectionFallback });
const PlatformCommerceRecentTransactions = dynamic(() => import("./PlatformCommerceRecentTransactions"), { loading: CommerceSectionFallback });
const PlatformCommerceOverviewMetrics = dynamic(() => import("./PlatformCommerceOverviewMetrics"), { loading: CommerceSectionFallback });
const EnterpriseSearchSelect = dynamic(() => import("./EnterpriseSearchSelect"), { loading: CommerceSectionFallback });
const PlatformSettlementsLiveScreen = dynamic(() => import("./PlatformSettlementsLiveScreen"), { loading: CommerceSectionFallback });
const PlatformReportsScreen = dynamic(() => import("./PlatformReportsLiveScreen"), { loading: CommerceSectionFallback });
const PlatformWiseTreasuryScreen = dynamic(() => import("./PlatformWiseTreasuryScreen"), { loading: CommerceSectionFallback });

function CommerceSectionFallback() {
  return <div aria-hidden="true" className="min-h-40 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f1f5f3]" />;
}

function formatDateInput(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createDefaultFilters(): OverviewFilterValues {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return { from: formatDateInput(from), to: formatDateInput(to), enterprise: "" };
}

const sections: Record<PlatformCommerceSection, { title: string; description: string }> = {
  overview: { title: "Commerce Overview", description: "Track payment, refund, tax, and settlement activity across the platform." },
  "payment-settings": { title: "Payment Settings", description: "Review payment gateways and run connection health checks." },
  currencies: { title: "Currencies & Exchange Rates", description: "Review supported currencies and current exchange rates." },
  tax: { title: "Tax Management", description: "Configure Stripe Tax, registrations, fallback rules, and test calculation previews." },
  transactions: { title: "Transactions", description: "Review payments, inspect customer and enterprise details, and follow payment activity." },
  refunds: { title: "Refund Management", description: "Review refund requests, track their progress, and take eligible actions." },
  settlements: { title: "Merchant Settlements", description: "Review settlement totals, verify calculations, and manage eligible payout actions." },
  wise: { title: "Wise Treasury", description: "Review Wise balances, configure funding preferences, and initiate supported currency sweeps." },
  invoices: { title: "Invoices", description: "View invoice and credit note records, download PDFs, and review invoice templates." },
  agreements: { title: "Payment Agreements", description: "Create, issue, withdraw, and review payment agreements with enterprises." },
  subscriptions: { title: "Subscriptions", description: "Create and retire billing plans and review active subscriptions." },
  coupons: { title: "Coupons", description: "Create and manage discount coupons for the platform and enterprises." },
  reports: { title: "Reports & Audit", description: "Compare financial reports, review reconciliation results, and inspect audit history." },
};

function filtersFromQuery(query: { get: (key: string) => string | null }, defaults: OverviewFilterValues): OverviewFilterValues {
  return {
    from: query.get("from") ?? defaults.from,
    to: query.get("to") ?? defaults.to,
    enterprise: query.get("enterprise") ?? defaults.enterprise,
  };
}

/** Renders the Super Admin commerce pages and overview. */
export default function PlatformCommerceScreen({ section }: { section: PlatformCommerceSection }) {
  const activeSection = section;
  const { t } = useTranslation("platform");
  const meta = activeSection === "wise"
    ? { title: t("commerceWise.pageTitle"), description: t("commerceWise.pageDescription") }
    : sections[activeSection];
  const searchParams = useSearchParams();

  return (
    <main className="w-full min-w-0 overflow-x-hidden bg-white px-4 py-5 sm:px-6 sm:py-6">
      <div className="mx-auto w-full max-w-7xl space-y-5">
        <header>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#52736a]">SUPER ADMIN · COMMERCE MANAGEMENT</p>
          <h1 className="mt-1 text-2xl font-bold text-[#06201c]">{meta.title}</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-[#52736a]">{meta.description}</p>
        </header>
        {activeSection === "overview" ? <CommerceOverview key={searchParams.toString()} /> : activeSection === "payment-settings" ? <PlatformPaymentSettingsScreen /> : activeSection === "currencies" ? <PlatformCurrenciesScreen /> : activeSection === "tax" ? <PlatformTaxProviderConfigScreen /> : activeSection === "transactions" ? <PlatformTransactionsLiveScreen /> : activeSection === "refunds" ? <PlatformRefundsLiveScreen /> : activeSection === "settlements" ? <PlatformSettlementsLiveScreen /> : activeSection === "wise" ? <PlatformWiseTreasuryScreen /> : activeSection === "invoices" ? <PlatformInvoicesLiveScreen /> : activeSection === "agreements" ? <PlatformAgreementsScreen /> : activeSection === "subscriptions" ? <PlatformSubscriptionsScreen /> : activeSection === "coupons" ? <PlatformCouponsScreen /> : activeSection === "reports" ? <PlatformReportsScreen /> : <ComingSoonSection title={meta.title} />}
      </div>
    </main>
  );
}

function CommerceOverview() {
  const { t } = useTranslation("platform");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [defaultFilters] = useState(createDefaultFilters);
  const [filters, setFilters] = useState<OverviewFilterValues>(() => filtersFromQuery(searchParams, defaultFilters));
  const [appliedFilters, setAppliedFilters] = useState<OverviewFilterValues>(() => filtersFromQuery(searchParams, defaultFilters));
  const hasInvalidDraftDateRange = hasInvalidOverviewDateRange(filters);
  const hasInvalidAppliedDateRange = hasInvalidOverviewDateRange(appliedFilters);
  const queryParams = buildOverviewQueryParams(appliedFilters);
  const overviewQuery = useQuery({
    queryKey: ["platform-commerce", "overview", queryParams],
    queryFn: () => getCommerceOverview(queryParams, platformCommerceRequest),
    enabled: !hasInvalidAppliedDateRange,
    retry: false,
    staleTime: 30_000,
  });
  const recentParams = useMemo(() => buildRecentTransactionsParams(queryParams), [queryParams]);
  const recentQuery = useQuery({
    queryKey: ["commerce", "payments", recentParams],
    queryFn: () => listPayments(recentParams, platformCommerceRequest),
    enabled: !hasInvalidAppliedDateRange,
    retry: false,
    staleTime: 30_000,
  });
  const taxProviderLogParams = useMemo((): TaxProviderLogsParams => ({
    ...(appliedFilters.from ? { date_from: appliedFilters.from } : {}),
    ...(appliedFilters.to ? { date_to: appliedFilters.to } : {}),
    ...(appliedFilters.enterprise.trim() ? { tenant_id: appliedFilters.enterprise.trim() } : {}),
    page: 1,
    page_size: 1,
  }), [appliedFilters.enterprise, appliedFilters.from, appliedFilters.to]);
  const taxProviderLogsQuery = useQuery({
    queryKey: ["platform-commerce", "tax", "provider-logs", "overview", taxProviderLogParams],
    queryFn: async () => {
      const [transactionFailures, reversalFailures, blockedCalculations] = await Promise.all([
        getTaxProviderLogs({ ...taxProviderLogParams, event: "transaction_failed" }, platformCommerceRequest),
        getTaxProviderLogs({ ...taxProviderLogParams, event: "reversal_failed" }, platformCommerceRequest),
        getTaxProviderLogs({ ...taxProviderLogParams, event: "blocked" }, platformCommerceRequest),
      ]);
      return {
        transactionFailures: transactionFailures.total,
        reversalFailures: reversalFailures.total,
        blockedCalculations: blockedCalculations.total,
      };
    },
    enabled: !hasInvalidAppliedDateRange,
    retry: false,
    staleTime: 30_000,
  });

  const syncFilters = (nextFilters: OverviewFilterValues) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(nextFilters)) {
      if (value) query.set(key, value);
    }
    const queryString = query.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  };

  const updateFilter = (key: keyof OverviewFilterValues, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const applyFilters = () => {
    if (hasInvalidOverviewDateRange(filters)) return;
    setAppliedFilters(filters);
    syncFilters(filters);
  };
  const hasCustomFilters = filters.from !== defaultFilters.from
    || filters.to !== defaultFilters.to
    || filters.enterprise !== defaultFilters.enterprise;

  return (
    <>
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="commerce-filters-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div><h2 id="commerce-filters-title" className="text-base font-bold text-[#06201c]">{t("commerceOverview.filtersTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceOverview.filtersDescription")}</p></div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><button type="button" disabled={hasInvalidDraftDateRange} onClick={applyFilters} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white hover:bg-[#195646] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto">{t("commerceOverview.applyFilters")}</button><button type="button" disabled={!hasCustomFilters} onClick={() => { setFilters(defaultFilters); setAppliedFilters(defaultFilters); syncFilters(defaultFilters); }} className="w-full rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto">{t("commerceOverview.resetFilters")}</button></div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-sm font-semibold text-[#31594d]">{t("commerceOverview.from")}<input type="date" max={filters.to || undefined} aria-invalid={hasInvalidDraftDateRange} aria-describedby={hasInvalidDraftDateRange ? "commerce-filter-date-error" : undefined} value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] outline-none focus:border-[#1f6a58] focus-visible:ring-2 focus-visible:ring-[#bce8d1]" /></label>
          <label className="block text-sm font-semibold text-[#31594d]">{t("commerceOverview.to")}<input type="date" min={filters.from || undefined} aria-invalid={hasInvalidDraftDateRange} aria-describedby={hasInvalidDraftDateRange ? "commerce-filter-date-error" : undefined} value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] outline-none focus:border-[#1f6a58] focus-visible:ring-2 focus-visible:ring-[#bce8d1]" /></label>
          <EnterpriseSearchSelect
            value={filters.enterprise}
            onChange={(value) => updateFilter("enterprise", value)}
            label={t("commerceOverview.enterprise")}
            placeholder={t("commerceOverview.enterprisePlaceholder")}
            loadingText={t("commerceOverview.enterprisesLoading")}
            loadErrorText={t("commerceOverview.enterprisesLoadFailed")}
            noResultsText={t("commerceOverview.noMatchingEnterprises")}
            manualIdOptionText={t("commerceOverview.useEnterpriseId")}
          />
        </div>
        {hasInvalidDraftDateRange ? <p id="commerce-filter-date-error" role="alert" className="mt-3 text-sm text-[#b42318]">{t("commerceOverview.invalidDateRange")}</p> : null}
      </section>

      {hasInvalidAppliedDateRange ? null : overviewQuery.isPending ? <OverviewSkeleton /> : overviewQuery.error ? <OverviewError error={overviewQuery.error} onRetry={() => void overviewQuery.refetch()} /> : overviewQuery.data ? <>
        <PlatformCommerceOverviewMetrics
          overview={overviewQuery.data}
          filters={appliedFilters}
          taxIssues={taxProviderLogsQuery.data ?? null}
          taxIssuesPending={taxProviderLogsQuery.isPending}
        />
        {(() => {
          const attention = getNeedsAttentionSummary(
            overviewQuery.data.needs_attention,
            taxProviderLogsQuery.data ?? null,
            taxProviderLogsQuery.isError,
          );
          return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="commerce-needs-attention-title">
            <h2 id="commerce-needs-attention-title" className="text-lg font-bold text-[#06201c]">{t("commerceOverview.needsAttentionTitle")}</h2>
            {attention.metrics.length ? <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{attention.metrics.map((item) => <li key={item.labelKey}><Link href={buildCommerceDrilldownHref(item.href, appliedFilters)} className="group block h-full rounded-xl border border-[#edf3f0] p-3 transition hover:border-[#b9d8ce] hover:bg-[#f9fcfa] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"><span className="text-xs font-semibold text-[#52736a]">{t(`commerceOverview.attention.${item.labelKey}`)}</span><span className="mt-1 flex items-center justify-between gap-2"><span className="text-xl font-bold text-[#06201c]">{item.value}</span><span className="text-xs font-semibold text-[#1f6a58]">{t("commerceOverview.view")}</span></span></Link></li>)}</ul> : null}
            {attention.metrics.length === 0 && !attention.hasUnreportedMetrics && !taxProviderLogsQuery.isPending ? <p className="mt-2 text-sm font-semibold text-[#1f6a58]">{t("commerceOverview.noOutstandingIssues")}</p> : null}
            {attention.metrics.length === 0 && !attention.hasUnreportedMetrics && taxProviderLogsQuery.isPending ? <p className="mt-2 text-sm text-[#52736a]" role="status">{t("commerceOverview.taxProviderLoading")}</p> : null}
            {attention.hasUnreportedMetrics ? <p className="mt-2 text-sm text-[#7f5b16]">{t("commerceOverview.attentionUnavailable")}</p> : null}
          </section>;
        })()}
        <PlatformCommerceRecentTransactions payments={recentQuery.data?.items ?? []} isLoading={recentQuery.isPending} isError={recentQuery.isError} onRetry={() => void recentQuery.refetch()} />
      </> : <PlatformCommerceRecentTransactions payments={[]} isLoading={false} isError={false} onRetry={() => void recentQuery.refetch()} />}
    </>
  );
}

function OverviewSkeleton() {
  const { t } = useTranslation("platform");
  return (
    <div className="space-y-5" role="status" aria-live="polite" aria-busy="true" aria-label={t("commerceOverview.loadingOverview")}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f1f5f3]" />)}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-48 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f1f5f3]" />)}
      </div>
      <div className="h-40 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f1f5f3]" />
      <div className="h-64 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f1f5f3]" />
    </div>
  );
}

function OverviewError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation("platform");
  const message = error instanceof CommerceApiError ? `${error.status} · ${error.message}` : t("commerceOverview.overviewErrorFallback");
  return <section className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-6 shadow-sm" role="alert"><p className="font-semibold text-[#b42318]">{t("commerceOverview.overviewErrorTitle")}</p><p className="mt-1 text-sm text-[#7f2f28]">{message}</p><button type="button" onClick={onRetry} className="mt-4 rounded-full border border-[#dba8a2] px-4 py-2 text-sm font-semibold text-[#9c2f24]">{t("commerceOverview.retry")}</button></section>;
}

function ComingSoonSection({ title }: { title: string }) {
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-8 text-center shadow-sm sm:p-12"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f6ee] text-2xl font-bold text-[#1f6a58]">◌</div><h2 className="mt-5 text-xl font-bold text-[#06201c]">{title} is coming soon</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#52736a]">This section is not available yet. Please check back later.</p><Link href="/commerce" className="mt-5 inline-flex rounded-full bg-[#1f6a58] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#195646]">Back to Commerce Overview</Link></section>;
}
