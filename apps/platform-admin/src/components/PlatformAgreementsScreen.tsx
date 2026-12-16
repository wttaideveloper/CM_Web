"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { commerceGet, commercePost, commercePut, CommerceApiError } from "@ihp/commerce";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { ConfirmationDialog } from "@ihp/ui";
import { ShortId } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import {
  formatAgreementStatus,
  normalizeAgreementItems,
  validateAgreementDraft,
  type PaymentAgreementDraft,
  type PlatformPaymentAgreement,
} from "./platform-agreements";

const CARD = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6";
const KEY = ["platform-commerce", "agreements"] as const;
const PAGE_SIZE = 50;
const EMPTY_DRAFT: PaymentAgreementDraft = { tenantId: "", title: "", terms: "", commissionTerms: "", settlementTerms: "", supersedesId: "" };

function getError(error: unknown, fallback: string): string {
  if (error instanceof CommerceApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

async function downloadAgreementPdf(id: string): Promise<void> {
  const response = await fetch(`/api/platform-super-admin/commerce/billing/agreements/${encodeURIComponent(id)}/pdf`, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw new Error("Agreement PDF could not be downloaded.");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `payment-agreement-${id}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lists and manages Super Admin payment agreements (draft/issue/withdraw/download). */
export default function PlatformAgreementsScreen() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const tenantsQuery = usePlatformEnterpriseTenants();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PaymentAgreementDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [selectedAgreement, setSelectedAgreement] = useState<PlatformPaymentAgreement | null>(null);
  const [confirmation, setConfirmation] = useState<{ id: string; action: "issue" | "withdraw" } | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);

  const listQuery = useQuery({
    queryKey: [...KEY, offset, PAGE_SIZE],
    queryFn: async () => normalizeAgreementItems(await commerceGet<unknown>(`/billing/agreements?offset=${offset}&limit=${PAGE_SIZE}`, undefined, platformCommerceRequest)),
    retry: false,
    staleTime: 30_000,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const validated = validateAgreementDraft(draft, true);
      if ("error" in validated) throw new Error(validated.error);
      if (editingId) {
        return commercePut<unknown, typeof validated.value>(`/billing/agreements/${editingId}`, validated.value, platformCommerceRequest);
      }
      return commercePost<unknown, typeof validated.value>("/billing/agreements", validated.value, platformCommerceRequest);
    },
    onSuccess: async () => {
      setNotice(editingId ? "Agreement draft updated." : "Agreement draft created.");
      setOpen(false);
      setConfirmSave(false);
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
      setFormError(null);
      setSelectedAgreement(null);
      setOffset(0);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: (error) => setFormError(getError(error, "Agreement could not be saved.")),
  });

  const actionMutation = useMutation({
    mutationFn: async (input: { id: string; action: "issue" | "withdraw" }) =>
      commercePost<unknown, Record<string, never>>(`/billing/agreements/${input.id}/${input.action}`, {}, platformCommerceRequest),
    onSuccess: async (_data, input) => {
      setNotice(input.action === "issue" ? "Agreement issued." : "Agreement withdrawn.");
      setConfirmation(null);
      setSelectedAgreement(null);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
  const tenantOptions = useMemo<SearchableSelectOption[]>(() => [
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ], [tenantsQuery.data?.items]);
  const agreementOptions = useMemo<SearchableSelectOption[]>(() => {
    const options = (listQuery.data ?? [])
      .filter((agreement) => agreement.tenant_id === draft.tenantId && agreement.id !== editingId)
      .map((agreement) => ({
      value: agreement.id,
      label: agreement.title?.trim() || "Untitled agreement",
      keywords: [agreement.id],
      }));
    if (editingId && draft.supersedesId && !options.some((option) => option.value === draft.supersedesId)) {
      options.push({ value: draft.supersedesId, label: draft.supersedesId, keywords: [draft.supersedesId] });
    }
    return options;
  }, [draft.supersedesId, draft.tenantId, editingId, listQuery.data]);

  const startCreate = () => { setEditingId(null); setDraft(EMPTY_DRAFT); setFormError(null); setNotice(null); setSelectedAgreement(null); setOpen(true); };
  const startEdit = (agreement: PlatformPaymentAgreement) => {
    setEditingId(agreement.id);
    setDraft({
      tenantId: agreement.tenant_id ?? "",
      title: agreement.title ?? "",
      terms: agreement.terms ?? "",
      commissionTerms: agreement.commission_terms ?? "",
      settlementTerms: agreement.settlement_terms ?? "",
      supersedesId: agreement.supersedes_id ?? "",
    });
    setFormError(null);
    setNotice(null);
    setOpen(true);
  };
  const requestSave = () => {
    const validation = validateAgreementDraft(draft, true);
    if ("error" in validation) {
      setFormError(validation.error);
      return;
    }
    setFormError(null);
    setConfirmSave(true);
  };
  const handleDownloadPdf = async (id: string) => {
    setNotice(null);
    setDownloadError(null);
    try {
      await downloadAgreementPdf(id);
    } catch (error) {
      setDownloadError(getError(error, "Agreement PDF could not be downloaded."));
    }
  };
  const selectedTenantName = tenantOptions.find((option) => option.value === draft.tenantId)?.label ?? t("agreements.enterpriseUnavailable");

  return (
    <div className="space-y-5">
      <section className={CARD} aria-labelledby="agreements-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="agreements-title" className="text-lg font-bold text-[#06201c]">Payment Agreements</h2>
            <p className="mt-1 text-sm text-[#52736a]">Create, issue, withdraw, and review payment agreement drafts and signed records.</p>
            <p className="mt-2 max-w-3xl text-xs text-[#52736a]">Agreement terms are legal records; they do not automatically update operational commission or settlement configuration.</p>
          </div>
          <button type="button" disabled={saveMutation.isPending} onClick={startCreate} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">+ Create agreement</button>
        </div>

        {notice ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{notice}</p> : null}
        {downloadError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{downloadError}</p> : null}
        {actionMutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{getError(actionMutation.error, "Agreement action failed.")}</p> : null}

        {listQuery.isPending ? <div className="mt-4 space-y-2">{[0, 1, 2].map((row) => <div key={row} className="h-10 animate-pulse rounded-lg bg-[#f4faf7]" />)}</div> : null}
        {listQuery.isError ? <p className="mt-4 text-sm text-[#b42318]" role="alert">{getError(listQuery.error, "Agreements could not be loaded.")}</p> : null}
        {listQuery.data ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-[980px] w-full text-left text-sm">
              <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]">
                <tr><th className="px-3 py-3">Title</th><th className="px-3 py-3">Tenant</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Supersedes</th><th className="px-3 py-3">Updated</th><th className="px-3 py-3">Actions</th></tr>
              </thead>
              <tbody>
                {listQuery.data.length === 0 ? <tr><td colSpan={6} className="px-3 py-10 text-center text-sm text-[#52736a]">No agreements found.</td></tr> : listQuery.data.map((agreement) => (
                  <tr key={agreement.id} className="border-b border-[#edf3f0] align-top">
                    <td className="px-3 py-3"><div className="font-semibold text-[#06201c]">{agreement.title || "Untitled agreement"}</div><div className="mt-1"><ShortId value={agreement.id} /></div></td>
                    <td className="px-3 py-3 text-xs text-[#31594d]">{tenantsQuery.data?.items?.find((tenant) => tenant.id === agreement.tenant_id)?.name ?? "Enterprise"}<span className="mt-1 block"><ShortId value={agreement.tenant_id} /></span></td>
                    <td className="px-3 py-3">{formatAgreementStatus(agreement.status)}</td>
                    <td className="px-3 py-3 font-mono text-xs text-[#31594d]">{agreement.supersedes_id || "—"}</td>
                    <td className="px-3 py-3 text-xs text-[#52736a]">{agreement.updated_at || agreement.created_at || "—"}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setSelectedAgreement(agreement)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">View</button>
                        {agreement.status !== "draft" ? <button type="button" onClick={() => void handleDownloadPdf(agreement.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">Download PDF</button> : null}
                        {agreement.status === "draft" ? <button type="button" disabled={saveMutation.isPending} onClick={() => startEdit(agreement)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d] disabled:opacity-60">Edit</button> : null}
                        {agreement.status === "draft" ? <button type="button" disabled={actionMutation.isPending} onClick={() => setConfirmation({ id: agreement.id, action: "issue" })} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Issue</button> : null}
                        {agreement.status === "draft" || agreement.status === "issued" ? <button type="button" disabled={actionMutation.isPending} onClick={() => setConfirmation({ id: agreement.id, action: "withdraw" })} className="rounded-full border border-[#e7c8c4] px-3 py-1.5 text-xs font-semibold text-[#a03a2f] disabled:opacity-60">Withdraw</button> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {listQuery.data ? (
          <div className="mt-4 flex items-center justify-between border-t border-[#edf3f0] pt-3 text-sm text-[#52736a]">
            <span>{offset === 0 ? "First page" : `Offset ${offset}`}</span>
            <div className="flex gap-2">
              <button type="button" disabled={offset === 0 || listQuery.isFetching} onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Previous</button>
              <button type="button" disabled={listQuery.isFetching || listQuery.data.length < PAGE_SIZE} onClick={() => setOffset((value) => value + PAGE_SIZE)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Next</button>
            </div>
          </div>
        ) : null}
        {selectedAgreement ? (
          <div className="mt-5 rounded-xl border border-[#e1ebe6] bg-[#fbfdfc] p-4" aria-labelledby="agreement-review-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="agreement-review-title" className="text-base font-bold text-[#06201c]">{selectedAgreement.title || "Agreement details"}</h3>
                <p className="mt-1 text-xs text-[#52736a]">Status: {formatAgreementStatus(selectedAgreement.status)} · Version {selectedAgreement.version ?? "—"}</p>
              </div>
              <button type="button" onClick={() => setSelectedAgreement(null)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">Close</button>
            </div>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><dt className="text-xs font-bold uppercase text-[#52736a]">Agreement ID</dt><dd className="mt-1"><ShortId value={selectedAgreement.id} /></dd></div>
              <div><dt className="text-xs font-bold uppercase text-[#52736a]">Supersedes</dt><dd className="mt-1">{selectedAgreement.supersedes_id ? <ShortId value={selectedAgreement.supersedes_id} /> : "—"}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-[#52736a]">Content hash</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{selectedAgreement.content_hash || "Not issued"}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-[#52736a]">PDF hash</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{selectedAgreement.pdf_hash || "Not issued"}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-[#52736a]">Signed by</dt><dd className="mt-1 text-xs text-[#31594d]">{selectedAgreement.signer_name || "Not signed"}{selectedAgreement.signed_by ? <span className="mt-1 block"><ShortId value={selectedAgreement.signed_by} /></span> : null}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-[#52736a]">Signed at</dt><dd className="mt-1 text-xs text-[#31594d]">{selectedAgreement.signed_at || "—"}</dd></div>
            </dl>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div><h4 className="text-xs font-bold uppercase text-[#52736a]">Terms</h4><pre className="mt-1 whitespace-pre-wrap text-xs text-[#31594d]">{selectedAgreement.terms || "No terms provided."}</pre></div>
              <div><h4 className="text-xs font-bold uppercase text-[#52736a]">Commission terms</h4><pre className="mt-1 whitespace-pre-wrap break-words text-xs text-[#31594d]">{selectedAgreement.commission_terms || "No commission terms provided."}</pre></div>
              <div><h4 className="text-xs font-bold uppercase text-[#52736a]">Settlement terms</h4><pre className="mt-1 whitespace-pre-wrap break-words text-xs text-[#31594d]">{selectedAgreement.settlement_terms || "No settlement terms provided."}</pre></div>
            </div>
          </div>
        ) : null}
      </section>

      {open ? (
        <section className={CARD} aria-labelledby="agreement-form-title">
          <h2 id="agreement-form-title" className="text-lg font-bold text-[#06201c]">{editingId ? "Edit draft agreement" : "Create agreement draft"}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-[#31594d]">{t("agreements.tenant")}
              <SearchableSelectField value={draft.tenantId} options={tenantOptions} disabled={Boolean(editingId)} placeholder={t("agreements.tenantPlaceholder")} onChange={(value) => setDraft((current) => ({ ...current, tenantId: value, supersedesId: "" }))} descriptionId="agreement-tenant-help" />
              <span id="agreement-tenant-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("agreements.tenantHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("agreements.supersedes")}
              <SearchableSelectField value={draft.supersedesId} options={agreementOptions} disabled={Boolean(editingId)} placeholder={t("agreements.supersedesPlaceholder")} onChange={(value) => setDraft((current) => ({ ...current, supersedesId: value }))} descriptionId="agreement-supersedes-help" />
              <span id="agreement-supersedes-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("agreements.supersedesHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d] sm:col-span-2">{t("agreements.title")}
              <input value={draft.title} onChange={(e) => setDraft((c) => ({ ...c, title: e.target.value }))} placeholder={t("agreements.titlePlaceholder")} aria-describedby="agreement-title-help" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal placeholder:text-[#52736a]" />
              <span id="agreement-title-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("agreements.titleHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d] sm:col-span-2">{t("agreements.terms")}
              <textarea value={draft.terms} onChange={(e) => setDraft((c) => ({ ...c, terms: e.target.value }))} rows={5} maxLength={50_000} placeholder={t("agreements.termsPlaceholder")} aria-describedby="agreement-terms-help" className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm font-normal placeholder:text-[#52736a]" />
              <span id="agreement-terms-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("agreements.termsHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("agreements.commissionTerms")}
              <textarea value={draft.commissionTerms} onChange={(e) => setDraft((c) => ({ ...c, commissionTerms: e.target.value }))} rows={5} maxLength={10_000} placeholder={t("agreements.commissionTermsPlaceholder")} aria-describedby="agreement-commission-help" className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm font-normal placeholder:text-[#52736a]" />
              <span id="agreement-commission-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("agreements.commissionTermsHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("agreements.settlementTerms")}
              <textarea value={draft.settlementTerms} onChange={(e) => setDraft((c) => ({ ...c, settlementTerms: e.target.value }))} rows={5} maxLength={10_000} placeholder={t("agreements.settlementTermsPlaceholder")} aria-describedby="agreement-settlement-help" className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm font-normal placeholder:text-[#52736a]" />
              <span id="agreement-settlement-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("agreements.settlementTermsHelp")}</span>
            </label>
          </div>
          {formError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{formError}</p> : null}
          <div className="mt-4 flex gap-2">
            <button type="button" disabled={saveMutation.isPending} onClick={requestSave} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{saveMutation.isPending ? "Saving..." : editingId ? "Review draft changes" : "Review new draft"}</button>
            <button type="button" disabled={saveMutation.isPending} onClick={() => { setOpen(false); setEditingId(null); setFormError(null); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60">Cancel</button>
          </div>
        </section>
      ) : null}
      <ConfirmationDialog
        open={confirmSave}
        title={t("agreements.saveConfirmTitle")}
        description={t("agreements.saveConfirmDescription", {
          action: t(editingId ? "agreements.updateDraft" : "agreements.createDraft"),
          title: draft.title.trim() || t("agreements.untitled"),
          enterprise: selectedTenantName,
        })}
        confirmLabel={t("agreements.confirmSaveDraft")}
        cancelLabel={t("agreements.cancelSaveDraft")}
        pending={saveMutation.isPending}
        error={saveMutation.isError ? getError(saveMutation.error, "Agreement could not be saved.") : null}
        onCancel={() => { setConfirmSave(false); saveMutation.reset(); }}
        onConfirm={() => { if (!saveMutation.isPending) saveMutation.mutate(); }}
      />
      <ConfirmationDialog
        open={confirmation !== null}
        title={confirmation?.action === "issue" ? "Issue payment agreement?" : "Withdraw payment agreement?"}
        description={confirmation?.action === "issue"
          ? "Issuing makes this agreement available to the enterprise for counter-signing. Confirm that the terms and tenant are correct."
          : "Withdrawing prevents further counter-signing. This is a legal status change and should be confirmed."}
        confirmLabel={confirmation?.action === "issue" ? "Confirm issue" : "Confirm withdrawal"}
        destructive={confirmation?.action === "withdraw"}
        pending={actionMutation.isPending}
        error={actionMutation.isError ? getError(actionMutation.error, "Agreement action failed.") : null}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation) actionMutation.mutate(confirmation);
        }}
      />
    </div>
  );
}
