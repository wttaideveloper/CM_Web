"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPaymentEligibility, commercePost, commercePut, CommerceApiError } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { useTranslation } from "react-i18next";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { formatDateTime } from "./PlatformTransactionDetailsParts";
import { emptyClearingEvidenceDraft, normalizeEligibility, canSubmitClearingEvidence, validateClearingEvidenceDraft, type ClearingEvidenceDraft, type ClearingEvidenceValidationErrorKey } from "./platform-payment-clearing";

const CARD = "rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-4";

function err(error: unknown, fallback: string): string {
  if (error instanceof CommerceApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function validationMessage(t: (key: string) => string, error: ClearingEvidenceValidationErrorKey): string {
  return t(`clearingEvidence.${error}`);
}

/** Shows payout eligibility and allows Super Admin to submit/verify clearing evidence. */
export default function PlatformPaymentClearingPanel({ paymentId, paymentStatus }: { paymentId: string; paymentStatus: string }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ClearingEvidenceDraft>(emptyClearingEvidenceDraft());
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmEvidence, setConfirmEvidence] = useState(false);
  const [confirmVerify, setConfirmVerify] = useState(false);
  const key = ["platform-commerce", "payments", "eligibility", paymentId] as const;

  const eligibilityQuery = useQuery({
    queryKey: key,
    queryFn: () => getPaymentEligibility(paymentId, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });

  const evidenceMutation = useMutation({
    mutationFn: async () => {
      const validated = validateClearingEvidenceDraft(draft);
      if ("error" in validated) throw new Error(validated.error);
      return commercePut<unknown, typeof validated.value>(`/billing/payments/${paymentId}/evidence`, validated.value, platformCommerceRequest);
    },
    onSuccess: async () => { setConfirmEvidence(false); setFormError(null); setNotice("Clearing evidence saved."); await queryClient.invalidateQueries({ queryKey: key }); },
    onError: (error) => setFormError(err(error, "Clearing evidence could not be saved.")),
  });

  const verifyMutation = useMutation({
    mutationFn: () => commercePost<unknown, Record<string, never>>(`/billing/payments/${paymentId}/verify-clearing`, {}, platformCommerceRequest),
    onSuccess: async () => { setConfirmVerify(false); setNotice("Clearing verification requested."); await queryClient.invalidateQueries({ queryKey: key }); },
  });

  const eligibility = eligibilityQuery.data ? normalizeEligibility(eligibilityQuery.data) : null;
  const canManageClearing = canSubmitClearingEvidence(paymentStatus);

  return (
    <section className={CARD} aria-labelledby="payment-clearing-title">
      <h3 id="payment-clearing-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Clearing & payout eligibility</h3>
      {eligibilityQuery.isPending ? <p className="mt-2 text-sm text-[#52736a]" role="status">Loading eligibility...</p> : null}
      {eligibilityQuery.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{err(eligibilityQuery.error, "Eligibility could not be loaded.")}</p> : null}
      {eligibility ? <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Payout eligibility</dt><dd className="mt-1 text-sm text-[#31594d]">{eligibility.status}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">On hold</dt><dd className="mt-1 text-sm text-[#31594d]">{eligibility.hold}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Eligible at</dt><dd className="mt-1 text-sm text-[#31594d]">{eligibility.eligibleAt ? formatDateTime(eligibility.eligibleAt) : "Not scheduled"}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Reason</dt><dd className="mt-1 text-sm text-[#31594d]">{eligibility.reason}</dd></div></dl> : null}

      {!canManageClearing ? <p className="mt-4 rounded-lg bg-[#f1f5f3] p-3 text-sm text-[#52736a]" role="status">Clearing evidence is available after the payment succeeds.</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label htmlFor={`payment-clearing-status-${paymentId}`} className="text-sm font-semibold text-[#31594d]">Clearing status<select id={`payment-clearing-status-${paymentId}`} aria-describedby={`payment-clearing-status-help-${paymentId}`} value={draft.clearingStatus} onChange={(e) => setDraft((c) => ({ ...c, clearingStatus: e.target.value as ClearingEvidenceDraft["clearingStatus"], clearedAt: e.target.value === "cleared" ? c.clearedAt : "" }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal"><option value="pending">Pending</option><option value="cleared">Cleared</option><option value="reversed">Reversed</option></select><span id={`payment-clearing-status-help-${paymentId}`} className="mt-1 block text-xs font-normal text-[#52736a]">Record the current clearing state supported by the evidence.</span></label>
        <label htmlFor={`payment-clearing-source-${paymentId}`} className="text-sm font-semibold text-[#31594d]">Source<select id={`payment-clearing-source-${paymentId}`} aria-describedby={`payment-clearing-source-help-${paymentId}`} value={draft.source} onChange={(e) => setDraft((c) => ({ ...c, source: e.target.value as ClearingEvidenceDraft["source"] }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal"><option value="bank_statement">Bank statement</option><option value="gateway_report">Gateway report</option></select><span id={`payment-clearing-source-help-${paymentId}`} className="mt-1 block text-xs font-normal text-[#52736a]">Choose where the clearing reference was obtained.</span></label>
        <label htmlFor={`payment-clearing-reference-${paymentId}`} className="text-sm font-semibold text-[#31594d]">Reference<input id={`payment-clearing-reference-${paymentId}`} aria-describedby={`payment-clearing-reference-help-${paymentId}`} value={draft.reference} onChange={(e) => setDraft((c) => ({ ...c, reference: e.target.value }))} maxLength={200} placeholder="Bank or gateway reference" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal placeholder:text-[#52736a]" /><span id={`payment-clearing-reference-help-${paymentId}`} className="mt-1 block text-xs font-normal text-[#52736a]">Required evidence reference (3–200 characters). Cleared status also requires a cleared timestamp.</span></label>
        <div className="pt-7"><label htmlFor={`payment-clearing-disputed-${paymentId}`} className="flex items-center gap-2 text-sm text-[#31594d]"><input id={`payment-clearing-disputed-${paymentId}`} aria-describedby={`payment-clearing-disputed-help-${paymentId}`} type="checkbox" checked={draft.disputed} onChange={(e) => setDraft((c) => ({ ...c, disputed: e.target.checked }))} /> Disputed</label><p id={`payment-clearing-disputed-help-${paymentId}`} className="mt-1 text-xs text-[#52736a]">Mark if the payment or its clearing evidence is disputed.</p></div>
        <label htmlFor={`payment-clearing-fulfilled-at-${paymentId}`} className="text-sm font-semibold text-[#31594d]">Fulfilled at<input id={`payment-clearing-fulfilled-at-${paymentId}`} aria-describedby={`payment-clearing-fulfilled-at-help-${paymentId}`} type="datetime-local" value={draft.fulfilledAt} onChange={(e) => setDraft((c) => ({ ...c, fulfilledAt: e.target.value }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal" /><span id={`payment-clearing-fulfilled-at-help-${paymentId}`} className="mt-1 block text-xs font-normal text-[#52736a]">Record the verified fulfillment time. The value is submitted as UTC.</span></label>
        <label htmlFor={`payment-clearing-cleared-at-${paymentId}`} className="text-sm font-semibold text-[#31594d]">Cleared at<input id={`payment-clearing-cleared-at-${paymentId}`} aria-describedby={`payment-clearing-cleared-at-help-${paymentId}`} type="datetime-local" value={draft.clearedAt} disabled={draft.clearingStatus !== "cleared"} onChange={(e) => setDraft((c) => ({ ...c, clearedAt: e.target.value }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal disabled:bg-[#f1f5f3] disabled:text-[#52736a]" /><span id={`payment-clearing-cleared-at-help-${paymentId}`} className="mt-1 block text-xs font-normal text-[#52736a]">{draft.clearingStatus === "cleared" ? "Required when status is Cleared. Enter a verified date and time; future times are rejected. The value is submitted as UTC." : "Available only when clearing status is Cleared."}</span></label>
      </div>}
      {formError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{formError}</p> : null}
      {evidenceMutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{err(evidenceMutation.error, "Clearing evidence could not be saved.")}</p> : null}
      {verifyMutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{err(verifyMutation.error, "Clearing verification failed.")}</p> : null}
      {notice ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{notice}</p> : null}
      {canManageClearing ? <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={evidenceMutation.isPending} onClick={() => { const v = validateClearingEvidenceDraft(draft); if ("error" in v) { setFormError(validationMessage(t, v.error)); return; } setFormError(null); setNotice(null); setConfirmEvidence(true); }} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{evidenceMutation.isPending ? "Saving..." : "Save evidence"}</button>
        <button type="button" disabled={verifyMutation.isPending} onClick={() => { setNotice(null); setConfirmVerify(true); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60">{verifyMutation.isPending ? "Verifying..." : "Verify clearing"}</button>
      </div> : null}
      {canManageClearing ? <ConfirmationDialog
        open={confirmEvidence}
        title="Save clearing evidence?"
        description="This replaces or updates the clearing evidence used for payout eligibility. Confirm the status, reference, and timestamps are accurate."
        confirmLabel="Confirm evidence"
        pending={evidenceMutation.isPending}
        error={evidenceMutation.isError ? err(evidenceMutation.error, "Clearing evidence could not be saved.") : null}
        onCancel={() => setConfirmEvidence(false)}
        onConfirm={() => evidenceMutation.mutate()}
      /> : null}
      {canManageClearing ? <ConfirmationDialog
        open={confirmVerify}
        title="Verify clearing?"
        description="This starts a server-side clearing verification check for this payment. Confirm that all evidence is complete before continuing."
        confirmLabel="Verify clearing"
        pending={verifyMutation.isPending}
        error={verifyMutation.isError ? err(verifyMutation.error, "Clearing verification failed.") : null}
        onCancel={() => setConfirmVerify(false)}
        onConfirm={() => verifyMutation.mutate()}
      /> : null}
    </section>
  );
}
