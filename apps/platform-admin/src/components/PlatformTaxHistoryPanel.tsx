"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getTaxHistory, type TaxHistoryParams } from "@ihp/commerce";
import { DateCell, MoneyCell, ShortId } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { getTaxHistoryTaxTypeOptions } from "./platform-tax-history";
import SearchableSelectField from "./SearchableSelectField";
import { getCountrySearchOptions, getStateSearchOptionsForCountry } from "./tax-jurisdiction-options";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const PAGE_SIZE = 20;
type TaxHistoryFilters = Pick<TaxHistoryParams, "country" | "state" | "tax_type" | "payment_id" | "date_from" | "date_to" | "tax_source" | "provider" | "tax_exempt" | "reverse_charge">;
const EMPTY_FILTERS: TaxHistoryFilters = {};

/** Displays paginated backend tax transactions with filters supported by the history endpoint. */
export default function PlatformTaxHistoryPanel() {
  const { t } = useTranslation("platformTaxRules");
  const [draft, setDraft] = useState<TaxHistoryFilters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<TaxHistoryFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const stateOptions = useMemo(() => getStateSearchOptionsForCountry(draft.country ?? ""), [draft.country]);
  const taxTypeOptions = useMemo(() => getTaxHistoryTaxTypeOptions(t), [t]);
  const params = useMemo(() => ({ ...filters, page, page_size: PAGE_SIZE }), [filters, page]);
  const query = useQuery({
    queryKey: ["platform-commerce", "tax", "history", params],
    queryFn: () => getTaxHistory(params, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });
  const pageSize = query.data?.page_size ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil((query.data?.total ?? 0) / pageSize));
  const hasFilters = hasSelectedFilters(draft) || hasSelectedFilters(filters);

  const updateFilter = (key: Exclude<keyof TaxHistoryFilters, "tax_exempt" | "reverse_charge">, value: string) => {
    setDraft((current) => ({ ...current, [key]: value || undefined }));
  };
  const updateBooleanFilter = (key: "tax_exempt" | "reverse_charge", value: string) => {
    setDraft((current) => ({ ...current, [key]: value === "" ? undefined : value === "true" }));
  };
  const applyFilters = () => {
    setFilters({ ...draft });
    setPage(1);
  };
  const resetFilters = () => {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  return (
    <section className={card} aria-labelledby="tax-history-title">
      <h2 id="tax-history-title" className="text-lg font-bold text-[#06201c]">{t("taxHistory.title")}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm font-semibold text-[#31594d]">{t("taxHistory.country")}<SearchableSelectField value={draft.country ?? ""} options={countryOptions} placeholder={t("taxHistory.countryPlaceholder")} onChange={(value) => {
          updateFilter("country", value);
          updateFilter("state", "");
        }} /></label>
        <label className="block text-sm font-semibold text-[#31594d]">{t("taxHistory.state")}<SearchableSelectField value={draft.state ?? ""} options={stateOptions} placeholder={t("taxHistory.statePlaceholder")} allowCustomValue onChange={(value) => updateFilter("state", value)} /></label>
        <label className="block text-sm font-semibold text-[#31594d]">{t("taxHistory.taxType")}<SearchableSelectField value={draft.tax_type ?? ""} options={taxTypeOptions} placeholder={t("taxHistory.taxTypePlaceholder")} allowCustomValue onChange={(value) => updateFilter("tax_type", value)} /></label>
        <HistoryInput label={t("taxHistory.paymentId")} placeholder={t("taxHistory.paymentIdPlaceholder")} value={draft.payment_id ?? ""} onChange={(value) => updateFilter("payment_id", value)} />
        <HistorySelect label={t("taxHistory.source")} value={draft.tax_source ?? ""} onChange={(value) => updateFilter("tax_source", value as NonNullable<TaxHistoryFilters["tax_source"]>)} options={[
          ["third_party", t("taxHistory.sources.provider")],
          ["manual_fallback", t("taxHistory.sources.manualFallback")],
          ["manual", t("taxHistory.sources.manual")],
        ]} anyLabel={t("taxHistory.anySource")} />
        <HistorySelect label={t("taxHistory.method")} value={draft.provider ?? ""} onChange={(value) => updateFilter("provider", value as NonNullable<TaxHistoryFilters["provider"]>)} options={[
          ["stripe_tax", t("taxHistory.providers.stripeTax")],
          ["manual", t("taxHistory.providers.manual")],
        ]} anyLabel={t("taxHistory.anyMethod")} />
        <HistorySelect label={t("taxHistory.taxExempt")} value={draft.tax_exempt === undefined ? "" : String(draft.tax_exempt)} onChange={(value) => updateBooleanFilter("tax_exempt", value)} options={[
          ["true", t("taxHistory.yes")],
          ["false", t("taxHistory.no")],
        ]} anyLabel={t("taxHistory.anyValue")} />
        <HistorySelect label={t("taxHistory.reverseCharge")} value={draft.reverse_charge === undefined ? "" : String(draft.reverse_charge)} onChange={(value) => updateBooleanFilter("reverse_charge", value)} options={[
          ["true", t("taxHistory.yes")],
          ["false", t("taxHistory.no")],
        ]} anyLabel={t("taxHistory.anyValue")} />
        <HistoryDate label={t("taxHistory.from")} placeholder={t("taxHistory.fromPlaceholder")} value={draft.date_from ?? ""} onChange={(value) => updateFilter("date_from", value)} />
        <HistoryDate label={t("taxHistory.to")} placeholder={t("taxHistory.toPlaceholder")} value={draft.date_to ?? ""} onChange={(value) => updateFilter("date_to", value)} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={applyFilters} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white">{t("taxHistory.apply")}</button>
        <button type="button" disabled={!hasFilters} onClick={resetFilters} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45">{t("taxHistory.reset")}</button>
      </div>
      {query.isPending && !query.data ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("taxHistory.loading")}</p> : null}
      {query.isError ? <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-[#b42318]" role="alert"><span>{t("taxHistory.loadFailed")}</span><button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="underline">{t("taxHistory.retry")}</button></div> : null}
      {query.data && query.data.items.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("taxHistory.empty")}</p> : null}
      {query.data && query.data.items.length > 0 ? (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-[900px] w-full text-left text-sm">
              <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]">
                <tr><th className="px-3 py-3">{t("taxHistory.timestamp")}</th><th className="px-3 py-3">{t("taxHistory.paymentId")}</th><th className="px-3 py-3">{t("taxHistory.jurisdiction")}</th><th className="px-3 py-3">{t("taxHistory.taxType")}</th><th className="px-3 py-3">{t("taxHistory.method")}</th><th className="px-3 py-3">{t("taxHistory.taxableAmount")}</th><th className="px-3 py-3">{t("taxHistory.taxAmount")}</th><th className="px-3 py-3">{t("taxHistory.flags")}</th></tr>
              </thead>
              <tbody>{query.data.items.map((item) => <tr key={item.id} className="border-b border-[#edf3f0]">
                <td className="whitespace-nowrap px-3 py-3"><DateCell value={item.created_at} /></td>
                <td className="px-3 py-3"><ShortId value={item.payment_id} /></td>
                <td className="px-3 py-3">{[item.country, item.state].filter(Boolean).join(" · ") || "—"}</td>
                <td className="px-3 py-3">{item.tax_type}</td>
                <td className="px-3 py-3">{t(taxSourceKey(item.tax_source))}</td>
                <td className="px-3 py-3"><MoneyCell value={item.taxable_amount} currency={item.item_currency} /></td>
                <td className="px-3 py-3"><MoneyCell value={item.tax_amount_charge} currency={item.charge_currency} /></td>
                <td className="px-3 py-3">{item.is_exempt ? t("taxHistory.exempt") : item.is_reverse_charge ? t("taxHistory.reverseCharge") : "—"}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f0] pt-3 text-sm text-[#52736a]">
            <span>{t("taxHistory.page", { page, pages: totalPages, total: query.data.total })}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1 || query.isFetching} onClick={() => setPage((current) => current - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("taxHistory.previous")}</button>
              <button type="button" disabled={page >= totalPages || query.isFetching} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("taxHistory.next")}</button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

function taxSourceKey(source: string | null | undefined): string {
  if (source === "third_party") return "taxHistory.providers.stripeTax";
  if (source === "manual_fallback") return "taxHistory.providers.manualFallback";
  return "taxHistory.providers.manual";
}

function hasSelectedFilters(filters: TaxHistoryFilters): boolean {
  return Object.values(filters).some((value) => value !== undefined && value !== "");
}

function HistoryInput({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-sm font-semibold text-[#31594d]">{label}<input type="search" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal" /></label>;
}

function HistorySelect({ label, value, options, anyLabel, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; anyLabel: string; onChange: (value: string) => void }) {
  return <label className="block text-sm font-semibold text-[#31594d]">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal"><option value="">{anyLabel}</option>{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></label>;
}

function HistoryDate({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  const descriptionId = useId();
  return <label className="block text-sm font-semibold text-[#31594d]">{label}<input type="date" aria-describedby={descriptionId} title={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal" /><span id={descriptionId} className="mt-1 block text-xs font-normal text-[#718980]">{placeholder}</span></label>;
}
