"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { exportWiseSweepsCsv, listWiseSweeps, retryWiseSweep, type SweepListParams, type WiseSweepStatus } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";
import PlatformWiseReconcileModal from "./PlatformWiseReconcileModal";
import PlatformWiseSweepDetails from "./PlatformWiseSweepDetails";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { usePlatformWiseSelectOptions } from "./platform-wise-select-options";

const pageSize = 20;
const sweepStatuses: readonly WiseSweepStatus[] = ["submitting", "pending", "completed", "cancelled", "reversed", "failed", "unknown"];

/** Provides filtered sweep history, CSV export, details, retry, and reconciliation actions. */
export default function PlatformWiseSweepsPanel({
  configured,
  sweepsSupported,
}: {
  configured: boolean;
  sweepsSupported: boolean;
}) {
  const { t } = useTranslation("platform");
  const { currenciesQuery, currencyOptions } = usePlatformWiseSelectOptions();
  const queryClient = useQueryClient();
  const [statusDraft, setStatusDraft] = useState<WiseSweepStatus | "">("");
  const [currencyDraft, setCurrencyDraft] = useState("");
  const [fromDraft, setFromDraft] = useState("");
  const [toDraft, setToDraft] = useState("");
  const [filters, setFilters] = useState({ status: "" as WiseSweepStatus | "", source_currency: "", from: "", to: "" });
  const [page, setPage] = useState(0);
  const [selectedSweepId, setSelectedSweepId] = useState<string | null>(null);
  const [reconcileSweepId, setReconcileSweepId] = useState<string | null>(null);
  const params = useMemo((): SweepListParams => ({
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.source_currency ? { source_currency: filters.source_currency } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
    offset: page * pageSize,
    limit: pageSize,
  }), [filters, page]);
  const exportParams = useMemo(() => ({
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.source_currency ? { source_currency: filters.source_currency } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  }), [filters]);
  const listQuery = useQuery({
    queryKey: ["platform-commerce", "wise", "sweeps", params],
    queryFn: () => listWiseSweeps(params, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 15_000,
    enabled: configured,
  });
  const retryMutation = useMutation({
    mutationFn: (sweepId: string) => retryWiseSweep(sweepId, platformCommerceRequest),
    onSuccess: async (sweep) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "sweeps"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "sweep", sweep.sweep_id] }),
      ]);
    },
  });
  const exportMutation = useMutation({
    mutationFn: () => exportWiseSweepsCsv(exportParams, platformCommerceRequest),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "wise-sweeps.csv";
      anchor.click();
      URL.revokeObjectURL(url);
    },
  });
  const totalPages = Math.max(1, Math.ceil((listQuery.data?.total ?? 0) / pageSize));
  const invalidDateRange = Boolean(fromDraft && toDraft && fromDraft > toDraft);
  const canApply = !invalidDateRange && (!currencyDraft.trim() || /^[A-Z]{3}$/i.test(currencyDraft.trim()));
  const statusOptions: SearchableSelectOption[] = [
    { value: "", label: t("commerceWise.history.allStatuses") },
    ...sweepStatuses.map((status) => ({ value: status, label: t(`commerceWise.history.statuses.${status}`) })),
  ];
  const sourceCurrencyOptions: SearchableSelectOption[] = [
    { value: "", label: t("commerceWise.history.allCurrencies") },
    ...currencyOptions,
  ];

  const applyFilters = () => {
    if (!canApply) return;
    setFilters({
      status: statusDraft,
      source_currency: currencyDraft.trim().toUpperCase(),
      from: fromDraft,
      to: toDraft,
    });
    setPage(0);
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="wise-sweeps-title">
      <div>
        <h2 id="wise-sweeps-title" className="text-base font-bold text-[#06201c]">{t("commerceWise.history.title")}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{t("commerceWise.history.description")}</p>
        {!sweepsSupported ? <p className="mt-2 text-sm text-[#765b1d]">{t("commerceWise.quote.unavailable")}</p> : null}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold text-[#31594d]">
          {t("commerceWise.history.status")}
          <SearchableSelectField value={statusDraft} options={statusOptions} placeholder={t("commerceWise.history.status")} onChange={(value) => setStatusDraft(value as WiseSweepStatus | "")} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceWise.history.sourceCurrency")}<SearchableSelectField value={currencyDraft} options={sourceCurrencyOptions} disabled={currenciesQuery.isPending || currenciesQuery.isError} placeholder={t("commerceWise.history.sourceCurrency")} onChange={setCurrencyDraft} /></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceWise.history.from")}<input type="date" max={toDraft || undefined} value={fromDraft} onChange={(event) => setFromDraft(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" /></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceWise.history.to")}<input type="date" min={fromDraft || undefined} value={toDraft} onChange={(event) => setToDraft(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" /></label>
      </div>
      {currenciesQuery.isError ? <div className="mt-3"><PlatformWiseErrorNotice error={currenciesQuery.error} /><button type="button" onClick={() => void currenciesQuery.refetch()} className="mt-2 text-sm font-semibold text-[#1f6a58] underline">{t("commerceWise.balances.retry")}</button></div> : null}
      {!canApply && (currencyDraft || invalidDateRange) ? <p role="alert" className="mt-2 text-sm text-[#9c2f24]">{t("commerceWise.history.invalidFilters")}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!canApply} onClick={applyFilters} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:opacity-45">{t("commerceWise.history.apply")}</button>
        <button type="button" disabled={!configured || exportMutation.isPending} onClick={() => exportMutation.mutate()} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45">{exportMutation.isPending ? t("commerceWise.history.exporting") : t("commerceWise.history.export")}</button>
      </div>
      {exportMutation.isError ? <div className="mt-3"><PlatformWiseErrorNotice error={exportMutation.error} /></div> : null}
      {listQuery.isPending && !listQuery.data ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("commerceWise.history.loading")}</p> : null}
      {listQuery.isError ? <div className="mt-4"><p className="mb-2 text-sm font-semibold text-[#7f2f28]">{t("commerceWise.history.loadFailed")}</p><PlatformWiseErrorNotice error={listQuery.error} /><button type="button" onClick={() => void listQuery.refetch()} className="mt-2 rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.balances.retry")}</button></div> : null}
      {listQuery.data && listQuery.data.items.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("commerceWise.history.empty")}</p> : null}
      {listQuery.data && listQuery.data.items.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[900px] w-full border-collapse text-left text-sm">
            <caption className="sr-only">{t("commerceWise.history.title")}</caption>
            <thead className="border-b border-[#e1ebe6] text-xs uppercase tracking-wide text-[#52736a]">
              <tr><th scope="col" className="px-3 py-2">{t("commerceWise.history.id")}</th><th scope="col" className="px-3 py-2">{t("commerceWise.history.created")}</th><th scope="col" className="px-3 py-2">{t("commerceWise.history.source")}</th><th scope="col" className="px-3 py-2">{t("commerceWise.history.target")}</th><th scope="col" className="px-3 py-2">{t("commerceWise.history.statusLabel")}</th><th scope="col" className="px-3 py-2">{t("commerceWise.history.actions")}</th></tr>
            </thead>
            <tbody className="divide-y divide-[#edf3f0]">
              {listQuery.data.items.map((sweep) => (
                <tr key={sweep.sweep_id} className="align-top text-[#31594d]">
                  <td className="px-3 py-3"><button type="button" onClick={() => setSelectedSweepId(sweep.sweep_id)} className="break-all text-left font-semibold text-[#1f6a58] underline">{sweep.sweep_id}</button></td>
                  <td className="px-3 py-3 whitespace-nowrap">{formatTimestamp(sweep.created_at)}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{sweep.source_amount} {sweep.source_currency}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{sweep.target_amount} {sweep.target_currency}</td>
                  <td className="px-3 py-3">{t(`commerceWise.history.statuses.${sweep.status}`)}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-2">
                      <button type="button" onClick={() => setSelectedSweepId(sweep.sweep_id)} className="text-xs font-semibold text-[#1f6a58] underline">{t("commerceWise.history.details")}</button>
                      {sweep.can_retry ? <><span className="text-xs text-[#52736a]">{sweep.retry_window_expires_at ? t("commerceWise.history.retryWindow", { date: formatTimestamp(sweep.retry_window_expires_at) }) : t("commerceWise.details.notAvailable")}</span><button type="button" disabled={!configured || !sweepsSupported || retryMutation.isPending} onClick={() => retryMutation.mutate(sweep.sweep_id)} className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#1f6a58] disabled:opacity-45">{t("commerceWise.history.retry")}</button></> : null}
                      {sweep.status === "unknown" ? <button type="button" disabled={!configured || !sweepsSupported} onClick={() => setReconcileSweepId(sweep.sweep_id)} className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#1f6a58] disabled:opacity-45">{t("commerceWise.history.reconcile")}</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {retryMutation.isError ? <div className="mt-3"><PlatformWiseErrorNotice error={retryMutation.error} /></div> : null}
      {listQuery.data && listQuery.data.total > pageSize ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#52736a]">
          <span>{t("commerceWise.history.page", { page: page + 1, pages: totalPages, total: listQuery.data.total })}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-45">{t("commerceWise.history.previous")}</button>
            <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-45">{t("commerceWise.history.next")}</button>
          </div>
        </div>
      ) : null}
      {selectedSweepId ? <PlatformWiseSweepDetails sweepId={selectedSweepId} onClose={() => setSelectedSweepId(null)} /> : null}
      {reconcileSweepId ? <PlatformWiseReconcileModal sweepId={reconcileSweepId} onClose={() => setReconcileSweepId(null)} /> : null}
    </section>
  );
}

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value));
}
