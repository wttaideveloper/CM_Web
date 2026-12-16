"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { commerceGet, commercePost, CommerceApiError } from "@ihp/commerce";
import { ConfirmationDialog, ShortId } from "@ihp/ui";
import { formatEnterpriseAgreementStatus, normalizeEnterpriseAgreementItems, validateAgreementSignInput, type EnterprisePaymentAgreement } from "./enterprise-agreements";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
const KEY = ["enterprise-commerce", "agreements"] as const;
const CARD = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6";
const PAGE_SIZE = 50;

function getError(error: unknown, fallback: string): string {
  if (error instanceof CommerceApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

async function downloadAgreementPdf(id: string): Promise<void> {
  const response = await fetch(`/api/enterprise-commerce/billing/agreements/${encodeURIComponent(id)}/pdf`, { credentials: "include", cache: "no-store" });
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

/** Displays legal agreement terms as plain text with their original line breaks. */
function AgreementTermsSection({ title, value }: { title: string; value: string | null | undefined }) {
  return (
    <div>
      <h3 className="text-sm font-bold text-[#06201c]">{title}</h3>
      <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3 text-xs text-[#31594d]">{value?.trim() ? value : "No terms supplied."}</pre>
    </div>
  );
}

/** Lists Enterprise Admin payment agreements and supports counter-signing. */
export default function EnterpriseAgreementsScreen() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<EnterprisePaymentAgreement | null>(null);
  const detailsRef = useRef<HTMLElement | null>(null);
  const [signerName, setSignerName] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  useEffect(() => {
    if (selected) detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  const listQuery = useQuery({
    queryKey: [...KEY, offset, PAGE_SIZE],
    queryFn: async () => normalizeEnterpriseAgreementItems(await commerceGet<unknown>(`/billing/agreements?offset=${offset}&limit=${PAGE_SIZE}`, undefined, REQUEST_OPTIONS)),
    retry: false,
    staleTime: 30_000,
  });

  const signMutation = useMutation({
    mutationFn: async (agreementId: string) => {
      const validated = validateAgreementSignInput({ contentHash: selected?.content_hash ?? "", signerName, acceptTerms });
      if ("error" in validated) throw new Error(validated.error);
      return commercePost<unknown, typeof validated.value>(`/billing/agreements/${agreementId}/sign`, validated.value, REQUEST_OPTIONS);
    },
    onSuccess: async () => {
      setNotice("Agreement signed.");
      setConfirmationOpen(false);
      setFormError(null);
      setSelected(null);
      setSignerName("");
      setAcceptTerms(false);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: (error) => setFormError(getError(error, "Agreement could not be signed.")),
  });

  const handleDownloadPdf = async (id: string) => {
    setNotice(null);
    setDownloadError(null);
    try {
      await downloadAgreementPdf(id);
    } catch (error) {
      setDownloadError(getError(error, "Agreement PDF could not be downloaded."));
    }
  };

  return (
    <main className="min-w-0 space-y-5 bg-white p-4 sm:p-6 lg:p-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#52736a]">Finance</p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#06201c]">Payment Agreements</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#52736a]">Review agreements, download the PDF, and counter-sign issued agreements.</p>
        <p className="mt-2 max-w-3xl text-xs text-[#52736a]">Agreement terms are legal records; they do not automatically update operational commission or settlement configuration.</p>
      </header>

      <section className={CARD} aria-labelledby="enterprise-agreements-title">
        <h2 id="enterprise-agreements-title" className="text-base font-bold text-[#06201c]">Agreements</h2>
        {notice ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{notice}</p> : null}
        {downloadError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{downloadError}</p> : null}
        {listQuery.isPending ? <div className="mt-4 space-y-2">{[0, 1, 2].map((row) => <div key={row} className="h-10 animate-pulse rounded-lg bg-[#f4faf7]" />)}</div> : null}
        {listQuery.isError ? <p className="mt-4 text-sm text-[#b42318]" role="alert">{getError(listQuery.error, "Agreements could not be loaded.")}</p> : null}
        {listQuery.data ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-[860px] w-full text-left text-sm">
              <thead className="border-y border-[#edf3f0] bg-[#fbfdfc] text-xs text-[#52736a]"><tr>{["Title", "Status", "Issued", "Signed", "Actions"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#edf3f0]">
                {listQuery.data.length === 0 ? <tr><td colSpan={5} className="px-3 py-10 text-center text-sm text-[#52736a]">No agreements found.</td></tr> : listQuery.data.map((agreement) => (
                  <tr key={agreement.id} className="align-top">
                    <td className="px-3 py-3"><div className="font-semibold text-[#06201c]">{agreement.title || "Untitled agreement"}</div><div className="mt-1"><ShortId value={agreement.id} /></div></td>
                    <td className="px-3 py-3">{formatEnterpriseAgreementStatus(agreement.status)}</td>
                    <td className="px-3 py-3 text-xs text-[#52736a]">{agreement.issued_at ? new Date(agreement.issued_at).toLocaleString() : "—"}</td>
                    <td className="px-3 py-3 text-xs text-[#52736a]">{agreement.signed_at ? new Date(agreement.signed_at).toLocaleString() : "—"}</td>
                    <td className="px-3 py-3"><div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => { setSelected(agreement); setSignerName(""); setAcceptTerms(false); setConfirmationOpen(false); setFormError(null); setNotice(null); }} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">View</button>
                      <button type="button" onClick={() => void handleDownloadPdf(agreement.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">Download PDF</button>
                    </div></td>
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
      </section>

      {selected ? (
        <section ref={detailsRef} className={`${CARD} scroll-mt-24`} aria-labelledby="agreement-details-title">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="agreement-details-title" className="text-lg font-bold text-[#06201c]">{selected.title || "Agreement details"}</h2>
              <p className="mt-1 text-sm text-[#52736a]">Status: {formatEnterpriseAgreementStatus(selected.status)}</p>
            </div>
            <button type="button" onClick={() => setSelected(null)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#52736a]">Close</button>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Agreement ID</dt><dd className="mt-1"><ShortId value={selected.id} /></dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Supersedes</dt><dd className="mt-1">{selected.supersedes_id ? <ShortId value={selected.supersedes_id} /> : "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Version</dt><dd className="mt-1">{selected.version ?? "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Content hash</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{selected.content_hash || "Not issued"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">PDF hash</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{selected.pdf_hash || "Not issued"}</dd></div>
          </dl>
          <div className="mt-4">
            <h3 className="text-sm font-bold text-[#06201c]">Terms</h3>
            <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3 text-sm text-[#31594d]">{selected.terms || "No terms provided."}</pre>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <AgreementTermsSection title="Commission terms" value={selected.commission_terms} />
            <AgreementTermsSection title="Settlement terms" value={selected.settlement_terms} />
          </div>

          {selected.status === "issued" ? (
            <div className="mt-5 rounded-xl border border-[#edf3f0] p-4">
              <h3 className="text-sm font-bold text-[#06201c]">Counter-sign agreement</h3>
              <p className="mt-1 text-xs text-[#52736a]">Review the issued agreement and verify its backend content hash before signing.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-semibold text-[#31594d] sm:col-span-2">Content hash
                  <input value={selected.content_hash ?? ""} readOnly aria-readonly="true" aria-describedby="enterprise-agreement-content-hash-help" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f7faf8] px-3 font-mono text-xs font-normal" />
                  <span id="enterprise-agreement-content-hash-help" className="mt-1 block text-xs font-normal text-[#52736a]">Identifies the agreement contents; not the PDF hash.</span>
                </label>
                <label className="text-sm font-semibold text-[#31594d]">Signer name
                  <input value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Authorized signer full name" aria-describedby="enterprise-agreement-signer-help" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal placeholder:text-[#52736a]" />
                  <span id="enterprise-agreement-signer-help" className="mt-1 block text-xs font-normal text-[#52736a]">Enter the full name of the authorized signer.</span>
                </label>
                <div className="mt-7">
                  <label htmlFor="enterprise-agreement-accept-terms" className="flex items-center gap-2 text-sm text-[#31594d]"><input id="enterprise-agreement-accept-terms" aria-describedby="enterprise-agreement-accept-help" type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} /> I accept the agreement terms</label>
                  <p id="enterprise-agreement-accept-help" className="mt-1 text-xs text-[#52736a]">Confirm after reviewing the terms and content hash.</p>
                </div>
              </div>
              {formError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{formError}</p> : null}
              <button type="button" disabled={signMutation.isPending || !selected.content_hash} onClick={() => { const v = validateAgreementSignInput({ contentHash: selected.content_hash ?? "", signerName, acceptTerms }); if ("error" in v) { setFormError(v.error); return; } setFormError(null); setConfirmationOpen(true); }} className="mt-4 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{signMutation.isPending ? "Signing..." : "Sign agreement"}</button>
            </div>
          ) : <p className="mt-4 text-sm text-[#52736a]" role="status">Signing is available only when an agreement has been issued.</p>}
        </section>
      ) : null}
      {selected ? (
        <ConfirmationDialog
          open={confirmationOpen}
          title="Counter-sign this agreement?"
          description={`Confirm that you accept the legal terms for "${selected.title || "this agreement"}" using signer ${signerName.trim()}. This creates a binding counter-signature record.`}
          confirmLabel="Confirm counter-sign"
          pending={signMutation.isPending}
          error={signMutation.isError ? getError(signMutation.error, "Agreement could not be signed.") : null}
          onCancel={() => setConfirmationOpen(false)}
          onConfirm={() => signMutation.mutate(selected.id)}
        />
      ) : null}
    </main>
  );
}
