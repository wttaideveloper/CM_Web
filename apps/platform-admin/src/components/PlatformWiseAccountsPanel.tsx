"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { listWiseAccounts, type WiseAccount, type WiseAccountStatus } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";
import PlatformWiseSweepQuoteModal from "./PlatformWiseSweepQuoteModal";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { usePlatformWiseSelectOptions } from "./platform-wise-select-options";

const pageSize = 20;
const cardClass = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

/** Lists Wise balances by exact currency and status filters, without aggregating currencies. */
export default function PlatformWiseAccountsPanel({
  configured,
  sweepsSupported,
}: {
  configured: boolean;
  sweepsSupported: boolean;
}) {
  const { t } = useTranslation("platform");
  const { currenciesQuery, currencyOptions } = usePlatformWiseSelectOptions();
  const [currencyDraft, setCurrencyDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<WiseAccountStatus | "">("");
  const [currency, setCurrency] = useState("");
  const [status, setStatus] = useState<WiseAccountStatus | "">("");
  const [page, setPage] = useState(0);
  const [selectedAccount, setSelectedAccount] = useState<WiseAccount | null>(null);
  const params = useMemo(() => ({
    ...(currency ? { currency: currency.toUpperCase() } : {}),
    ...(status ? { status } : {}),
    offset: page * pageSize,
    limit: pageSize,
  }), [currency, page, status]);
  const accountsQuery = useQuery({
    queryKey: ["platform-commerce", "wise", "accounts", params],
    queryFn: () => listWiseAccounts(params, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
    enabled: configured,
  });
  const totalPages = Math.max(1, Math.ceil((accountsQuery.data?.total ?? 0) / pageSize));
  const accountCurrencyOptions: SearchableSelectOption[] = [
    { value: "", label: t("commerceWise.balances.allCurrencies") },
    ...currencyOptions,
  ];
  const accountStatusOptions: SearchableSelectOption[] = [
    { value: "", label: t("commerceWise.balances.allStatuses") },
    { value: "active", label: t("commerceWise.balances.active") },
    { value: "not_actionable", label: t("commerceWise.balances.notActionable") },
  ];

  const applyFilters = () => {
    setCurrency(currencyDraft.trim().toUpperCase());
    setStatus(statusDraft);
    setPage(0);
  };

  return (
    <section className={cardClass} aria-labelledby="wise-balances-title">
      <div>
        <h2 id="wise-balances-title" className="text-base font-bold text-[#06201c]">{t("commerceWise.balances.title")}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{t("commerceWise.balances.description")}</p>
        {!sweepsSupported ? <p className="mt-2 text-sm text-[#765b1d]">{t("commerceWise.quote.unavailable")}</p> : null}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-sm font-semibold text-[#31594d]">
          {t("commerceWise.balances.currency")}
          <SearchableSelectField value={currencyDraft} options={accountCurrencyOptions} disabled={currenciesQuery.isPending || currenciesQuery.isError} placeholder={t("commerceWise.balances.currencyFilter")} onChange={setCurrencyDraft} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("commerceWise.balances.status")}
          <SearchableSelectField value={statusDraft} options={accountStatusOptions} placeholder={t("commerceWise.balances.status")} onChange={(value) => setStatusDraft(value as WiseAccountStatus | "")} />
        </label>
        <button type="button" onClick={applyFilters} className="self-end rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white">{t("commerceWise.balances.apply")}</button>
      </div>
      {currenciesQuery.isError ? <div className="mt-3"><PlatformWiseErrorNotice error={currenciesQuery.error} /><button type="button" onClick={() => void currenciesQuery.refetch()} className="mt-2 text-sm font-semibold text-[#1f6a58] underline">{t("commerceWise.balances.retry")}</button></div> : null}

      {accountsQuery.isPending && !accountsQuery.data ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("commerceWise.balances.loading")}</p> : null}
      {accountsQuery.isError ? <div className="mt-4"><p className="mb-2 text-sm font-semibold text-[#7f2f28]">{t("commerceWise.balances.loadFailed")}</p><PlatformWiseErrorNotice error={accountsQuery.error} /><button type="button" onClick={() => void accountsQuery.refetch()} className="mt-2 rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.balances.retry")}</button></div> : null}
      {accountsQuery.data && accountsQuery.data.items.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("commerceWise.balances.empty")}</p> : null}
      {accountsQuery.data && accountsQuery.data.items.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[1100px] w-full border-collapse text-left text-sm">
            <caption className="sr-only">{t("commerceWise.balances.title")}</caption>
            <thead className="border-b border-[#e1ebe6] text-xs uppercase tracking-wide text-[#52736a]">
              <tr>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.account")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.currency")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.balanceType")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.available")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.reserved")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.total")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.investmentState")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.status")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.lastSynced")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.balances.eligibility")}</th>
                <th scope="col" className="px-3 py-2">{t("commerceWise.history.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf3f0]">
              {accountsQuery.data.items.map((account) => (
                <tr key={account.account_id} className="align-top text-[#31594d]">
                  <td className="px-3 py-3"><span className="block font-semibold text-[#06201c]">{account.name ?? t("commerceWise.details.notAvailable")}</span><span className="text-xs">{account.account_id}</span></td>
                  <td className="px-3 py-3 font-semibold">{account.currency}</td>
                  <td className="px-3 py-3">{account.balance_type}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{account.available_amount} {account.currency}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{account.reserved_amount} {account.currency}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{account.total_amount} {account.currency}</td>
                  <td className="px-3 py-3">{account.investment_state}</td>
                  <td className="px-3 py-3">{t(`commerceWise.balances.${account.status === "active" ? "active" : "notActionable"}`)}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{formatTimestamp(account.last_synced_at)}</td>
                  <td className="px-3 py-3">{account.ineligible_reason ? <span className="rounded-full bg-[#fff8e8] px-2 py-1 text-xs text-[#765b1d]">{t("commerceWise.balances.ineligible", { reason: account.ineligible_reason })}</span> : t("commerceWise.balances.actionable")}</td>
                  <td className="px-3 py-3"><button type="button" disabled={!configured || !sweepsSupported || !account.actionable} onClick={() => setSelectedAccount(account)} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">{t("commerceWise.balances.sweep")}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {accountsQuery.data && accountsQuery.data.total > pageSize ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#52736a]">
          <span>{t("commerceWise.balances.page", { page: page + 1, pages: totalPages, total: accountsQuery.data.total })}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-45">{t("commerceWise.balances.previous")}</button>
            <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-45">{t("commerceWise.balances.next")}</button>
          </div>
        </div>
      ) : null}
      {selectedAccount ? (
        <PlatformWiseSweepQuoteModal
          account={selectedAccount}
          configured={configured}
          sweepsSupported={sweepsSupported}
          onClose={() => setSelectedAccount(null)}
        />
      ) : null}
    </section>
  );
}

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value));
}
