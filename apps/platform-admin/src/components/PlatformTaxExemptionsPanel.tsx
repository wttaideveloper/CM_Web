"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getTaxExemptions, reviewTaxExemption, type TaxExemptionResponse } from "@ihp/commerce";
import { ConfirmationDialog, DateCell, ShortId, StatusPill } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { exemptionReviewValidationError } from "./platform-tax-exemption-review";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const PAGE_SIZE = 20;
type ExemptionStatus = "all" | "pending" | "validated" | "rejected" | "revoked";
type ExemptionAction = "approve" | "reject" | "revoke";

/** Displays exemption requests and supports backend-authorized approve, reject, and revoke decisions. */
export default function PlatformTaxExemptionsPanel() {
  const { t } = useTranslation("platformTaxRules");
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ExemptionStatus>("all");
  const [page, setPage] = useState(1);
  const [note, setNote] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ExemptionAction | null>(null);
  const query = useQuery({
    queryKey: ["platform-commerce", "tax", "exemptions", status, page],
    queryFn: () => getTaxExemptions({ ...(status === "all" ? {} : { status }), page, page_size: PAGE_SIZE }, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const actionMutation = useMutation({
    mutationFn: ({ exemptionId, action, reviewNote }: { exemptionId: string; action: ExemptionAction; reviewNote: string }) =>
      reviewTaxExemption(exemptionId, { action, note: reviewNote.trim() || undefined }, platformCommerceRequest),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "tax", "exemptions"] });
      if (page > 1 && items.length === 1) setPage((current) => current - 1);
      setSelectedId(null);
      setConfirmAction(null);
      setNote("");
      setValidationError(null);
      const messageKey = variables.action === "approve" ? "approvedMessage" : variables.action === "reject" ? "rejectedMessage" : "revokedMessage";
      setConfirmation(t(`exemptions.${messageKey}`));
    },
  });
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selected = items.find((item) => item.id === selectedId);
  const handleAction = (action: ExemptionAction) => {
    if (!selectedId) return;
    const error = selected ? exemptionReviewValidationError(action, note, selected.status) : "actionUnavailable";
    if (error) {
      setValidationError(t(`exemptions.${error}`));
      return;
    }
    setValidationError(null);
    setConfirmAction(action);
  };

  return (
    <section className={card} aria-labelledby="tax-exemptions-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="tax-exemptions-title" className="text-lg font-bold text-[#06201c]">{t("exemptions.title")}</h2>
        <label className="text-sm font-semibold text-[#31594d]">
          <span className="sr-only">{t("exemptions.title")}</span>
          <select value={status} onChange={(event) => {
            setStatus(event.target.value as ExemptionStatus);
            setPage(1);
            setSelectedId(null);
            setConfirmation(null);
            setConfirmAction(null);
          }} className="h-10 min-w-40 rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
            {(["all", "pending", "validated", "rejected", "revoked"] as const).map((value) => <option key={value} value={value}>{t(`exemptions.${value}`)}</option>)}
          </select>
        </label>
      </div>
      {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("exemptions.loading")}</p> : null}
      {query.isError ? <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-[#b42318]" role="alert"><span>{t("exemptions.loadFailed")}</span><button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="underline">{t("taxLogs.retry")}</button></div> : null}
      {query.data && items.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("exemptions.empty")}</p> : null}
      {items.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[1020px] w-full text-left text-sm">
            <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]">
              <tr><th className="px-3 py-3">{t("exemptions.id")}</th><th className="px-3 py-3">{t("exemptions.customerAccount")}</th><th className="px-3 py-3">{t("exemptions.type")}</th><th className="px-3 py-3">{t("exemptions.number")}</th><th className="px-3 py-3">{t("exemptions.jurisdiction")}</th><th className="px-3 py-3">{t("exemptions.applicant")}</th><th className="px-3 py-3">{t("exemptions.submitted")}</th><th className="px-3 py-3">{t("exemptions.actions")}</th></tr>
            </thead>
            <tbody>{items.map((item) => <ExemptionRow key={item.id} item={item} onReview={() => {
              setSelectedId(item.id);
              setNote("");
              setValidationError(null);
              setConfirmation(null);
              setConfirmAction(null);
              actionMutation.reset();
            }} />)}</tbody>
          </table>
        </div>
      ) : null}
      {query.data && total > PAGE_SIZE ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f0] pt-3 text-sm text-[#52736a]">
        <span>{t("exemptions.page", { page, pages: totalPages, total })}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1 || query.isFetching} onClick={() => { setSelectedId(null); setPage((current) => current - 1); }} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("exemptions.previous")}</button>
          <button type="button" disabled={page >= totalPages || query.isFetching} onClick={() => { setSelectedId(null); setPage((current) => current + 1); }} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("exemptions.next")}</button>
        </div>
      </div> : null}
      {confirmation ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{confirmation}</p> : null}
      {selected ? <ExemptionReview
        item={selected}
        note={note}
        busy={actionMutation.isPending}
        error={actionMutation.isError}
        validationError={validationError}
        onNoteChange={(value) => {
          setNote(value);
          setValidationError(null);
        }}
        onAction={handleAction}
        onCancel={() => {
          setSelectedId(null);
          setConfirmAction(null);
          setNote("");
          setValidationError(null);
          actionMutation.reset();
        }}
      /> : null}
      <ConfirmationDialog
        open={confirmAction !== null && selected !== undefined}
        title={confirmAction ? t(`exemptions.confirm${confirmAction[0]!.toUpperCase()}${confirmAction.slice(1)}Title`) : ""}
        description={confirmAction && selected
          ? confirmAction === "approve"
            ? t(selected.id_type === "exemption_certificate" ? "exemptions.confirmApproveCertificateDescription" : "exemptions.confirmApproveRegistrationDescription", {
                applicant: selected.legal_name || t("exemptions.notReturned"),
                jurisdiction: [selected.country, selected.state].filter(Boolean).join(" · ") || "—",
                note: note.trim() || t("exemptions.noReviewNote"),
              })
            : t("exemptions.confirmActionDescription", {
              action: t(`exemptions.${confirmAction}`),
              applicant: selected.legal_name || t("exemptions.notReturned"),
              jurisdiction: [selected.country, selected.state].filter(Boolean).join(" · ") || "—",
              note: note.trim() || t("exemptions.noReviewNote"),
            })
          : ""}
        confirmLabel={confirmAction ? t(`exemptions.confirm${confirmAction[0]!.toUpperCase()}${confirmAction.slice(1)}`) : ""}
        cancelLabel={t("exemptions.cancel")}
        destructive={confirmAction === "reject" || confirmAction === "revoke"}
        pending={actionMutation.isPending}
        error={actionMutation.isError ? t("exemptions.failed") : null}
        onCancel={() => { setConfirmAction(null); actionMutation.reset(); }}
        onConfirm={() => {
          if (selectedId && confirmAction && !actionMutation.isPending) {
            actionMutation.mutate({ exemptionId: selectedId, action: confirmAction, reviewNote: note });
          }
        }}
      />
    </section>
  );
}

function ExemptionRow({ item, onReview }: { item: TaxExemptionResponse; onReview: () => void }) {
  const { t } = useTranslation("platformTaxRules");
  const statusLabel = t(`exemptions.${item.status}`);
  const typeLabel = t(`exemptions.idTypes.${item.id_type}`);
  return <tr className="border-b border-[#edf3f0]">
    <td className="px-3 py-3"><ShortId value={item.id} /></td>
    <td className="px-3 py-3"><ShortId value={item.user_id} /></td>
    <td className="px-3 py-3">{typeLabel}</td>
    <td className="px-3 py-3 font-mono text-xs">{item.number}</td>
    <td className="px-3 py-3">{[item.country, item.state].filter(Boolean).join(" · ")}</td>
    <td className="px-3 py-3">{item.legal_name || t("exemptions.notReturned")}</td>
    <td className="whitespace-nowrap px-3 py-3"><DateCell value={item.created_at} /></td>
    <td className="px-3 py-3"><div className="flex items-center gap-2"><StatusPill status={item.status} label={statusLabel} /><button type="button" onClick={onReview} className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#1f6a58]">{t("exemptions.review")}</button></div></td>
  </tr>;
}

function ExemptionReview({ item, note, busy, error, validationError, onNoteChange, onAction, onCancel }: {
  item: TaxExemptionResponse;
  note: string;
  busy: boolean;
  error: boolean;
  validationError: string | null;
  onNoteChange: (value: string) => void;
  onAction: (action: "approve" | "reject" | "revoke") => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation("platformTaxRules");
  const documentUrl = safeDocumentUrl(item.document_url);
  return (
    <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
      <h3 className="text-sm font-semibold text-[#31594d]">{t("exemptions.reviewing")} · <ShortId value={item.id} /></h3>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div><dt className="text-xs font-semibold text-[#52736a]">{t("exemptions.customerAccount")}</dt><dd className="mt-1 text-sm text-[#31594d]"><ShortId value={item.user_id} /></dd></div>
        <ReviewField label={t("exemptions.applicant")} value={item.legal_name || t("exemptions.notReturned")} />
        <ReviewField label={t("exemptions.jurisdiction")} value={[item.country, item.state].filter(Boolean).join(" · ") || "—"} />
        <ReviewField label={t("exemptions.type")} value={t(`exemptions.idTypes.${item.id_type}`)} />
        <ReviewField label={t("exemptions.issuer")} value={item.issuer} />
        <ReviewField label={t("exemptions.validUntil")} value={item.valid_until} />
        <ReviewField label={t("exemptions.documentReference")} value={item.document_ref} />
      </dl>
      {documentUrl ? <a href={documentUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex text-sm font-semibold text-[#1f6a58] underline">{t("exemptions.certificate")}</a> : null}
      <label className="mt-3 block text-sm font-semibold text-[#31594d]">{t("exemptions.reviewNote")}
        <textarea value={note} onChange={(event) => onNoteChange(event.target.value)} placeholder={t("exemptions.reviewNotePlaceholder")} aria-describedby="tax-exemption-review-note-help" className="mt-1 w-full rounded-xl border border-[#d7e5df] bg-white px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
        <span id="tax-exemption-review-note-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("exemptions.reviewNoteHelp")}</span>
      </label>
      {validationError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{validationError}</p> : null}
      {error ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("exemptions.failed")}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {item.status === "pending" ? (["approve", "reject"] as const).map((action) => <button key={action} type="button" disabled={busy} onClick={() => onAction(action)} className={`rounded-full px-4 py-2 text-sm font-bold text-white disabled:opacity-60 ${action === "reject" ? "bg-[#b42318]" : "bg-[#167550]"}`}>{busy ? t("exemptions.saving") : t(`exemptions.${action}`)}</button>) : null}
        {item.status === "validated" ? <button type="button" disabled={busy} onClick={() => onAction("revoke")} className="rounded-full bg-[#31594d] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{busy ? t("exemptions.saving") : t("exemptions.revoke")}</button> : null}
        {item.status !== "pending" && item.status !== "validated" ? <p className="text-sm text-[#52736a]">{t("exemptions.noActions")}</p> : null}
        <button type="button" disabled={busy} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d]">{t("exemptions.cancel")}</button>
      </div>
    </div>
  );
}

function ReviewField({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{value || "—"}</dd></div>;
}

function safeDocumentUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== "https:" && url.origin !== window.location.origin) return null;
    return url.protocol === "https:" || url.origin === window.location.origin ? url.toString() : null;
  } catch {
    return null;
  }
}
