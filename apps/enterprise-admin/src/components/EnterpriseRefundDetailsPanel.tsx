"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CommerceApiError, decideRefund, getRefund, retryRefund, type RefundResponse } from "@ihp/commerce";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, DateCell, ShortId } from "@ihp/ui";

import { assertEnterpriseRefundTenant, enterpriseFinanceAmount, enterpriseRefundStatusLabel, enterpriseRefundsInvoicesQueryKeys } from "../lib/enterprise-refunds-invoices";
import EnterpriseCustomerDisplay from "./EnterpriseCustomerDisplay";
import { FinanceRecordError } from "./EnterpriseFinanceRecordStates";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;

/** Displays authoritative refund details within the account/enterprise-scoped query cache. */
export default function EnterpriseRefundDetailsPanel({ accountId, tenantId, enterpriseId, refundId, onClose }: { accountId: string; tenantId: string; enterpriseId: string; refundId: string; onClose: () => void }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const query = useQuery({
    queryKey: enterpriseRefundsInvoicesQueryKeys(accountId, tenantId, enterpriseId).refund(refundId),
    queryFn: async () => assertEnterpriseRefundTenant(await getRefund(refundId, REQUEST_OPTIONS), tenantId),
    staleTime: 15_000,
    retry: (count, error) => !(error instanceof CommerceApiError && [401, 403, 404, 422].includes(error.status)) && count < 1,
  });
  return <aside className="space-y-4 rounded-2xl border border-[#d7e5df] bg-white p-4 shadow-sm sm:p-6" aria-labelledby="enterprise-refund-details-heading">
    <header className="flex items-start justify-between gap-3"><div><h2 id="enterprise-refund-details-heading" className="text-lg font-bold text-[#06201c]">{t("details")}</h2><p className="mt-1 text-xs text-[#52736a]"><ShortId value={refundId} /></p></div><button type="button" onClick={onClose} className="rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold">{t("closeDetails")}</button></header>
    {query.isPending ? <p role="status" className="text-sm text-[#52736a]">{t("loading")}</p> : null}
    {query.isError ? <FinanceRecordError error={query.error} onRetry={() => void query.refetch()} /> : null}
    {query.data ? <RefundFields refund={query.data} /> : null}
    {query.data ? <EnterpriseRefundActionBar refund={query.data} accountId={accountId} tenantId={tenantId} enterpriseId={enterpriseId} /> : null}
  </aside>;
}

function EnterpriseRefundActionBar({ refund, accountId, tenantId, enterpriseId }: { refund: RefundResponse; accountId: string; tenantId: string; enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<"approve" | "reject" | "retry" | null>(null);
  const invalidate = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["enterprise-commerce", accountId, tenantId, enterpriseId, "refunds"] }),
    queryClient.invalidateQueries({ queryKey: enterpriseRefundsInvoicesQueryKeys(accountId, tenantId, enterpriseId).refund(refund.id) }),
  ]);
  const approveMutation = useMutation({
    mutationFn: () => decideRefund(refund.id, { decision: "approve", note: note.trim() || undefined }, REQUEST_OPTIONS),
    onSuccess: async () => { setConfirmation(null); setStatus("Approved"); await invalidate(); },
  });
  const rejectMutation = useMutation({
    mutationFn: () => decideRefund(refund.id, { decision: "reject", reason: reason.trim() }, REQUEST_OPTIONS),
    onSuccess: async () => { setConfirmation(null); setStatus("Rejected"); await invalidate(); },
  });
  const retryMutation = useMutation({
    mutationFn: () => retryRefund(refund.id, REQUEST_OPTIONS),
    onSuccess: async () => { setConfirmation(null); setStatus("Retried"); await invalidate(); },
  });
  const actionError = approveMutation.error ?? rejectMutation.error ?? retryMutation.error;
  const actions = refund.actions ?? [];
  return (
    <section className="mt-4 border-t border-[#d7e5df] pt-4" aria-labelledby="enterprise-refund-actions-title">
      <h3 id="enterprise-refund-actions-title" className="font-bold text-[#06201c]">{t("availableActions")}</h3>
      {status ? <p className="mt-2 text-sm font-medium text-[#167550]" role="status">{status}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {actions.includes("approve") ? (
          <div className="flex flex-wrap items-center gap-2">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Optional note" className="h-9 rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <button type="button" disabled={approveMutation.isPending} onClick={() => setConfirmation("approve")} className="rounded-full bg-[#167550] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{approveMutation.isPending ? "Approving..." : "Approve Refund"}</button>
          </div>
        ) : null}
        {actions.includes("reject") ? (
          <div className="flex flex-wrap items-center gap-2">
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Reason (required)" className="h-9 rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <button type="button" disabled={rejectMutation.isPending || reason.trim().length < 1} onClick={() => setConfirmation("reject")} className="rounded-full bg-[#b42318] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{rejectMutation.isPending ? "Rejecting..." : "Reject Refund"}</button>
          </div>
        ) : null}
        {actions.includes("retry") ? (
          <button type="button" disabled={retryMutation.isPending} onClick={() => setConfirmation("retry")} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-bold text-[#1f6a58] disabled:opacity-60">{retryMutation.isPending ? "Retrying..." : "Retry Gateway Refund"}</button>
        ) : null}
      </div>
      {actionError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{actionError instanceof Error ? actionError.message : t("actionFailed")}</p> : null}
      {refund.failure_reason ? <div role="alert" className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]"><p className="font-semibold">Failure reason</p><p className="mt-0.5">{refund.failure_reason}</p></div> : null}
      <ConfirmationDialog
        open={confirmation !== null}
        title={confirmation === "approve" ? "Approve refund?" : confirmation === "reject" ? "Reject refund?" : "Retry refund gateway?"}
        description={confirmation === "approve"
          ? "This approves the refund for the configured enterprise workflow."
          : confirmation === "reject"
            ? `This rejects the refund. Reason: "${reason.trim()}".`
            : "This retries the refund gateway request."}
        confirmLabel={confirmation === "approve" ? "Confirm approval" : confirmation === "reject" ? "Confirm rejection" : "Confirm retry"}
        destructive={confirmation === "reject"}
        pending={approveMutation.isPending || rejectMutation.isPending || retryMutation.isPending}
        error={actionError instanceof Error ? actionError.message : null}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation === "approve") approveMutation.mutate();
          else if (confirmation === "reject") rejectMutation.mutate();
          else if (confirmation === "retry") retryMutation.mutate();
        }}
      />
    </section>
  );
}

function RefundFields({ refund }: { refund: RefundResponse }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const fields: readonly (readonly [string, string])[] = [
    ["Customer", ""],
    [t("status"), enterpriseRefundStatusLabel(refund)],
    [t("paymentId"), refund.payment_id],
    [t("refundType"), refund.refund_type],
    [t("amount"), enterpriseFinanceAmount(refund.amount, refund.currency)],
    [t("reason"), refund.reason ?? t("noValue")],
    [t("destination"), refund.destination],
    [t("taxRefunded"), enterpriseFinanceAmount(refund.tax_refunded, refund.currency)],
    ...(isNonZeroDecimalString(refund.refunded_service_fee_amount)
      ? [[t("refundedServiceFee"), enterpriseFinanceAmount(refund.refunded_service_fee_amount, refund.currency)] as const]
      : []),
    [t("decisionReason"), refund.decision_reason ?? t("noValue")],
    [t("created"), refund.created_at],
    [t("decidedAt"), refund.decided_at ?? t("noValue")],
    [t("approvedAt"), refund.approved_at ?? t("noValue")],
    [t("completedAt"), refund.completed_at ?? t("noValue")],
    [t("bankReference"), refund.bank_reference ?? t("noValue")],
    [t("failureReason"), refund.failure_reason ?? t("noValue")],
  ];
  return <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-[#06201c]">{label === "Customer" ? <EnterpriseCustomerDisplay record={refund} fallback={t("noValue")} /> : label === t("paymentId") ? <ShortId value={value} /> : [t("created"), t("decidedAt"), t("approvedAt"), t("completedAt")].includes(label) ? value === t("noValue") ? value : <DateCell value={value} /> : value}</dd></div>)}</dl>;
}

function isNonZeroDecimalString(value: string | null | undefined): value is string {
  return value !== undefined && value !== null && /^-?\d+(?:\.\d+)?$/.test(value) && value.replace(/[-.]/g, "").split("").some((digit) => digit !== "0");
}
