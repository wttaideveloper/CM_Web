"use client";

import { useQuery } from "@tanstack/react-query";
import { CommerceApiError, exportSettlementCsv, getSettlement, type CommerceJsonValue, type SettlementDetailResponse } from "@ihp/commerce";
import { ShortId } from "@ihp/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { enterpriseFinanceAmount, enterpriseFinanceDate } from "../lib/enterprise-refunds-invoices";
import { assertSettlementTenant, enterpriseSettlementQueryKeys, settlementStatusLabel } from "../lib/enterprise-settlements";
import { FinanceRecordError } from "./EnterpriseFinanceRecordStates";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;

export default function EnterpriseSettlementDetailsPanel({ accountId, tenantId, enterpriseId, settlementId, onClose }: { accountId: string; tenantId: string; enterpriseId: string; settlementId: string; onClose: () => void }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<"empty" | "failed" | null>(null);
  const query = useQuery({
    queryKey: enterpriseSettlementQueryKeys(accountId, tenantId, enterpriseId).detail(settlementId),
    queryFn: async () => assertSettlementTenant(await getSettlement(settlementId, REQUEST_OPTIONS), tenantId),
    staleTime: 15_000,
    retry: (count, error) => !(error instanceof CommerceApiError && [401, 403, 404, 422].includes(error.status)) && count < 1,
  });
  const downloadCsv = async () => {
    setExportError(null);
    setExporting(true);
    try {
      const csv = await exportSettlementCsv(settlementId, REQUEST_OPTIONS);
      if (csv.size === 0) {
        setExportError("empty");
        return;
      }
      const objectUrl = URL.createObjectURL(csv);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `settlement-${settlementId}.csv`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setExportError("failed");
    } finally {
      setExporting(false);
    }
  };
  return <aside aria-labelledby="enterprise-settlement-details-heading" className="space-y-4 rounded-2xl border border-[#d7e5df] bg-white p-4 shadow-sm sm:p-6">
    <header className="flex items-start justify-between gap-3"><div><h2 id="enterprise-settlement-details-heading" className="text-lg font-bold text-[#06201c]">{t("settlementDetails")}</h2><p className="mt-1"><ShortId value={settlementId} /></p></div><button type="button" onClick={onClose} className="rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold">{t("closeDetails")}</button></header>
    {query.isPending ? <p role="status" className="text-sm text-[#52736a]">{t("loading")}</p> : null}
    {query.isError ? <FinanceRecordError error={query.error} onRetry={() => void query.refetch()} /> : null}
    {query.data ? <SettlementDetailsFields settlement={query.data} exporting={exporting} exportError={exportError} onExport={() => void downloadCsv()} /> : null}
  </aside>;
}

function SettlementDetailsFields({
  settlement,
  exporting,
  exportError,
  onExport,
}: {
  settlement: SettlementDetailResponse;
  exporting: boolean;
  exportError: "empty" | "failed" | null;
  onExport: () => void;
}) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const exchangeRate = settlement.base_currency === settlement.currency
    ? `1.00 (${t("sameCurrency")})`
    : `${settlement.base_currency} 1 = ${settlement.exchange_rate} ${settlement.currency}`;
  const fields: readonly [string, string][] = [
    [t("settlementReference"), settlement.reference],
    [t("status"), settlementStatusLabel(settlement.status)],
    [t("settlementPeriod"), `${enterpriseFinanceDate(settlement.period_start)} – ${enterpriseFinanceDate(settlement.period_end)}`],
    [t("currency"), settlement.currency],
    [t("baseCurrency"), settlement.base_currency],
    [t("exchangeRate"), exchangeRate],
    [t("grossAmount"), enterpriseFinanceAmount(settlement.gross_amount, settlement.currency)],
    [t("refundAdjustments"), enterpriseFinanceAmount(settlement.refund_amount, settlement.currency)],
    [t("commission"), enterpriseFinanceAmount(settlement.commission_amount, settlement.currency)],
    [t("gatewayFees"), enterpriseFinanceAmount(settlement.fee_amount, settlement.currency)],
    [t("fixedFees"), enterpriseFinanceAmount(settlement.fixed_fee_amount, settlement.currency)],
    ["Tax collected", enterpriseFinanceAmount(settlement.tax_collected, settlement.currency)],
    [t("netPayout"), enterpriseFinanceAmount(settlement.net_amount, settlement.currency)],
    [t("payoutReference"), settlement.payout_reference || t("noValue")],
    [t("paidAt"), enterpriseFinanceDate(settlement.paid_at)],
    [t("created"), enterpriseFinanceDate(settlement.created_at)],
    [t("failureReason"), settlement.failure_reason || t("noValue")],
    [t("settlementItemsCount"), String(settlement.items_count)],
  ];
  return <div className="space-y-5">
    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-[#06201c]">{value}</dd></div>)}</dl>
    {settlement.items?.length ? <section aria-labelledby="settlement-line-items-heading">
      <h3 id="settlement-line-items-heading" className="mb-2 text-sm font-bold text-[#06201c]">{t("settlementItems")}</h3>
      <p className="mb-2 text-xs text-[#52736a]">{t("platformServiceFeeExclusion")}</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[1450px] text-left text-xs">
        <thead><tr>{[t("kind"), t("paymentId"), t("refundId"), t("chargeAmount"), t("grossAmount"), t("platformServiceFee"), t("commissionPercent"), t("commission"), t("commissionSource"), t("commissionLines"), t("gatewayFees"), t("fixedFees"), t("netPayout"), t("exchangeRate"), t("settlementFeeSource")].map((label) => <th key={label} scope="col" className="border-b p-2">{label}</th>)}</tr></thead>
        <tbody className="divide-y">{settlement.items.map((item) => <tr key={item.id}>
          <td className="p-2">{formatSettlementItemKind(item.kind)}</td>
          <td className="p-2"><ShortId value={item.payment_id} /></td><td className="p-2"><ShortId value={item.refund_id} /></td>
          <td className="whitespace-nowrap p-2">{enterpriseFinanceAmount(item.charge_amount, item.charge_currency)}</td>
          <td className="whitespace-nowrap p-2">{enterpriseFinanceAmount(item.gross, settlement.currency)}</td>
          <td className="whitespace-nowrap p-2">{item.service_fee === undefined ? t("noValue") : enterpriseFinanceAmount(item.service_fee, settlement.currency)}</td>
          <td className="whitespace-nowrap p-2">{item.commission_percent ?? t("noValue")}</td>
          <td className="whitespace-nowrap p-2">{enterpriseFinanceAmount(item.commission, settlement.currency)}</td>
          <td className="whitespace-nowrap p-2">{item.commission_source ? <span className="rounded-full bg-[#eef6f1] px-2.5 py-1 text-xs font-semibold">{t(`commissionSource${item.commission_source === "platform_default" ? "PlatformDefault" : item.commission_source === "mixed" ? "Mixed" : item.commission_source}`)}</span> : t("noValue")}</td>
          <td className="p-2">{item.commission_lines?.length ? <details><summary className="cursor-pointer">{t("commissionLines")}</summary><ul className="mt-2 space-y-1">{item.commission_lines.map((line, index) => <li key={index}>{formatCommissionLine(line, t("noValue"))}</li>)}</ul></details> : t("noValue")}</td>
          <td className="whitespace-nowrap p-2">{enterpriseFinanceAmount(item.fee, settlement.currency)}</td>
          <td className="whitespace-nowrap p-2">{enterpriseFinanceAmount(item.fixed_fee, settlement.currency)}</td>
          <td className="whitespace-nowrap p-2">{enterpriseFinanceAmount(item.net, settlement.currency)}</td>
          <td className="whitespace-nowrap p-2">{item.exchange_rate ? `${item.charge_currency} 1 = ${item.exchange_rate} ${settlement.currency}` : t("noValue")}</td>
          <td className="whitespace-nowrap p-2">{item.fee_source ? t(`settlementFeeSource${item.fee_source === "gateway" ? "Gateway" : "Estimated"}`) : t("noValue")}</td>
        </tr>)}</tbody>
      </table></div>
    </section> : null}
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={onExport} disabled={exporting} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
        {exporting ? t("exportingSettlementCsv") : t("exportSettlementCsv")}
      </button>
      {exportError ? <p role="alert" className="text-sm text-[#b42318]">{t(exportError === "empty" ? "settlementCsvEmpty" : "settlementCsvFailed")}</p> : null}
    </div>
  </div>;
}

function formatSettlementItemKind(value: string): string {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCommissionLine(line: Readonly<Record<string, CommerceJsonValue>>, fallback: string): string {
  return Object.entries(line)
    .map(([key, value]) => `${formatSettlementItemKind(key)}: ${value === null ? fallback : typeof value === "object" ? fallback : String(value)}`)
    .join(" · ");
}
