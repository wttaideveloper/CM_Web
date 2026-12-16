"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { getTaxProviderConfig, type CommerceOverview, type OverviewBaseTotals } from "@ihp/commerce";
import { MoneyCell } from "@ihp/ui";
import { platformCommerceRequest } from "../lib/platform-commerce-client";
import { buildCommerceDrilldownHref, formatPaymentSuccessRate, getOverviewCurrencyTotals, getPaymentPerformanceCount, type OverviewFilterValues, type TaxProviderIssueCounts } from "./platform-commerce-overview";

/** Renders payment, currency, settlement, and tax summaries from the overview response. */
export default function PlatformCommerceOverviewMetrics({
  overview,
  filters,
  taxIssues,
  taxIssuesPending,
}: {
  overview: CommerceOverview;
  filters: OverviewFilterValues;
  taxIssues: TaxProviderIssueCounts | null;
  taxIssuesPending: boolean;
}) {
  const { t, i18n } = useTranslation("platform");
  const currencyTotals = getOverviewCurrencyTotals(overview);
  const taxProviderConfigQuery = useQuery({
    queryKey: ["platform-commerce", "tax", "provider-config"],
    queryFn: () => getTaxProviderConfig(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const taxMethod = taxProviderConfigQuery.data
    ? t(`commerceOverview.taxMethods.${taxProviderConfigQuery.data.provider}`)
    : taxProviderConfigQuery.isPending
      ? t("commerceOverview.taxProviderLoading")
      : t("commerceOverview.taxProviderUnavailable");
  const successRate = formatPaymentSuccessRate(overview.payments.success_rate_percent, i18n.language);

  return (
    <>
      <section aria-labelledby="payment-performance-title">
        <h2 id="payment-performance-title" className="mb-3 text-lg font-bold text-[#06201c]">{t("commerceOverview.paymentPerformanceTitle")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <PaymentMetric href={buildCommerceDrilldownHref("/commerce/transactions?status=succeeded", filters)} label={t("commerceOverview.successfulPayments")} value={getPaymentPerformanceCount(overview, "paid")} viewLabel={t("commerceOverview.viewTransactions")} unavailableLabel={t("commerceOverview.notReported")} />
          <PaymentMetric href={buildCommerceDrilldownHref("/commerce/transactions?status=failed", filters)} label={t("commerceOverview.failedPayments")} value={getPaymentPerformanceCount(overview, "failed")} viewLabel={t("commerceOverview.viewTransactions")} unavailableLabel={t("commerceOverview.notReported")} />
          <PaymentMetric href={buildCommerceDrilldownHref("/commerce/transactions?status=processing", filters)} label={t("commerceOverview.pendingPayments")} value={getPaymentPerformanceCount(overview, "waiting")} viewLabel={t("commerceOverview.viewTransactions")} unavailableLabel={t("commerceOverview.notReported")} />
          <article className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm">
            <p className="text-sm font-semibold text-[#52736a]">{t("commerceOverview.paymentSuccessRate")}</p>
            {successRate === null ? <>
              <p aria-hidden="true" className="mt-2 text-2xl font-bold text-[#06201c]">—</p>
              <p role="status" className="mt-1 text-xs font-medium text-[#52736a]">{t("commerceOverview.paymentSuccessRateUnavailable")}</p>
            </> : <p className="mt-2 text-2xl font-bold text-[#06201c]">{successRate}</p>}
          </article>
        </div>
      </section>

      <CurrencySummary
        title={t("commerceOverview.financialSummaryTitle")}
        description={t("commerceOverview.currencyTotalsDescription")}
        groups={currencyTotals.groups}
        fields={[
          ["collected", t("commerceOverview.collected")],
          ["refunded", t("commerceOverview.refunded")],
          ["net", t("commerceOverview.netCollected")],
        ] as const}
        emptyMessage={t("commerceOverview.noCurrencyTotals")}
      />

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="settlement-overview-title">
        <h2 id="settlement-overview-title" className="text-lg font-bold text-[#06201c]">{t("commerceOverview.settlementOverviewTitle")}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{t("commerceOverview.settlementSummaryDescription")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <article className="rounded-xl border border-[#edf3f0] p-4">
            <h3 className="font-semibold text-[#31594d]">{t("commerceOverview.awaitingSettlement")}</h3>
            {currencyTotals.status === "available" ? <dl className="mt-3 space-y-2">
              {currencyTotals.groups.map((group) => (
                <div key={group.base_currency} className="flex items-center justify-between gap-3 text-sm">
                  <dt className="text-[#52736a]">{group.base_currency}</dt>
                  <dd className="font-semibold text-[#06201c]"><MoneyCell value={group.awaiting_settlement} currency={group.base_currency} /></dd>
                </div>
              ))}
            </dl> : <p className="mt-2 text-sm text-[#52736a]">{t("commerceOverview.notReported")}</p>}
          </article>
          <SettlementCurrencyList
            label={t("commerceOverview.pendingSettlementNet")}
            groups={overview.settlements.by_currency}
            amountKey="pending_net"
            notReported={t("commerceOverview.notReported")}
          />
          <SettlementCountAmount
            label={t("commerceOverview.settlementsOnHoldAmount")}
            notReported={t("commerceOverview.notReported")}
            countLabel={t("commerceOverview.settlementCount", { count: overview.settlements.on_hold })}
          />
          <SettlementCurrencyList
            label={t("commerceOverview.paidToEnterprises")}
            groups={overview.settlements.by_currency}
            amountKey="paid_net"
            notReported={t("commerceOverview.notReported")}
          />
          <SettlementCountAmount
            label={t("commerceOverview.failedSettlementsAmount")}
            notReported={t("commerceOverview.notReported")}
            countLabel={t("commerceOverview.settlementCount", { count: overview.settlements.failed })}
          />
        </div>
        <Link href="/commerce/settlements" className="mt-4 inline-flex text-sm font-semibold text-[#1f6a58]">{t("commerceOverview.openSettlements")}</Link>
      </section>

      <CurrencySummary
        title={t("commerceOverview.taxOverviewTitle")}
        description={t("commerceOverview.taxCurrencyDescription")}
        groups={currencyTotals.groups}
        fields={[
          ["tax_collected", t("commerceOverview.taxCollected")],
          ["tax_refunded", t("commerceOverview.taxRefunded")],
          ["tax_net", t("commerceOverview.netTax")],
        ] as const}
        emptyMessage={t("commerceOverview.noCurrencyTotals")}
        footer={
          <div className="mt-4 flex flex-col gap-3 border-t border-[#edf3f0] pt-4 text-sm text-[#52736a] sm:flex-row sm:items-start sm:justify-between">
            <dl className="space-y-2">
              <div>
                <dt className="inline font-semibold">{t("commerceOverview.taxMethod")}: </dt>
                <dd className="inline">{taxMethod}</dd>
              </div>
              <div>
                <dt className="font-semibold">{t("commerceOverview.taxFailureLogs")}</dt>
                {taxIssues ? (
                  <dd>
                    {t("commerceOverview.transactionFailuresCount", { count: taxIssues.transactionFailures })}
                    {" · "}
                    {t("commerceOverview.reversalFailuresCount", { count: taxIssues.reversalFailures })}
                    {" · "}
                    {t("commerceOverview.blockedCalculationsCount", { count: taxIssues.blockedCalculations })}
                  </dd>
                ) : (
                  <dd>{taxIssuesPending ? t("commerceOverview.taxProviderLoading") : t("commerceOverview.taxFailureLogsUnavailable")}</dd>
                )}
              </div>
            </dl>
            <Link href="/commerce/tax" className="shrink-0 font-semibold text-[#1f6a58]">{t("commerceOverview.openTaxManagement")}</Link>
          </div>
        }
      />
    </>
  );
}

function PaymentMetric({ href, label, value, viewLabel, unavailableLabel }: { href: string; label: string; value: string | null; viewLabel: string; unavailableLabel: string }) {
  return (
    <Link href={href} className="h-full rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm transition hover:border-[#b9d8ce] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">
      <p className="text-sm font-semibold text-[#52736a]">{label}</p>
      <p aria-hidden={value === null} className="mt-2 text-2xl font-bold text-[#06201c]">{value ?? "—"}</p>
      {value === null ? <p role="status" className="mt-1 text-xs font-medium text-[#52736a]">{unavailableLabel}</p> : null}
      <span className="mt-2 block text-xs font-semibold text-[#1f6a58]">{viewLabel}</span>
    </Link>
  );
}

function SettlementCountAmount({ label, notReported, countLabel }: { label: string; notReported: string; countLabel: string }) {
  return (
    <article className="rounded-xl border border-[#edf3f0] p-4">
      <h3 className="font-semibold text-[#31594d]">{label}</h3>
      <p className="mt-3 text-lg font-bold text-[#06201c]">{countLabel}</p>
      <p className="mt-1 text-sm text-[#52736a]">{notReported}</p>
    </article>
  );
}

function SettlementCurrencyList({
  label,
  groups,
  amountKey,
  notReported,
}: {
  label: string;
  groups: CommerceOverview["settlements"]["by_currency"];
  amountKey: "pending_net" | "paid_net";
  notReported: string;
}) {
  return (
    <article className="rounded-xl border border-[#edf3f0] p-4">
      <h3 className="font-semibold text-[#31594d]">{label}</h3>
      {groups.length ? (
        <dl className="mt-3 space-y-2">
          {groups.map((group) => (
            <div key={group.currency} className="flex items-center justify-between gap-3 text-sm">
              <dt className="text-[#52736a]">{group.currency}</dt>
              <dd className="font-semibold text-[#06201c]"><MoneyCell value={group[amountKey]} currency={group.currency} /></dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-3 text-sm text-[#52736a]">{notReported}</p>}
    </article>
  );
}

function CurrencySummary({
  title,
  description,
  groups,
  fields,
  emptyMessage,
  footer,
}: {
  title: string;
  description: string;
  groups: CommerceOverview["totals_by_base_currency"];
  fields: readonly (readonly [keyof Pick<OverviewBaseTotals, "collected" | "refunded" | "net" | "tax_collected" | "tax_refunded" | "tax_net">, string])[];
  emptyMessage: string;
  footer?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-label={title}>
      <h2 className="text-lg font-bold text-[#06201c]">{title}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{description}</p>
      {groups.length ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => (
            <article key={group.base_currency} className="rounded-xl border border-[#edf3f0] p-4">
              <h3 className="font-bold text-[#31594d]">{group.base_currency}</h3>
              <dl className="mt-3 space-y-2">
                {fields.map(([field, label]) => (
                  <div key={field} className="flex items-center justify-between gap-3 text-sm">
                    <dt className="text-[#52736a]">{label}</dt>
                    <dd className="font-semibold text-[#06201c]"><MoneyCell value={group[field]} currency={group.base_currency} /></dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      ) : <p className="mt-3 text-sm text-[#52736a]">{emptyMessage}</p>}
      {footer}
    </section>
  );
}
