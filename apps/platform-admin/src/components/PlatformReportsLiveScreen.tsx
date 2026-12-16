"use client";

import type { PaymentStatus } from "@ihp/commerce";
import { useMemo, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";

import { buildReportExportParams, reportCategories, reportCategoryFromQuery, type AppliedReportFilters, type ReportCategory } from "./platform-reports";
import { PlatformReportPanel } from "./PlatformReportPanels";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

const emptyFilters: AppliedReportFilters = {};
const PAYMENT_STATUS_OPTIONS: readonly { value: PaymentStatus; label: string }[] = [
  { value: "succeeded", label: "Succeeded / Paid" },
  { value: "authorized", label: "Authorized" },
  { value: "processing", label: "Processing" },
  { value: "requires_action", label: "Requires action" },
  { value: "requires_payment_method", label: "Requires payment method" },
  { value: "failed", label: "Failed" },
  { value: "review", label: "Under review" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
];
const titleKeys: Record<ReportCategory, string> = {
  payments: "paymentsTab", refunds: "refundsTab", currencies: "currenciesTab", tax: "taxTab",
  settlements: "settlementsTab", "exchange-rates": "exchangeRatesTab", reconciliation: "reconciliationTab", "finance-audit": "auditTab",
};
const STATUS_OPTIONS: Record<"payments" | "refunds" | "settlements", readonly { value: string; label: string }[]> = {
  payments: PAYMENT_STATUS_OPTIONS,
  refunds: [
    { value: "requested", label: "Requested" },
    { value: "approved", label: "Approved" },
    { value: "processing", label: "Processing" },
    { value: "completed", label: "Completed" },
    { value: "rejected", label: "Rejected" },
    { value: "failed", label: "Failed" },
  ],
  settlements: [
    { value: "pending", label: "Pending" },
    { value: "processing", label: "Processing" },
    { value: "paid", label: "Paid" },
    { value: "completed", label: "Completed" },
    { value: "failed", label: "Failed" },
    { value: "cancelled", label: "Cancelled" },
    { value: "on_hold", label: "On hold" },
    { value: "review", label: "Under review" },
  ],
};

/** Presents read-only backend financial reports, mounting queries only for the active tab. */
export default function PlatformReportsLiveScreen() {
  const { t } = useTranslation("platform");
  const searchParams = useSearchParams();
  const tenantsQuery = usePlatformEnterpriseTenants();
  const [category, setCategory] = useState<ReportCategory>(() => reportCategoryFromQuery(searchParams));
  const [draft, setDraft] = useState<AppliedReportFilters>(() => reportFiltersFromQuery(searchParams));
  const [applied, setApplied] = useState<AppliedReportFilters>(() => reportFiltersFromQuery(searchParams));
  const update = (key: keyof AppliedReportFilters, value: string) => setDraft((current) => ({ ...current, [key]: value || undefined }));
  const enterpriseOptions = useMemo<SearchableSelectOption[]>(() => [
    { value: "", label: t("commerceReports.allEnterprises") },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({
      value: tenant.id,
      label: tenant.name,
      keywords: [tenant.id],
    })),
  ], [tenantsQuery.data, t]);
  const enterpriseNames = useMemo(
    () => new Map((tenantsQuery.data?.items ?? []).map((tenant) => [tenant.id, tenant.name])),
    [tenantsQuery.data],
  );
  const filterKeys: (keyof AppliedReportFilters)[] = category === "payments" ? ["date_from", "date_to", "tenant_id", "status", "currency"]
    : ["refunds", "settlements"].includes(category) ? ["date_from", "date_to", "tenant_id", "status"]
      : category === "currencies" ? ["date_from", "date_to", "tenant_id"]
        : category === "exchange-rates" ? ["date_from", "date_to", "quote"]
          : category === "tax" ? ["date_from", "date_to", "tenant_id", "group_by", "tax_source", "provider", "country", "state", "tax_type", "tax_exempt", "reverse_charge"]
            : category === "finance-audit" ? ["date_from", "date_to", "tenant_id", "entity_type", "entity_id", "action", "actor_id"]
              : ["date_from", "date_to"];
  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const current = reportCategories.indexOf(category);
    const next = event.key === "Home" ? 0 : event.key === "End" ? reportCategories.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + reportCategories.length) % reportCategories.length;
    const nextCategory = reportCategories[next]!;
    setCategory(nextCategory);
    requestAnimationFrame(() => document.getElementById(`report-tab-${nextCategory}`)?.focus());
  };
  const reset = () => { setDraft(emptyFilters); setApplied(emptyFilters); };
  const renderFilterControl = (key: keyof AppliedReportFilters) => {
    if (key === "tenant_id") {
      return (
        <>
          <SearchableSelectField
            value={draft.tenant_id ?? ""}
            options={enterpriseOptions}
            onChange={(value) => update("tenant_id", value)}
            placeholder={t("commerceReports.searchEnterprises")}
            disabled={tenantsQuery.isPending || tenantsQuery.isError}
          />
          {tenantsQuery.isPending ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceReports.enterprisesLoading")}</span> : null}
          {tenantsQuery.isError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("commerceReports.enterprisesLoadFailed")}</span> : null}
        </>
      );
    }
    if (key === "date_from" || key === "date_to") {
      return <input type="date" value={draft[key] ?? ""} onChange={(event) => update(key, event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" />;
    }
    if (key === "group_by") {
      return <select value={draft.group_by ?? ""} onChange={(event) => update("group_by", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"><option value="">{t("commerceReports.all")}</option>{["tax_type", "country", "state", "name", "month", "day"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select>;
    }
    if (key === "status" && (category === "payments" || category === "refunds" || category === "settlements")) {
      return <select value={draft.status ?? ""} onChange={(event) => update("status", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"><option value="">{t("commerceReports.all")}</option>{STATUS_OPTIONS[category].map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
    }
    if (key === "currency") {
      return <input type="search" maxLength={3} value={draft.currency ?? ""} onChange={(event) => update("currency", event.target.value.toUpperCase())} placeholder="e.g. INR, USD" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal uppercase text-[#06201c]" />;
    }
    if (key === "tax_source") {
      return <select value={draft.tax_source ?? ""} onChange={(event) => update("tax_source", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"><option value="">{t("commerceReports.all")}</option><option value="third_party">{t("commerceReports.taxSource.stripeTax")}</option><option value="manual_fallback">{t("commerceReports.taxSource.manualFallback")}</option><option value="manual">{t("commerceReports.taxSource.manual")}</option></select>;
    }
    if (key === "provider") {
      return <select value={draft.provider ?? ""} onChange={(event) => update("provider", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"><option value="">{t("commerceReports.all")}</option><option value="stripe_tax">Stripe Tax</option><option value="manual">Manual</option></select>;
    }
    if (key === "tax_exempt" || key === "reverse_charge") {
      return <select value={draft[key] ?? ""} onChange={(event) => update(key, event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"><option value="">{t("commerceReports.all")}</option><option value="true">{t("commerceReports.yes")}</option><option value="false">{t("commerceReports.no")}</option></select>;
    }
    return <input type="search" value={draft[key] ?? ""} onChange={(event) => update(key, event.target.value)} placeholder={t("commerceReports.filterPlaceholder", { label: t(`commerceReports.filter.${key}`).toLowerCase() })} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" />;
  };

  return <div className="space-y-5" aria-labelledby="reports-page-title">
    <h2 id="reports-page-title" className="sr-only">{t("commerceReports.pageTitle")}</h2>
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="report-filters-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 id="report-filters-title" className="text-base font-bold text-[#06201c]">{t("commerceReports.filtersTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceReports.filtersDescription")}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setApplied({ ...draft })} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white">{t("commerceReports.apply")}</button><button type="button" onClick={reset} disabled={!Object.values(draft).some(Boolean) && !Object.values(applied).some(Boolean)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45">{t("commerceReports.reset")}</button><ExportButtons category={category} filters={applied} /></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {filterKeys.map((key) => (
          <label key={key} className="text-sm font-semibold text-[#31594d]">
            {t(`commerceReports.filter.${key}`)}
            {renderFilterControl(key)}
          </label>
        ))}
      </div>
    </section>
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-3 shadow-sm" aria-labelledby="report-category-title"><h2 id="report-category-title" className="sr-only">{t("commerceReports.categories")}</h2><div role="tablist" aria-label={t("commerceReports.categories")} className="flex flex-wrap gap-2">{reportCategories.map((item) => <button key={item} id={`report-tab-${item}`} type="button" role="tab" aria-selected={category === item} aria-controls={`report-panel-${item}`} tabIndex={category === item ? 0 : -1} onClick={() => setCategory(item)} onKeyDown={handleTabKeyDown} className={`whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold ${category === item ? "bg-[#1f6a58] text-white" : "border border-[#d7e5df] text-[#52736a] hover:bg-[#f4faf7]"}`}>{t(`commerceReports.${titleKeys[item]}`)}</button>)}</div></section>
    <div id={`report-panel-${category}`} role="tabpanel" aria-labelledby={`report-tab-${category}`} tabIndex={0}><PlatformReportPanel key={`${category}-${JSON.stringify(applied)}`} category={category} filters={applied} enterpriseNames={enterpriseNames} /></div>
  </div>;
}

function reportFiltersFromQuery(query: { get: (key: string) => string | null }): AppliedReportFilters {
  return {
    ...(query.get("date_from") ? { date_from: query.get("date_from")! } : {}),
    ...(query.get("date_to") ? { date_to: query.get("date_to")! } : {}),
    ...(query.get("tenant_id") ? { tenant_id: query.get("tenant_id")! } : {}),
  };
}

const REPORT_PATH: Partial<Record<ReportCategory, string>> = {
  payments: "payment-reports/payments", refunds: "payment-reports/refunds", settlements: "payment-reports/settlements", currencies: "payment-reports/currency",
  tax: "tax/reports", "exchange-rates": "payment-reports/exchange-rates", reconciliation: "payment-reports/reconciliation",
};

function ExportButtons({ category, filters }: { category: ReportCategory; filters: AppliedReportFilters }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const download = async (format: "csv" | "json") => {
    const path = REPORT_PATH[category];
    if (!path) return;
    setBusy(format);
    setError(false);
    try {
      const params = buildReportExportParams(category, filters, format);
      if (!params) return;
      const res = await fetch(`/api/platform-super-admin/commerce/${path}?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${category}-report.${format}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };
  if (!REPORT_PATH[category]) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy !== null} onClick={() => void download("csv")} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45">{busy === "csv" ? "Exporting..." : "Export CSV"}</button>
      <button type="button" disabled={busy !== null} onClick={() => void download("json")} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45">{busy === "json" ? "Exporting..." : "Export JSON"}</button>
      {error ? <span role="alert" className="text-sm text-[#b42318]">Export failed. Try again.</span> : null}
    </span>
  );
}
