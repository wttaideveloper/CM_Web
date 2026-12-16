"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getTaxProviderLogs, type TaxProviderLogsParams, type TaxProviderLogResponse } from "@ihp/commerce";
import { DateCell, StatusPill } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { getCountrySearchOptions } from "./tax-jurisdiction-options";
import { toInclusiveTaxLogDate } from "./platform-tax-logs";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const PAGE_SIZE = 20;
const emptyFilters: TaxProviderLogsParams = {};
const eventLabels: Record<TaxProviderLogResponse["event"], string> = {
  fallback_used: "Manual tax used",
  blocked: "Checkout stopped",
  transaction_failed: "Payment tax record needs review",
  reversal_failed: "Refund tax adjustment needs review",
};
const eventGuidance: Record<TaxProviderLogResponse["event"], string> = {
  fallback_used: "Automatic tax calculation was unavailable, so matching manual tax rules were used.",
  blocked: "Tax could not be calculated, so checkout was stopped before the payment could continue.",
  transaction_failed: "The payment completed, but its tax record could not be confirmed.",
  reversal_failed: "The refund was processed, but its tax adjustment could not be confirmed.",
};
const eventNextSteps: Record<TaxProviderLogResponse["event"], string> = {
  fallback_used: "Review the manual tax rule for this sale and confirm the calculated tax is correct.",
  blocked: "Review the tax setup and the buyer's address, then retry checkout after correcting any missing details.",
  transaction_failed: "Review the payment's tax record. The system will retry recording it automatically.",
  reversal_failed: "Review the refund's tax adjustment. The system will retry recording it automatically.",
};

/** Displays paginated tax calculation issues using supported filters and user-friendly guidance. */
export default function PlatformTaxLogsPanel() {
  const { t } = useTranslation("platformTaxRules");
  const [draft, setDraft] = useState<TaxProviderLogsParams>(emptyFilters);
  const [filters, setFilters] = useState<TaxProviderLogsParams>(emptyFilters);
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const tenantsQuery = usePlatformEnterpriseTenants();
  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const tenantNames = useMemo(() => new Map((tenantsQuery.data?.items ?? []).map((tenant) => [tenant.id, tenant.name])), [tenantsQuery.data?.items]);
  const tenantOptions = useMemo<SearchableSelectOption[]>(() => [
    { value: "", label: t("taxLogs.allEnterprises") },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ], [tenantsQuery.data?.items, t]);
  const params = useMemo(() => ({
    ...filters,
    date_to: toInclusiveTaxLogDate(filters.date_to),
    page,
    page_size: PAGE_SIZE,
  }), [filters, page]);
  const query = useQuery({
    queryKey: ["platform-commerce", "tax", "provider-logs", params],
    queryFn: () => getTaxProviderLogs(params, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Object.values(draft).some(Boolean) || Object.values(filters).some(Boolean);

  const updateFilter = (key: keyof TaxProviderLogsParams, value: string) => {
    setDraft((current) => ({ ...current, [key]: value || undefined }));
  };
  const applyFilters = () => {
    setFilters({ ...draft });
    setPage(1);
    setExpandedId(null);
  };
  const resetFilters = () => {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
    setExpandedId(null);
  };

  return (
    <section className={card} aria-labelledby="tax-logs-title">
      <h2 id="tax-logs-title" className="text-lg font-bold text-[#06201c]">{t("taxLogs.title", { defaultValue: "Tax Activity & Issues" })}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("taxLogs.description", { defaultValue: "Review stopped checkouts, manual tax calculations, and tax records that need attention." })}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm font-semibold text-[#31594d]"><span className="block">{t("taxLogs.event")}</span>
          <select value={draft.event ?? ""} onChange={(event) => updateFilter("event", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal">
            <option value="">{t("taxLogs.allEvents")}</option>
            {(["fallback_used", "blocked", "transaction_failed", "reversal_failed"] as const).map((event) => <option key={event} value={event}>{t(`taxLogs.events.${event}`)}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-[#31594d]"><span className="block">{t("taxLogs.country")}</span>
          <SearchableSelectField value={draft.country ?? ""} options={countryOptions} placeholder={t("countrySearchPlaceholder")} onChange={(value) => updateFilter("country", value)} />
        </label>
        <label className="block text-sm font-semibold text-[#31594d]"><span className="block">{t("taxLogs.enterprise")}</span>
          <SearchableSelectField value={draft.tenant_id ?? ""} options={tenantOptions} placeholder={t("taxLogs.searchEnterprise")} onChange={(value) => updateFilter("tenant_id", value)} />
        </label>
        <DateFilter id="tax-logs-date-from" label={t("taxLogs.from")} hint={t("taxLogs.fromPlaceholder", { defaultValue: "Optional start date" })} value={draft.date_from ?? ""} onChange={(value) => updateFilter("date_from", value)} />
        <DateFilter id="tax-logs-date-to" label={t("taxLogs.to")} hint={t("taxLogs.toPlaceholder", { defaultValue: "Optional end date" })} value={draft.date_to ?? ""} onChange={(value) => updateFilter("date_to", value)} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={applyFilters} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white">{t("taxLogs.apply")}</button>
        <button type="button" disabled={!hasFilters} onClick={resetFilters} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45">{t("taxLogs.reset")}</button>
      </div>
      {query.isPending && !query.data ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("taxLogs.loading")}</p> : null}
      {query.isError ? <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-[#b42318]" role="alert"><span>{t("taxLogs.loadFailed")}</span><button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="underline">{t("retry")}</button></div> : null}
      {query.data && query.data.items.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("taxLogs.empty")}</p> : null}
      {query.data && query.data.items.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[760px] w-full text-left text-sm">
            <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]">
              <tr><th className="px-3 py-3">{t("taxLogs.timestamp")}</th><th className="px-3 py-3">{t("taxLogs.provider")}</th><th className="px-3 py-3">{t("taxLogs.eventName")}</th><th className="px-3 py-3">{t("taxLogs.jurisdiction")}</th><th className="px-3 py-3">{t("taxLogs.enterprise")}</th><th className="px-3 py-3">{t("taxLogs.details")}</th></tr>
            </thead>
            <tbody>{query.data.items.map((log) => <TaxLogRow key={log.id} log={log} enterpriseName={log.tenant_id ? tenantNames.get(log.tenant_id) ?? t("taxLogs.enterpriseUnavailable") : t("taxLogs.platform")} expanded={expandedId === log.id} onToggle={() => setExpandedId(expandedId === log.id ? null : log.id)} />)}</tbody>
          </table>
        </div>
      ) : null}
      {query.data && query.data.items.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f0] pt-3 text-sm text-[#52736a]">
          <span>{t("taxLogs.page", { page, pages: totalPages, total })}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || query.isFetching} onClick={() => setPage((current) => current - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("taxLogs.previous")}</button>
            <button type="button" disabled={page >= totalPages || query.isFetching} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("taxLogs.next")}</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TaxLogRow({ log, enterpriseName, expanded, onToggle }: { log: TaxProviderLogResponse; enterpriseName: string; expanded: boolean; onToggle: () => void }) {
  const { t } = useTranslation("platformTaxRules");
  const jurisdiction = [log.country, log.state].filter((value): value is string => Boolean(value)).join(" · ") || "—";
  const eventLabel = t(`taxLogs.events.${log.event}`, { defaultValue: eventLabels[log.event] });
  const providerLabel = log.provider === "stripe_tax"
    ? t("stripeTaxProvider")
    : log.provider === "manual"
      ? t("manualProvider")
      : t("taxLogs.unknownProvider");
  const status = log.event === "fallback_used" ? "pending" : "failed";
  return (
    <>
      <tr className="border-b border-[#edf3f0]">
        <td className="whitespace-nowrap px-3 py-3"><DateCell value={log.created_at} /></td>
        <td className="px-3 py-3">{providerLabel}</td>
        <td className="px-3 py-3"><StatusPill status={status} label={eventLabel} /></td>
        <td className="px-3 py-3">{jurisdiction}</td>
        <td className="px-3 py-3">{enterpriseName}</td>
        <td className="px-3 py-3"><button type="button" aria-expanded={expanded} onClick={onToggle} className="font-semibold text-[#1f6a58] underline">{t("taxLogs.details")}</button></td>
      </tr>
      {expanded ? <tr className="border-b border-[#edf3f0] bg-[#f9fcfa]"><td colSpan={6} className="px-4 py-3">
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <LogField label={t("taxLogs.provider", { defaultValue: "Tax method" })} value={providerLabel} />
          <LogField label={t("taxLogs.eventName")} value={eventLabel} />
          <LogField label={t("taxLogs.jurisdiction")} value={jurisdiction} />
          <LogField label={t("taxLogs.enterprise")} value={enterpriseName} />
          {log.mode ? <LogField label={t("taxLogs.calculationMode", { defaultValue: "Calculation environment" })} value={log.mode === "test" ? t("testMode") : log.mode === "live" ? t("liveMode") : t("taxLogs.modeUnavailable", { defaultValue: "Not available" })} /> : null}
          <div className="sm:col-span-2 lg:col-span-3"><LogField label={t("taxLogs.whatHappened", { defaultValue: "What happened" })} value={t(`taxLogs.guidance.${log.event}`, { defaultValue: eventGuidance[log.event] })} /></div>
          <div className="sm:col-span-2 lg:col-span-3"><LogField label={t("taxLogs.suggestedNextStep", { defaultValue: "Suggested next step" })} value={t(`taxLogs.nextSteps.${log.event}`, { defaultValue: eventNextSteps[log.event] })} /></div>
        </dl>
      </td></tr> : null}
    </>
  );
}

function DateFilter({ id, label, hint, value, onChange }: { id: string; label: string; hint: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-sm font-semibold text-[#31594d]"><span className="block">{label}</span><input id={id} type="date" value={value} aria-describedby={`${id}-hint`} title={hint} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal" /><span id={`${id}-hint`} className="mt-1 block text-xs font-normal text-[#718980]">{hint}</span></label>;
}

function LogField({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-[#31594d]">{value || "—"}</dd></div>;
}

