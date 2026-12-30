"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { ConfirmationDialog, DateCell, MoneyCell, ShortId, StatusPill } from "@ihp/ui";

import {
  cancelSettlement,
  commercePost,
  exportSettlementCsv,
  failSettlement,
  getSettlement,
  listSettlements,
  paySettlement,
  verifySettlement,
  type SettlementDetailResponse,
  type SettlementResponse,
  type CommerceJsonValue,
} from "@ihp/commerce";
import { platformCommerceRequest } from "../lib/platform-commerce-client";
import { canOfferSettlementTransfer, getSettlementAmountFields, getSettlementPagination, type SettlementFilters } from "./platform-settlements-live";
import { getSettlementStatusLabel } from "./platform-settlements";
import {
  PlatformFeeCard,
  RunSettlementCard,
  SettlementConfigData,
  SettlementConfiguration,
  SettlementError,
} from "./PlatformSettlementConfigParts";
import { getSettlementVerificationOutcome } from "./settlement-verification";

export const PAGE_SIZE = 25;
export const initialFilters: SettlementFilters = { tenantId: "", status: "", from: "", to: "" };
export const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

export { PlatformFeeCard, RunSettlementCard, SettlementConfigData, SettlementConfiguration, SettlementError };

export function SettlementList({ data, requestedPage, busy, onPage, onSelect }: { data: Awaited<ReturnType<typeof listSettlements>>; requestedPage: number; busy: boolean; onPage: (page: number) => void; onSelect: (id: string) => void }) {
  const { t } = useTranslation("platform");
  const tenantsQuery = usePlatformEnterpriseTenants();
  const tenantNames = new Map((tenantsQuery.data?.items ?? []).map((tenant) => [tenant.id, tenant.name]));
  const pagination = getSettlementPagination(data, requestedPage, PAGE_SIZE);
  const columns = [t("commerceSettlements.actions"), t("commerceSettlements.id"), t("commerceSettlements.tenant"), t("commerceSettlements.period"), t("commerceSettlements.currency"), t("commerceSettlements.gross"), t("commerceSettlements.refunds"), t("commerceSettlements.commission"), t("commerceSettlements.gatewayFees"), t("commerceSettlements.fixedFees"), t("commerceSettlements.taxCollected"), t("commerceSettlements.netPayout"), t("commerceSettlements.status"), t("commerceSettlements.payoutReference"), t("commerceSettlements.dates")];
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="settlement-list-title" aria-busy={busy}>
      <div className="border-b border-[#edf3f0] p-5"><h2 id="settlement-list-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.listTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceSettlements.listDescription")}</p>{busy ? <p className="mt-1 text-xs text-[#52736a]" role="status">{t("commerceSettlements.refreshing")}</p> : null}</div>
      <div className="overflow-x-auto"><table className="min-w-[1180px] w-full text-left text-sm"><caption className="sr-only">{t("commerceSettlements.tableCaption")}</caption><thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-sm font-semibold text-[#31594d]"><tr>{columns.map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead><tbody>
        {data.items.length === 0 ? <tr><td colSpan={columns.length} className="px-4 py-12 text-center"><p className="font-semibold text-[#06201c]">{t("commerceSettlements.emptyTitle")}</p><p className="mt-1 text-sm text-[#52736a]">{t("commerceSettlements.emptyDescription")}</p></td></tr> : data.items.map((row) => <SettlementRow key={row.id} settlement={row} tenantName={tenantNames.get(row.tenant_id)} onSelect={onSelect} />)}
      </tbody></table></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f0] p-4 text-sm text-[#52736a]"><span>{t("commerceSettlements.pageRecords", { page: pagination.page, pages: pagination.pageCount, count: pagination.total })}</span><div className="flex gap-2"><button type="button" aria-label={t("commerceSettlements.previousPage")} disabled={pagination.page <= 1 || busy} onClick={() => onPage(pagination.page - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">{t("commerceSettlements.previous")}</button><button type="button" aria-label={t("commerceSettlements.nextPage")} disabled={pagination.page >= pagination.pageCount || busy} onClick={() => onPage(pagination.page + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">{t("commerceSettlements.next")}</button></div></div>
    </section>
  );
}

export function SettlementRow({ settlement, tenantName, onSelect }: { settlement: SettlementResponse; tenantName?: string; onSelect: (id: string) => void }) {
  const { t } = useTranslation("platform");
  const amounts = getSettlementAmountFields(settlement);
  const isPaid = Boolean(settlement.paid_at);
  const settlementDate = settlement.paid_at ?? settlement.created_at;
  return (
    <tr className="border-b border-[#edf3f0] align-middle hover:bg-[#fbfdfc]">
      <td className="whitespace-nowrap px-4 py-3"><button type="button" onClick={() => onSelect(settlement.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">{t("commerceSettlements.viewDetails")}</button></td>
      <td className="whitespace-nowrap px-4 py-3">{settlement.reference?.trim() ? <><ShortId value={settlement.reference} /><span className="mt-0.5 block"><ShortId value={settlement.id} /></span></> : <ShortId value={settlement.id} />}</td>
      <td className="whitespace-nowrap px-4 py-3 text-[#52736a]"><span className="block">{tenantName ?? t("commerceSettlements.enterprise")}</span><span className="mt-0.5 block"><ShortId value={settlement.tenant_id} /></span></td>
      <td className="whitespace-nowrap px-4 py-3 text-[#31594d]"><DateCell value={settlement.period_start} /> {t("commerceSettlements.periodRangeSeparator")} <DateCell value={settlement.period_end} /></td>
      <td className="whitespace-nowrap px-4 py-3">{settlement.currency}</td>
      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={amounts.gross} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={amounts.refunds} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={amounts.commission} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={amounts.gatewayFees} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={amounts.fixedFees} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={settlement.tax_collected} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3 font-semibold"><MoneyCell value={amounts.net} currency={settlement.currency} /></td>
      <td className="whitespace-nowrap px-4 py-3"><StatusPill status={settlement.status.toLowerCase() === "on_hold" ? "pending" : settlement.status} label={getSettlementStatusLabel(settlement.status)} /></td>
      <td className="whitespace-nowrap px-4 py-3">{settlement.payout_reference ? <ShortId value={settlement.payout_reference} /> : t("commerceSettlements.notSupplied")}</td>
      <td className="whitespace-nowrap px-4 py-3 text-[#52736a]"><span className="block text-xs">{t(isPaid ? "commerceSettlements.paidOn" : "commerceSettlements.createdOn")}</span><DateCell value={settlementDate} /></td>
    </tr>
  );
}

export function SettlementDetails({ settlementId, onClose }: { settlementId: string; onClose: () => void }) {
  const { t } = useTranslation("platform");
  const query = useQuery({ queryKey: ["platform-commerce", "settlements", "detail", settlementId], queryFn: () => getSettlement(settlementId, platformCommerceRequest), retry: false, staleTime: 30_000 });
  return (
    <section className={card} aria-labelledby="settlement-details-title" aria-busy={query.isFetching}>
      <div className="flex items-start justify-between gap-3"><div><h2 id="settlement-details-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.detailsTitle")}</h2><p className="mt-1 text-sm text-[#52736a]"><ShortId value={settlementId} /></p></div><button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#52736a]">{t("commerceSettlements.close")}</button></div>
      {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("commerceSettlements.loadingDetails")}</p> : null}
      {query.isError ? <SettlementError error={query.error} retry={() => void query.refetch()} busy={query.isFetching} label={t("commerceSettlements.detailsTitle")} /> : null}
      {query.data ? <SettlementDetailData settlement={query.data} /> : null}
    </section>
  );
}

export function SettlementDetailData({ settlement }: { settlement: SettlementDetailResponse }) {
  const { t } = useTranslation("platform");
  const tenantsQuery = usePlatformEnterpriseTenants();
  const tenantName = tenantsQuery.data?.items?.find((tenant) => tenant.id === settlement.tenant_id)?.name ?? "Enterprise";
  const missing = t("commerceSettlements.notSupplied");
  const exchangeRate = settlement.base_currency === settlement.currency
    ? "1.00 (Same currency)"
    : `${settlement.base_currency} 1 = ${settlement.exchange_rate} ${settlement.currency}`;
  const values: readonly [string, string][] = [
    [t("commerceSettlements.id"), settlement.id], [t("commerceSettlements.reference"), settlement.reference], [t("commerceSettlements.tenant"), `${tenantName} (${settlement.tenant_id})`], [t("commerceSettlements.status"), getSettlementStatusLabel(settlement.status)],
    [t("commerceSettlements.periodStart"), settlement.period_start], [t("commerceSettlements.periodEnd"), settlement.period_end], [t("commerceSettlements.currency"), settlement.currency], [t("commerceSettlements.baseCurrency"), settlement.base_currency], [t("commerceSettlements.exchangeRate"), exchangeRate],
    [t("commerceSettlements.gross"), `${settlement.gross_amount} ${settlement.currency}`], [t("commerceSettlements.refunds"), `${settlement.refund_amount} ${settlement.currency}`], [t("commerceSettlements.commission"), `${settlement.commission_amount} ${settlement.currency}`], [t("commerceSettlements.gatewayFees"), `${settlement.fee_amount} ${settlement.currency}`], [t("commerceSettlements.fixedFees"), `${settlement.fixed_fee_amount} ${settlement.currency}`], [t("commerceSettlements.taxCollected"), `${settlement.tax_collected} ${settlement.currency}`], [t("commerceSettlements.netPayout"), `${settlement.net_amount} ${settlement.currency}`],
    [t("commerceSettlements.itemCount"), String(settlement.items_count)], [t("commerceSettlements.payoutReference"), settlement.payout_reference ?? missing], [t("commerceSettlements.paidAt"), settlement.paid_at ?? "Not paid yet"], [t("commerceSettlements.failureReason"), settlement.failure_reason ?? missing], [t("commerceSettlements.createdAt"), settlement.created_at],
  ];
  return <>
    <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{values.map(([label, value]) => <div key={label} className="min-w-0 rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{label === t("commerceSettlements.id") ? <ShortId value={value} /> : label === t("commerceSettlements.reference") || label === t("commerceSettlements.payoutReference") ? <ShortId value={value === missing ? null : value} /> : label === t("commerceSettlements.tenant") ? <><span>{tenantName}</span><span className="mt-0.5 block"><ShortId value={settlement.tenant_id} /></span></> : label === t("commerceSettlements.periodStart") || label === t("commerceSettlements.periodEnd") || label === t("commerceSettlements.createdAt") || label === t("commerceSettlements.paidAt") ? value === "Not paid yet" ? value : <DateCell value={value} /> : label === t("commerceSettlements.status") ? <StatusPill status={settlement.status} label={value} /> : [t("commerceSettlements.gross"), t("commerceSettlements.refunds"), t("commerceSettlements.commission"), t("commerceSettlements.gatewayFees"), t("commerceSettlements.fixedFees"), t("commerceSettlements.taxCollected"), t("commerceSettlements.netPayout")].includes(label) ? <MoneyCell value={value.split(" ")[0]} currency={settlement.currency} /> : value}</dd></div>)}</dl>
    <SettlementItems items={settlement.items ?? []} currency={settlement.currency} />
    <SettlementActionBar settlement={settlement} />
  </>;
}

/** Displays settlement line-item identifiers without exposing absent values as raw sentinels. */
export function SettlementItems({ items, currency }: { items: NonNullable<SettlementDetailResponse["items"]>; currency: string }) {
  const { t } = useTranslation("platform");
  const columns = ["kind", "payment_id", "refund_id", "charge_currency", "charge_amount", "gross", "service_fee", "commission_percent", "commission", "commission_source", "commission_lines", "fee", "fixed_fee", "net", "exchange_rate", "fee_source"] as const;
  return (
    <section className="mt-5" aria-labelledby="settlement-items-title">
      <h3 id="settlement-items-title" className="text-base font-bold text-[#06201c]">{t("commerceSettlements.breakdown")}</h3>
      {items.length ? (
        <div className="mt-2 space-y-2 overflow-x-auto rounded-xl border border-[#edf3f0]">
          <p className="px-3 pt-3 text-xs text-[#52736a]">{t("commerceSettlements.platformServiceFeeExclusion")}</p>
          <table className="min-w-[1450px] w-full text-left text-sm">
            <caption className="sr-only">{t("commerceSettlements.breakdownCaption")}</caption>
            <thead className="bg-[#f9fcfa] text-xs font-semibold text-[#31594d]">
              <tr>{columns.map((key) => <th key={key} scope="col" className="px-3 py-2">{t(`commerceSettlements.item.${key}`)}</th>)}</tr>
            </thead>
            <tbody>{items.map((item) => {
              return (
                <tr key={item.id} className="border-t border-[#edf3f0]">
                  <td className="whitespace-nowrap px-3 py-2">{formatLabel(item.kind)}</td>
                  <td className="px-3 py-2"><ShortId value={item.payment_id} /></td>
                  <td className="px-3 py-2"><ShortId value={item.refund_id} /></td>
                  <td className="whitespace-nowrap px-3 py-2">{item.charge_currency}</td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.charge_amount} currency={item.charge_currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.gross} currency={currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.service_fee ?? null} currency={currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2">{item.commission_percent === null || item.commission_percent === undefined ? t("commerceSettlements.notSupplied") : `${item.commission_percent}%`}</td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.commission} currency={currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2">{item.commission_source ? <span className="rounded-full bg-[#eef6f1] px-2.5 py-1 text-xs font-semibold">{t(`commerceSettlements.commissionSources.${item.commission_source === "platform_default" ? "platformDefault" : item.commission_source}`)}</span> : t("commerceSettlements.notSupplied")}</td>
                  <td className="px-3 py-2">{item.commission_lines?.length ? <details><summary className="cursor-pointer font-semibold text-[#1f6a58]">{t("commerceSettlements.item.commission_lines")}</summary><ul className="mt-2 space-y-1">{item.commission_lines.map((line, index) => <li key={index}>{formatCommissionLine(line, t("commerceSettlements.notSupplied"))}</li>)}</ul></details> : t("commerceSettlements.notSupplied")}</td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.fee} currency={currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.fixed_fee} currency={currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={item.net} currency={currency} /></td>
                  <td className="whitespace-nowrap px-3 py-2">{item.exchange_rate ? `${item.charge_currency} 1 = ${item.exchange_rate} ${currency}` : t("commerceSettlements.notSupplied")}</td>
                  <td className="whitespace-nowrap px-3 py-2">{item.fee_source ? t(`commerceSettlements.feeSource.${item.fee_source}`) : t("commerceSettlements.notSupplied")}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : <p className="mt-2 text-sm text-[#52736a]">{t("commerceSettlements.noBreakdown")}</p>}
    </section>
  );
}

function formatLabel(value: string): string {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCommissionLine(line: Readonly<Record<string, CommerceJsonValue>>, fallback: string): string {
  return Object.entries(line)
    .map(([key, value]) => `${formatLabel(key)}: ${value === null ? fallback : typeof value === "object" ? fallback : String(value)}`)
    .join(" · ");
}

export function SettlementActionBar({ settlement }: { settlement: SettlementDetailResponse }) {
  const queryClient = useQueryClient();
  const [payoutReference, setPayoutReference] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<"pay" | "fail" | "cancel" | "transfer" | null>(null);
  const actions = settlement.actions ?? [];
  const canTransfer = canOfferSettlementTransfer(settlement);
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["platform-commerce", "settlements"] });
  const payMutation = useMutation({ mutationFn: () => paySettlement(settlement.id, { payout_reference: payoutReference.trim() }, platformCommerceRequest), onSuccess: () => { setConfirmation(null); setStatus("Paid"); invalidate(); } });
  const failMutation = useMutation({ mutationFn: () => failSettlement(settlement.id, { reason: reason.trim() }, platformCommerceRequest), onSuccess: () => { setConfirmation(null); setStatus("Failed"); invalidate(); } });
  const cancelMutation = useMutation({ mutationFn: () => cancelSettlement(settlement.id, { reason: reason.trim() }, platformCommerceRequest), onSuccess: () => { setConfirmation(null); setStatus("Cancelled"); invalidate(); } });
  const transferMutation = useMutation({ mutationFn: () => commercePost<unknown, Record<string, never>>(`/billing/settlements/${settlement.id}/transfer`, {}, platformCommerceRequest), onSuccess: () => { setConfirmation(null); setStatus("Transfer triggered"); invalidate(); } });
  const exportMutation = useMutation({ mutationFn: async () => { const blob = await exportSettlementCsv(settlement.id, platformCommerceRequest); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `settlement-${settlement.id}.csv`; a.click(); URL.revokeObjectURL(url); } });
  const verifyMutation = useMutation({ mutationFn: () => verifySettlement(settlement.id, platformCommerceRequest) });
  const verificationOutcome = verifyMutation.data === undefined ? "unknown" : getSettlementVerificationOutcome(verifyMutation.data);
  const actionError = payMutation.error ?? failMutation.error ?? cancelMutation.error ?? transferMutation.error ?? exportMutation.error ?? verifyMutation.error;
  return (
    <section className="mt-5 border-t border-[#d7e5df] pt-4" aria-labelledby="settlement-actions-title">
      <h3 id="settlement-actions-title" className="font-bold text-[#06201c]">Eligible actions</h3>
      {status ? <p className="mt-2 text-sm font-medium text-[#167550]" role="status">{status}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={exportMutation.isPending} onClick={() => exportMutation.mutate()} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-60">{exportMutation.isPending ? "Exporting..." : "Export CSV"}</button>
        {actions.includes("verify") ? <button type="button" disabled={verifyMutation.isPending} onClick={() => verifyMutation.mutate()} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-60">{verifyMutation.isPending ? "Verifying..." : "Verify 1:1 Math"}</button> : null}
        {verifyMutation.isSuccess && verificationOutcome === "pass" ? <span role="status" className="inline-flex rounded-full bg-[#e8f6ee] px-2.5 py-0.5 text-xs font-bold text-[#167550]">Math passed</span> : null}
        {verifyMutation.isSuccess && verificationOutcome === "mismatch" ? <span role="alert" className="inline-flex rounded-full bg-[#fff1f0] px-2.5 py-0.5 text-xs font-bold text-[#b42318]">Math mismatch</span> : null}
        {verifyMutation.isSuccess && verificationOutcome === "unknown" ? <span role="status" className="text-xs text-[#9a5b00]">Verification completed, but the result did not include a pass or mismatch status.</span> : null}
        {actions.includes("mark_paid") ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto"><label className="text-xs font-semibold text-[#31594d]">Payout reference<input value={payoutReference} onChange={(e) => setPayoutReference(e.target.value)} minLength={3} maxLength={120} placeholder="Gateway payout reference" className="mt-1 h-9 min-w-0 rounded-lg border border-[#d7e5df] px-3 text-sm sm:w-48" /><span className="mt-1 block text-xs font-normal text-[#52736a]">Use the provider&apos;s reference that proves payment.</span></label><button type="button" disabled={payMutation.isPending || payoutReference.trim().length < 3 || payoutReference.trim().length > 120} onClick={() => setConfirmation("pay")} className="rounded-full bg-[#167550] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{payMutation.isPending ? "Paying..." : "Mark Paid"}</button></div> : null}
        {actions.includes("mark_failed") ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto"><label className="text-xs font-semibold text-[#31594d]">Failure reason<input value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={255} placeholder="Reason (3-255 chars)" className="mt-1 h-9 min-w-0 rounded-lg border border-[#d7e5df] px-3 text-sm sm:w-48" /><span className="mt-1 block text-xs font-normal text-[#52736a]">Explain why the payout could not be completed.</span></label><button type="button" disabled={failMutation.isPending || reason.trim().length < 3 || reason.trim().length > 255} onClick={() => setConfirmation("fail")} className="rounded-full bg-[#b42318] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{failMutation.isPending ? "Failing..." : "Mark Failed"}</button></div> : null}
        {actions.includes("cancel") ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto"><label className="text-xs font-semibold text-[#31594d]">Cancellation reason<input value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={255} placeholder="Reason (3-255 chars)" className="mt-1 h-9 min-w-0 rounded-lg border border-[#d7e5df] px-3 text-sm sm:w-48" /><span className="mt-1 block text-xs font-normal text-[#52736a]">Provide an audit reason before cancelling.</span></label><button type="button" disabled={cancelMutation.isPending || reason.trim().length < 3 || reason.trim().length > 255} onClick={() => setConfirmation("cancel")} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-bold text-[#1f6a58] disabled:opacity-60">{cancelMutation.isPending ? "Cancelling..." : "Cancel"}</button></div> : null}
        {canTransfer ? <button type="button" disabled={transferMutation.isPending} onClick={() => setConfirmation("transfer")} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-60">{transferMutation.isPending ? "Transferring..." : "Trigger Transfer"}</button> : null}
      </div>
      {actionError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{actionError instanceof Error ? actionError.message : "The action failed. Please retry."}</p> : null}
      <ConfirmationDialog
        open={confirmation !== null}
        title={confirmation === "pay" ? "Mark settlement paid?" : confirmation === "fail" ? "Mark settlement failed?" : confirmation === "cancel" ? "Cancel settlement?" : "Trigger settlement transfer?"}
        description={confirmation === "pay"
          ? `This records the settlement as paid with payout reference "${payoutReference.trim()}". Confirm the provider transfer is complete.`
          : confirmation === "fail"
            ? `This marks the settlement as failed. Reason: "${reason.trim()}".`
            : confirmation === "cancel"
              ? `This cancels the settlement. Reason: "${reason.trim()}".`
              : "This initiates the settlement transfer through the configured payout provider."}
        confirmLabel={confirmation === "pay" ? "Confirm paid" : confirmation === "fail" ? "Confirm failed" : confirmation === "cancel" ? "Confirm cancel" : "Confirm transfer"}
        destructive={confirmation !== "pay"}
        pending={payMutation.isPending || failMutation.isPending || cancelMutation.isPending || transferMutation.isPending}
        error={actionError instanceof Error ? actionError.message : null}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation === "pay") payMutation.mutate();
          else if (confirmation === "fail") failMutation.mutate();
          else if (confirmation === "cancel") cancelMutation.mutate();
          else if (confirmation === "transfer") transferMutation.mutate();
        }}
      />
    </section>
  );
}

