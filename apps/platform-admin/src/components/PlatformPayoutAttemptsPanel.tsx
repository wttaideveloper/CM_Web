"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CommerceApiError, getSettlement, listPayoutAttempts, reconcilePayoutAttempt, retryPayoutAttempt } from "@ihp/commerce";
import { ConfirmationDialog, DateCell, ShortId, StatusPill } from "@ihp/ui";
import { platformCommerceRequest } from "../lib/platform-commerce-client";

const CARD = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const PAYOUT_RETRY_WINDOW_MS = 5 * 60 * 60 * 1000;
const PAYOUT_ATTEMPT_PAGE_SIZE = 50;
type PayoutAttemptConfirmation =
  | { id: string; action: "reconcile" }
  | { id: string; settlementId: string; action: "retry" };

function err(error: unknown, fallback: string): string {
  if (error instanceof CommerceApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function getStatusDisplay(value: unknown): { status: string; labelKey: string } {
  const status = typeof value === "string" ? value.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  switch (status) {
    case "pending":
    case "queued":
      return { status: "pending", labelKey: "payoutStatusPending" };
    case "processing":
    case "submitted":
    case "in_transit":
      return { status: "processing", labelKey: "payoutStatusProcessing" };
    case "submitting":
      return { status: "processing", labelKey: "payoutStatusSubmitting" };
    case "paid":
    case "succeeded":
    case "completed":
    case "reconciled":
      return { status: "completed", labelKey: "payoutStatusCompleted" };
    case "transferred":
      return { status: "completed", labelKey: "payoutStatusTransferred" };
    case "failed":
      return { status: "failed", labelKey: "payoutStatusFailed" };
    case "cancelled":
    case "canceled":
      return { status: "cancelled", labelKey: "payoutStatusCancelled" };
    case "on_hold":
      return { status: "pending", labelKey: "payoutStatusOnHold" };
    case "requires_action":
      return { status: "requires_action", labelKey: "payoutStatusRequiresAction" };
    case "reversed":
      return { status: "requires_action", labelKey: "payoutStatusReversed" };
    case "retrying":
      return { status: "processing", labelKey: "payoutStatusRetrying" };
    case "unknown":
      return { status: "requires_action", labelKey: "payoutStatusUnknown" };
    default:
      return { status: "unknown", labelKey: "payoutStatusUnknown" };
  }
}

function canRetryPayoutAttempt(statusValue: unknown, createdAt: string | null): boolean {
  const status = typeof statusValue === "string" ? statusValue.trim().toLowerCase() : "";
  const timestamp = createdAt && /(?:Z|[+-]\d{2}:\d{2})$/i.test(createdAt) ? createdAt : createdAt ? `${createdAt}Z` : "";
  const createdAtMs = timestamp ? Date.parse(timestamp) : Number.NaN;
  return ["unknown", "submitting"].includes(status)
    && Number.isFinite(createdAtMs)
    && Date.now() - createdAtMs <= PAYOUT_RETRY_WINDOW_MS;
}

function shortId(value: string): string {
  return value.length > 14 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
}

/** Lists payout attempts and allows confirmed reconcile/retry actions. */
export default function PlatformPayoutAttemptsPanel() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [referenceById, setReferenceById] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<PayoutAttemptConfirmation | null>(null);
  const [offset, setOffset] = useState(0);
  const key = ["platform-commerce", "payout-attempts", offset] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: () => listPayoutAttempts({ offset, limit: PAYOUT_ATTEMPT_PAGE_SIZE }, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const reconcile = useMutation({
    mutationFn: async (id: string) => {
      const reference = (referenceById[id] ?? "").trim();
      if (!/^tr_[A-Za-z0-9]+$/.test(reference)) throw new Error(t("commerceSettlements.invalidTransferReference"));
      return reconcilePayoutAttempt(id, { reference }, platformCommerceRequest);
    },
    onSuccess: async () => { setConfirmation(null); setNotice(t("commerceSettlements.payoutReconciled")); await queryClient.invalidateQueries({ queryKey: key }); },
  });
  const retry = useMutation({
    mutationFn: async ({ id, settlementId }: { id: string; settlementId: string }) => {
      const settlement = await getSettlement(settlementId, platformCommerceRequest);
      if (settlement.status.trim().toLowerCase() !== "processing") {
        throw new Error(t("commerceSettlements.retryPayoutSettlementNotProcessing"));
      }
      return retryPayoutAttempt(id, platformCommerceRequest);
    },
    onSuccess: async () => { setConfirmation(null); setNotice(t("commerceSettlements.payoutRetryRequested")); await queryClient.invalidateQueries({ queryKey: key }); },
  });
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const visibleFrom = total === 0 ? 0 : offset + 1;
  const visibleTo = Math.min(offset + items.length, total);

  return (
    <section className={CARD} aria-labelledby="payout-attempts-title">
      <h2 id="payout-attempts-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.payoutAttemptsTitle")}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("commerceSettlements.payoutAttemptsDescription")}</p>
      {notice ? <p className="mt-2 text-sm font-medium text-[#167550]" role="status">{notice}</p> : null}
      {query.isPending ? <p className="mt-3 text-sm text-[#52736a]" role="status">{t("commerceSettlements.loadingPayoutAttempts")}</p> : null}
      {query.isError ? <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#b42318]" role="alert"><span>{err(query.error, t("commerceSettlements.payoutAttemptsUnavailable"))}</span><button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className="rounded-full border border-[#e7b8b2] px-3 py-1.5 text-xs font-semibold disabled:opacity-60">{query.isFetching ? t("commerceSettlements.retrying") : t("commerceSettlements.retry")}</button></div> : null}
      {reconcile.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{err(reconcile.error, t("commerceSettlements.reconcileFailed"))}</p> : null}
      {retry.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{err(retry.error, t("commerceSettlements.retryPayoutFailed"))}</p> : null}
      {query.data ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[900px] w-full text-left text-sm">
            <caption className="sr-only">{t("commerceSettlements.payoutAttemptsCaption")}</caption>
            <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]"><tr><th scope="col" className="px-3 py-3">{t("commerceSettlements.payoutAttemptId")}</th><th scope="col" className="px-3 py-3">{t("commerceSettlements.settlementId")}</th><th scope="col" className="px-3 py-3">{t("commerceSettlements.provider")}</th><th scope="col" className="px-3 py-3">{t("commerceSettlements.statusLabel")}</th><th scope="col" className="px-3 py-3">{t("commerceSettlements.reference")}</th><th scope="col" className="px-3 py-3">{t("commerceSettlements.createdAt")}</th><th scope="col" className="px-3 py-3">{t("commerceSettlements.actions")}</th></tr></thead>
            <tbody>
              {items.length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-[#52736a]">{t("commerceSettlements.noPayoutAttempts")}</td></tr> : items.map((item, index) => {
                const id = item.id;
                const reference = item.gateway_reference?.trim() || null;
                const status = getStatusDisplay(item.status);
                const createdAt = item.created_at;
                const settlementId = item.settlement_id;
                const canRetry = canRetryPayoutAttempt(item.status, item.created_at);
                const inputId = `payout-transfer-reference-${index}`;
                return (
                  <tr key={id} className="border-b border-[#edf3f0] align-top">
                    <td className="px-3 py-3"><ShortId value={id} /></td>
                    <td className="px-3 py-3"><ShortId value={settlementId} /></td>
                    <td className="px-3 py-3">{item.provider}</td>
                    <td className="px-3 py-3"><StatusPill status={status.status} label={t(`commerceSettlements.${status.labelKey}`)} /></td>
                    <td className="px-3 py-3">{reference ? <ShortId value={reference} /> : t("commerceSettlements.notSupplied")}</td>
                    <td className="px-3 py-3 text-xs text-[#52736a]">{createdAt ? <DateCell value={createdAt} /> : t("commerceSettlements.notSupplied")}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-end gap-2">
                        <label htmlFor={inputId} className="text-xs font-semibold text-[#31594d]">{t("commerceSettlements.transferReference")}
                          <input id={inputId} value={referenceById[id] ?? ""} onChange={(event) => { setReferenceById((current) => ({ ...current, [id]: event.target.value })); reconcile.reset(); }} placeholder={t("commerceSettlements.transferReferencePlaceholder")} aria-describedby={`${inputId}-help`} className="mt-1 h-9 w-40 rounded-lg border border-[#d7e5df] px-2 text-xs" />
                          <span id={`${inputId}-help`} className="mt-1 block text-[11px] font-normal text-[#52736a]">{t("commerceSettlements.transferReferenceHelp")}</span>
                        </label>
                        <button type="button" disabled={reconcile.isPending || !/^tr_[A-Za-z0-9]+$/.test((referenceById[id] ?? "").trim())} onClick={() => { setNotice(null); retry.reset(); setConfirmation({ id, action: "reconcile" }); }} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d] disabled:opacity-60">{t("commerceSettlements.reconcile")}</button>
                        {canRetry && settlementId ? <button type="button" disabled={retry.isPending} onClick={() => { setNotice(null); reconcile.reset(); setConfirmation({ id, settlementId, action: "retry" }); }} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">{t("commerceSettlements.retryPayout")}</button> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {query.data ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#52736a]">{t("commerceSettlements.payoutAttemptsPageStatus", { start: visibleFrom, end: visibleTo, total })}</p>
          <div className="flex gap-2">
            <button type="button" disabled={offset === 0 || query.isFetching} onClick={() => setOffset((current) => Math.max(0, current - PAYOUT_ATTEMPT_PAGE_SIZE))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{t("commerceSettlements.previous")}</button>
            <button type="button" disabled={offset + PAYOUT_ATTEMPT_PAGE_SIZE >= total || query.isFetching} onClick={() => setOffset((current) => current + PAYOUT_ATTEMPT_PAGE_SIZE)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{t("commerceSettlements.next")}</button>
          </div>
        </div>
      ) : null}
      <ConfirmationDialog
        open={confirmation !== null}
        title={confirmation?.action === "reconcile" ? t("commerceSettlements.confirmReconcileTitle") : t("commerceSettlements.confirmRetryTitle")}
        description={confirmation?.action === "reconcile"
          ? t("commerceSettlements.confirmReconcileDescription", { id: confirmation ? shortId(confirmation.id) : "", reference: confirmation ? (referenceById[confirmation.id] ?? "").trim() : "" })
          : confirmation ? t("commerceSettlements.confirmRetryDescription", { id: shortId(confirmation.id) }) : ""}
        confirmLabel={confirmation?.action === "reconcile" ? t("commerceSettlements.confirmReconcile") : t("commerceSettlements.confirmRetry")}
        cancelLabel={t("commerceSettlements.cancel")}
        destructive={confirmation?.action === "retry"}
        pending={reconcile.isPending || retry.isPending}
        error={reconcile.isError ? err(reconcile.error, t("commerceSettlements.reconcileFailed")) : retry.isError ? err(retry.error, t("commerceSettlements.retryPayoutFailed")) : null}
        onCancel={() => { setConfirmation(null); reconcile.reset(); retry.reset(); }}
        onConfirm={() => {
          if (!confirmation) return;
          if (confirmation.action === "reconcile") reconcile.mutate(confirmation.id);
          else retry.mutate({ id: confirmation.id, settlementId: confirmation.settlementId });
        }}
      />
    </section>
  );
}
