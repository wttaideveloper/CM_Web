"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getCurrentRates, getRateHistory, refreshRates, type CurrencyResponse, type RateHistoryEntry } from "@ihp/commerce";
import { DateCell, ShortId, StatusPill } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import SearchableSelectField from "./SearchableSelectField";
import { hasStaleExchangeRates, resolveRateHistoryPagination } from "./platform-currencies-live";
import { currencySectionHeadingIds } from "./platform-currencies";

const HISTORY_PAGE_SIZE = 25;

/** Provides current rates, manual refresh, and paginated searchable rate history. */
export default function PlatformCurrencyRatesSection({
  currencies,
  maxAgeHours,
}: {
  currencies: readonly CurrencyResponse[];
  maxAgeHours: number;
}) {
  const { t } = useTranslation("platform");
  const [historyPage, setHistoryPage] = useState(1);
  const [quote, setQuote] = useState("all");
  const [selected, setSelected] = useState<RateHistoryEntry | null>(null);
  const queryClient = useQueryClient();
  const rates = useQuery({
    queryKey: ["platform-commerce", "currencies", "rates"],
    queryFn: () => getCurrentRates(undefined, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const history = useQuery({
    queryKey: ["platform-commerce", "currencies", "rate-history", historyPage, quote],
    queryFn: () => getRateHistory({ page: historyPage, page_size: HISTORY_PAGE_SIZE, quote: quote === "all" ? undefined : quote }, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const refreshMutation = useMutation({
    mutationFn: () => refreshRates(platformCommerceRequest),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies", "rates"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies", "rate-history"] }),
      ]);
    },
  });
  const pagination = resolveRateHistoryPagination(history.data, historyPage, HISTORY_PAGE_SIZE);
  const quoteCodes = Array.from(new Set([
    ...currencies.map((currency) => currency.code),
    ...(history.data?.items ?? []).map((entry) => entry.quote_currency),
  ]));
  const quoteOptions = [{ value: "all", label: "All quoted currencies" }, ...quoteCodes.map((code) => ({
    value: code,
    label: `${code} — ${currencies.find((currency) => currency.code === code)?.name ?? code}`,
  }))];

  return (
    <div className="space-y-5">
      <CurrentRates rates={rates.data?.items ?? []} maxAgeHours={maxAgeHours} isPending={rates.isPending} isError={rates.isError} onRetry={() => void rates.refetch()} onRefresh={() => refreshMutation.mutate()} isRefreshing={refreshMutation.isPending} refreshError={refreshMutation.error} />
      {refreshMutation.isSuccess ? <p role="status" className="text-sm font-medium text-[#167550]">{t("currencyForms.ratesRefreshed")}</p> : null}
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6" aria-labelledby={currencySectionHeadingIds.history}>
        <header className="flex flex-col gap-3 border-b border-[#edf3f0] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id={currencySectionHeadingIds.history} className="text-lg font-bold text-[#06201c]">Exchange Rate History</h2><p className="mt-1 text-sm text-[#52736a]">Review previous rate updates and open a record for its full details.</p></div>
          <label className="text-sm font-semibold text-[#31594d]">Quoted currency<SearchableSelectField value={quote} options={quoteOptions} placeholder="Search currencies" onChange={(value) => { setQuote(value || "all"); setHistoryPage(1); setSelected(null); }} /></label>
        </header>
        {history.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">Loading rate history...</p> : null}
        {history.isError ? <QueryError message={t("currencyForms.rateHistoryLoadFailed")} onRetry={() => void history.refetch()} /> : null}
        {history.data ? <>
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#edf3f0]">
            <table className="min-w-[900px] w-full text-left text-sm">
              <caption className="sr-only">Exchange rate history</caption>
              <thead className="bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]"><tr>{["ID", "Currency pair", "Rate", "Type", "Provider", "Updated", "Details"].map((label) => <th key={label} scope="col" className="px-3 py-3">{label}</th>)}</tr></thead>
              <tbody>{history.data.items.length ? history.data.items.map((entry) => <tr key={entry.id} className="border-t border-[#edf3f0]">
                <td className="whitespace-nowrap px-3 py-3"><ShortId value={entry.id} /></td>
                <td className="whitespace-nowrap px-3 py-3">{entry.base_currency}/{entry.quote_currency}</td>
                <td className="whitespace-nowrap px-3 py-3" title={entry.rate}>{entry.rate}</td>
                <td className="px-3 py-3"><SourcePill source={entry.source} /></td>
                <td className="px-3 py-3">{getRateProviderLabel(entry.provider, t)}</td>
                <td className="whitespace-nowrap px-3 py-3"><DateCell value={entry.created_at} /></td>
                <td className="px-3 py-3"><button type="button" onClick={() => setSelected(entry)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]">View</button></td>
              </tr>) : <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-[#52736a]">No rate history was returned for this pair.</td></tr>}</tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#52736a]"><span>Page {pagination.page} of {pagination.totalPages} · {pagination.total} records</span><div className="flex gap-2"><button type="button" disabled={pagination.page <= 1 || history.isFetching} onClick={() => setHistoryPage(pagination.page - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-50">Previous</button><button type="button" disabled={pagination.page >= pagination.totalPages || history.isFetching} onClick={() => setHistoryPage(pagination.page + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-50">Next</button></div></div>
          <HistoryDetails entry={selected} />
        </> : null}
      </section>
    </div>
  );
}

function CurrentRates({ rates, maxAgeHours, isPending, isError, onRetry, onRefresh, isRefreshing, refreshError }: { rates: readonly { base_currency: string; quote_currency: string; rate: string; source: string; updated_at?: string | null; pinned?: boolean }[]; maxAgeHours: number; isPending: boolean; isError: boolean; onRetry: () => void; onRefresh: () => void; isRefreshing: boolean; refreshError: unknown }) {
  const { t } = useTranslation("platform");
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6" aria-labelledby={currencySectionHeadingIds.exchangeRates}>
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf3f0] pb-4"><div><h2 id={currencySectionHeadingIds.exchangeRates} className="text-lg font-bold text-[#06201c]">{t("currencyForms.currentExchangeRates")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("currencyForms.currentExchangeRatesHelper")}</p></div><button type="button" disabled={isRefreshing} onClick={onRefresh} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{isRefreshing ? t("currencyForms.refreshing") : t("currencyForms.refreshRates")}</button></header>
    <p className="mt-3 text-sm text-[#52736a]">{t("currencyForms.automaticRateCoverage")}</p>
    {isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">{t("currencyForms.currentRatesLoading")}</p> : null}
    {isError ? <QueryError message={t("currencyForms.currentRatesLoadFailed")} onRetry={onRetry} /> : null}
    {refreshError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("currencyForms.refreshRatesFailed")}</p> : null}
    {!isPending && !isError && hasStaleExchangeRates(rates, maxAgeHours) ? (
      <p role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        {t("currencyForms.staleRatesWarning")}
      </p>
    ) : null}
    {!isPending && !isError ? <div className="mt-4 overflow-x-auto rounded-xl border border-[#edf3f0]"><table className="min-w-[800px] w-full text-left text-sm"><caption className="sr-only">Current exchange rates</caption><thead className="bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]"><tr>{["Currency pair", "Rate", "Inverse reference", "Source", "Updated", "Pinned"].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead><tbody>{rates.length ? rates.map((rate) => <tr key={`${rate.base_currency}-${rate.quote_currency}`} className="border-t border-[#edf3f0]"><td className="whitespace-nowrap px-4 py-3">{rate.base_currency}/{rate.quote_currency}</td><td className="whitespace-nowrap px-4 py-3" title={rate.rate}>{rate.rate}</td><td className="whitespace-nowrap px-4 py-3">{formatInverseRateHint(rate.rate, rate.base_currency, rate.quote_currency)}</td><td className="px-4 py-3"><SourcePill source={rate.source} /></td><td className="whitespace-nowrap px-4 py-3">{rate.updated_at ? <DateCell value={rate.updated_at} /> : "Not supplied"}</td><td className="px-4 py-3">{rate.pinned === true ? "Pinned" : rate.pinned === false ? "Not pinned" : "Not supplied"}</td></tr>) : <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#52736a]">No current exchange rates were returned.</td></tr>}</tbody></table></div> : null}
  </section>;
}

export function formatInverseRateHint(rate: string, base: string, quote: string): string {
  const value = Number(rate);
  if (!Number.isFinite(value) || value <= 0) return "Not available";
  const inverse = (1 / value).toPrecision(7).replace(/(?:\.0+|(?:(\.\d*?)0+))$/, "$1");
  return `1 ${quote} ≈ ${inverse} ${base}`;
}

function SourcePill({ source }: { source: string }) {
  const { t } = useTranslation("platform");
  if (source === "manual") return <StatusPill status="manual" label={t("currencyForms.manual")} />;
  if (source === "auto") return <StatusPill status="automatic" label={t("currencyForms.automatic")} />;
  return <StatusPill status="other" label={t("currencyForms.notAvailable")} />;
}

function HistoryDetails({ entry }: { entry: RateHistoryEntry | null }) {
  const { t } = useTranslation("platform");
  return <aside className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4" aria-labelledby="rate-history-details-title"><h3 id="rate-history-details-title" className="font-bold text-[#06201c]">{t("currencyForms.rateHistoryDetails")}</h3>{entry ? <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.id")}</dt><dd className="mt-1"><ShortId value={entry.id} /></dd></div><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.currencyPair")}</dt><dd className="mt-1">{entry.base_currency}/{entry.quote_currency}</dd></div><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.rate")}</dt><dd className="mt-1" title={entry.rate}>{entry.rate}</dd></div><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.effectiveTime")}</dt><dd className="mt-1"><DateCell value={entry.created_at} /></dd></div><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.provider")}</dt><dd className="mt-1">{getRateProviderLabel(entry.provider, t)}</dd></div><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.updatedBy")}</dt><dd className="mt-1">{entry.created_by ? t("currencyForms.administrator") : t("currencyForms.notAvailable")}</dd></div><div><dt className="text-xs font-semibold text-[#52736a]">{t("currencyForms.note")}</dt><dd className="mt-1">{entry.note ?? t("currencyForms.notAvailable")}</dd></div></dl> : <p className="mt-2 text-sm text-[#52736a]">{t("currencyForms.selectRateForDetails")}</p>}</aside>;
}

function QueryError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation("platform");
  return <div role="alert" className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4"><p className="text-sm font-semibold text-[#b42318]">{message}</p><button type="button" onClick={onRetry} className="mt-2 text-sm font-semibold text-[#b42318] underline">{t("currencyForms.retry")}</button></div>;
}

function getRateProviderLabel(provider: string | null | undefined, t: (key: string) => string): string {
  if (provider === "frankfurter") return t("currencyForms.rateProviders.frankfurter");
  if (provider === "admin") return t("currencyForms.manualEntry");
  if (provider === "derived") return t("currencyForms.derivedRate");
  if (provider === "manual") return t("currencyForms.manualEntry");
  return t("currencyForms.notAvailable");
}
