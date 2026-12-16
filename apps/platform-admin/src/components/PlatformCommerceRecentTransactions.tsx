"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { ShortId, MoneyCell, DateCell, StatusPill } from "@ihp/ui";
import { useMemo } from "react";
import { buildRecentTransactionRows, getRecentTransactionStatusLabelKey, getRecentTransactionsState, isRecentTransactionsEmpty, type RecentPaymentInput } from "./platform-commerce-recent";

export interface PlatformCommerceRecentTransactionsProps {
  payments: readonly RecentPaymentInput[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export default function PlatformCommerceRecentTransactions({ payments, isLoading, isError, onRetry }: PlatformCommerceRecentTransactionsProps) {
  const { t } = useTranslation("platform");
  const tenantsQuery = usePlatformEnterpriseTenants();
  const tenantNames = useMemo(() => new Map(
    (tenantsQuery.data?.items ?? []).map((tenant) => [tenant.id, tenant.name]),
  ), [tenantsQuery.data]);
  const rows = buildRecentTransactionRows(payments);
  const state = getRecentTransactionsState(isLoading, isError);

  if (state === "loading") {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm" aria-live="polite">
        <p className="text-sm font-semibold text-[#52736a]">{t("commerceOverview.loadingTransactions")}</p>
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-6 shadow-sm" role="alert">
        <p className="text-sm font-semibold text-[#b42318]">{t("commerceOverview.recentError")}</p>
        <button type="button" onClick={onRetry} className="mt-4 rounded-full border border-[#dba8a2] px-4 py-2 text-sm font-semibold text-[#9c2f24]">{t("commerceOverview.retry")}</button>
      </section>
    );
  }

  const empty = isRecentTransactionsEmpty(state, rows.length);

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="recent-transactions-title">
      <div className="flex flex-col gap-2 border-b border-[#edf3f0] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="recent-transactions-title" className="text-lg font-bold text-[#06201c]">{t("commerceOverview.recentTitle")}</h2>
          <p className="mt-1 text-sm text-[#52736a]">{t("commerceOverview.recentDescription")}</p>
        </div>
        <Link href="/commerce/transactions" className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-bold text-[#1f6a58]">{t("commerceOverview.openTransactions")}</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[900px] w-full text-left text-sm">
          <caption className="sr-only">{t("commerceOverview.recentTableCaption")}</caption>
          <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">
            <tr>
              <th className="min-w-[150px] whitespace-nowrap px-5 py-3" scope="col">{t("commerceOverview.columns.id")}</th>
              <th className="px-5 py-3" scope="col">{t("commerceOverview.columns.customer")}</th>
              <th className="px-5 py-3" scope="col">{t("commerceOverview.columns.enterprise")}</th>
              <th className="px-5 py-3" scope="col">{t("commerceOverview.columns.module")}</th>
              <th className="px-5 py-3" scope="col">{t("commerceOverview.columns.amountCurrency")}</th>
              <th className="px-5 py-3" scope="col">{t("commerceOverview.columns.status")}</th>
              <th className="min-w-[150px] whitespace-nowrap px-5 py-3" scope="col">{t("commerceOverview.columns.date")}</th>
              <th className="px-5 py-3" scope="col">{t("commerceOverview.columns.action")}</th>
            </tr>
          </thead>
          <tbody>
            {empty ? (
              <tr>
                <td colSpan={8} className="px-5 py-12 text-center">
                  <p className="font-semibold text-[#06201c]">{t("commerceOverview.recentEmpty")}</p>
                  <Link href="/commerce/transactions" className="mt-2 inline-block text-sm font-semibold text-[#1f6a58]">{t("commerceOverview.openTransactions")}</Link>
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-b border-[#edf3f0] last:border-0">
                  <td className="whitespace-nowrap px-5 py-3"><ShortId value={row.id} /></td>
                  <td className="min-w-40 px-5 py-3"><span className="block font-medium">{row.customer}</span>{row.customerEmail !== "—" ? <span className="mt-0.5 block text-xs text-[#52736a]">{row.customerEmail}</span> : null}</td>
                  <td className="whitespace-nowrap px-5 py-3">{row.enterprise === "Not supplied" ? row.enterprise : <span className="block"><span>{tenantNames.get(row.enterprise) ?? "Enterprise"}</span><span className="mt-0.5 block"><ShortId value={row.enterprise} /></span></span>}</td>
                  <td className="px-5 py-3"><span className="inline-flex rounded-full bg-[#f1f5f3] px-2.5 py-1 text-xs font-semibold text-[#31594d]">{row.module}</span></td>
                  <td className="px-5 py-3"><MoneyCell value={row.amount} currency={row.currency} /></td>
                  <td className="px-5 py-3"><StatusPill status={row.status} label={getRecentTransactionStatusLabelKey(row.status) ? t(`commerceOverview.status.${getRecentTransactionStatusLabelKey(row.status)}`) : row.statusLabel} /></td>
                  <td className="whitespace-nowrap px-5 py-3" title={row.createdAt ?? undefined}><DateCell value={row.createdAt} /></td>
                  <td className="px-5 py-3">
                    <Link href={row.href} className="text-xs font-bold text-[#1f6a58]">{t("commerceOverview.view")}</Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
