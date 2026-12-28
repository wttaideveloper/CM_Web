"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CommerceApiError, createInvoiceDebitNote, downloadInvoicePdf, emailInvoice, getInvoice, type InvoiceResponse } from "@ihp/commerce";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, ShortId } from "@ihp/ui";
import { useState } from "react";

import { assertEnterpriseInvoiceTenant, enterpriseFinanceAmount, enterpriseFinanceDate, enterpriseRefundsInvoicesQueryKeys } from "@/lib/enterprise-refunds-invoices";
import { formatInvoiceSnapshotFields } from "@/lib/enterprise-invoice-details";
import EnterpriseCustomerDisplay from "./EnterpriseCustomerDisplay";
import { FinanceRecordError } from "./EnterpriseFinanceRecordStates";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;

/** Shows one immutable invoice and downloads its PDF via the authenticated Enterprise BFF. */
export default function EnterpriseInvoiceDetailsPanel({ accountId, tenantId, enterpriseId, invoiceId, onSelect, onClose }: { accountId: string; tenantId: string; enterpriseId: string; invoiceId: string; onSelect: (invoiceId: string) => void; onClose: () => void }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const queryKeys = enterpriseRefundsInvoicesQueryKeys(accountId, tenantId, enterpriseId);
  const query = useQuery({
    queryKey: queryKeys.invoice(invoiceId),
    queryFn: async () => assertEnterpriseInvoiceTenant(await getInvoice(invoiceId, REQUEST_OPTIONS), tenantId),
    staleTime: 15_000,
    retry: (count, error) => !(error instanceof CommerceApiError && [401, 403, 404, 422].includes(error.status)) && count < 1,
  });
  const download = useMutation({
    mutationFn: () => downloadInvoicePdf(invoiceId, REQUEST_OPTIONS),
    onSuccess: (blob) => saveInvoicePdf(blob, invoiceId),
  });
  const email = useMutation({
    mutationFn: () => emailInvoice(invoiceId, REQUEST_OPTIONS),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-commerce", accountId, tenantId, enterpriseId, "invoices"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.invoice(invoiceId) }),
      ]);
    },
  });
  return <aside className="space-y-4 rounded-2xl border border-[#d7e5df] bg-white p-4 shadow-sm sm:p-6" aria-labelledby="enterprise-invoice-details-heading">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="enterprise-invoice-details-heading" className="text-lg font-bold text-[#06201c]">{t("invoiceDetails")}</h2><p className="mt-1 break-all font-mono text-xs text-[#52736a]">{invoiceId}</p></div><button type="button" onClick={onClose} className="rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold">{t("closeDetails")}</button></header>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={download.isPending} onClick={() => download.mutate()} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{download.isPending ? t("downloading") : t("downloadPdf")}</button>
      {query.data?.doc_type === "invoice" ? <button type="button" disabled={email.isPending} onClick={() => email.mutate()} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-50">{email.isPending ? t("sendingInvoice") : email.isSuccess ? t("invoiceSent") : t("emailInvoice")}</button> : null}
    </div>
    {download.isError ? <FinanceRecordError error={download.error} onRetry={() => download.mutate()} /> : null}
    {email.isError ? <FinanceRecordError error={email.error} onRetry={() => email.mutate()} /> : null}
    {query.isPending ? <p role="status" className="text-sm text-[#52736a]">{t("loading")}</p> : null}
    {query.isError ? <FinanceRecordError error={query.error} onRetry={() => void query.refetch()} /> : null}
    {query.data ? <InvoiceFields invoice={query.data} onSelect={onSelect} accountId={accountId} tenantId={tenantId} enterpriseId={enterpriseId} /> : null}
  </aside>;
}

function InvoiceFields({ invoice, onSelect, accountId, tenantId, enterpriseId }: { invoice: InvoiceResponse; onSelect: (invoiceId: string) => void; accountId: string; tenantId: string; enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const fields: readonly [string, string][] = [
    ["Customer", ""],
    [t("invoiceNumber"), invoice.number],
    [t("documentType"), invoice.doc_type],
    [t("status"), invoice.status],
    [t("paymentId"), invoice.payment_id],
    [t("refundId"), invoice.refund_id ?? t("noValue")],
    [t("parentInvoiceId"), invoice.parent_invoice_id ?? t("noValue")],
    [t("currency"), invoice.currency],
    [t("itemCurrency"), invoice.item_currency],
    [t("subtotal"), enterpriseFinanceAmount(invoice.subtotal, invoice.currency)],
    [t("taxTotal"), enterpriseFinanceAmount(invoice.tax_total, invoice.currency)],
    [t("total"), enterpriseFinanceAmount(invoice.total, invoice.currency)],
    [t("exchangeRate"), invoice.exchange_rate],
    [t("baseCurrency"), invoice.base_currency],
    [t("baseTotal"), enterpriseFinanceAmount(invoice.base_total, invoice.base_currency)],
    [t("issued"), enterpriseFinanceDate(invoice.issued_at)],
    [t("emailedAt"), invoice.emailed_at ? enterpriseFinanceDate(invoice.emailed_at) : t("noValue")],
    [t("emailCount"), invoice.email_count === undefined ? t("noValue") : String(invoice.email_count)],
    [t("notes"), invoice.notes ?? t("noValue")],
    [t("reason"), invoice.reason ?? t("noValue")],
  ];
  return <div className="space-y-5">
    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-[#06201c]">{label === "Customer" ? <EnterpriseCustomerDisplay record={invoice} fallback={t("noValue")} /> : label === t("paymentId") ? <ShortId value={invoice.payment_id} /> : value}</dd></div>)}</dl>
    {invoice.lines?.length ? <section aria-labelledby="enterprise-invoice-lines-heading"><h3 id="enterprise-invoice-lines-heading" className="font-bold text-[#06201c]">{t("lineItems")}</h3><div className="mt-2 overflow-x-auto"><table className="min-w-[650px] w-full text-left text-xs"><thead><tr>{[t("description"), t("quantity"), t("unitPrice"), t("net"), t("tax"), t("gross")].map((label) => <th key={label} scope="col" className="border-b border-[#e1ebe6] px-2 py-2">{label}</th>)}</tr></thead><tbody>{invoice.lines.map((line, index) => <tr key={`${line.description}-${index}`} className="border-b border-[#edf3f0]"><td className="px-2 py-2">{line.description}</td><td className="px-2 py-2">{line.quantity ?? t("noValue")}</td><td className="px-2 py-2">{enterpriseFinanceAmount(line.unit_price, invoice.currency)}</td><td className="px-2 py-2">{enterpriseFinanceAmount(line.net, invoice.currency)}</td><td className="px-2 py-2">{enterpriseFinanceAmount(line.tax, invoice.currency)}</td><td className="px-2 py-2">{enterpriseFinanceAmount(line.gross, invoice.currency)}</td></tr>)}</tbody></table></div></section> : null}
    {invoice.tax_breakdown?.length ? <section aria-labelledby="enterprise-invoice-tax-heading"><h3 id="enterprise-invoice-tax-heading" className="font-bold text-[#06201c]">{t("taxBreakdown")}</h3><div className="mt-2 overflow-x-auto"><table className="min-w-[500px] w-full text-left text-xs"><thead><tr>{[t("taxType"), t("description"), t("rate"), t("taxableAmount"), t("taxAmount")].map((label) => <th key={label} scope="col" className="border-b border-[#e1ebe6] px-2 py-2">{label}</th>)}</tr></thead><tbody>{invoice.tax_breakdown.map((row, index) => <tr key={`${row.name}-${index}`} className="border-b border-[#edf3f0]"><td className="px-2 py-2">{row.tax_type ?? t("noValue")}</td><td className="px-2 py-2">{row.name}</td><td className="px-2 py-2">{row.rate}</td><td className="px-2 py-2">{enterpriseFinanceAmount(row.taxable_amount, invoice.currency)}</td><td className="px-2 py-2">{enterpriseFinanceAmount(row.tax_amount, invoice.currency)}</td></tr>)}</tbody></table></div></section> : null}
    {invoice.tax_snapshot ? <section aria-labelledby="enterprise-tax-snapshot-heading" className="mt-4"><h3 id="enterprise-tax-snapshot-heading" className="font-bold text-[#06201c]">Tax snapshot</h3><dl className="mt-2 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-semibold text-[#52736a]">Provider</dt><dd className="mt-1 text-sm text-[#31594d]">{String(invoice.tax_snapshot.provider ?? "—")}</dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-semibold text-[#52736a]">Calculation ID</dt><dd className="mt-1"><ShortId value={typeof invoice.tax_snapshot.calculation_id === "string" ? invoice.tax_snapshot.calculation_id : null} /></dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-semibold text-[#52736a]">Tax source</dt><dd className="mt-1 text-sm text-[#31594d]">{String(invoice.tax_source ?? invoice.tax_snapshot.tax_source ?? "—")}</dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-semibold text-[#52736a]">Tax reversal ID</dt><dd className="mt-1"><ShortId value={invoice.tax_reversal_id} /></dd></div></dl></section> : null}
    {invoice.billing ? <SnapshotRecord title={t("billingDetails")} record={invoice.billing} /> : null}
    {invoice.supplier ? <SnapshotRecord title={t("sellerDetails")} record={invoice.supplier} /> : null}
    {invoice.doc_type === "invoice" ? <DebitNoteForm invoice={invoice} accountId={accountId} tenantId={tenantId} enterpriseId={enterpriseId} onCreated={onSelect} /> : null}
  </div>;
}

function SnapshotRecord({ title, record }: { title: string; record: NonNullable<InvoiceResponse["billing"]> }) {
  const fields = formatInvoiceSnapshotFields(record);
  return <section className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
    <h3 className="font-bold text-[#06201c]">{title}</h3>
    {fields.length ? (
      <dl className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.label} className="min-w-0">
            <dt className="text-xs font-semibold text-[#52736a]">{field.label}</dt>
            <dd className="mt-1 break-words text-sm text-[#31594d]">{field.value}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <p className="mt-2 text-sm text-[#52736a]">No details were supplied.</p>
    )}
  </section>;
}

function DebitNoteForm({ invoice, accountId, tenantId, enterpriseId, onCreated }: { invoice: InvoiceResponse; accountId: string; tenantId: string; enterpriseId: string; onCreated: (invoiceId: string) => void }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const [subtotal, setSubtotal] = useState("");
  const [taxAmount, setTaxAmount] = useState("0");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const invalidAmount = (value: string) => !/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(value) || Number(value) < 0;
  const valid = !invalidAmount(subtotal) && Number(subtotal) > 0 && !invalidAmount(taxAmount) && reason.trim().length >= 3 && reason.trim().length <= 255;
  const mutation = useMutation({
    mutationFn: () => createInvoiceDebitNote(invoice.id, { subtotal, tax_amount: taxAmount, reason: reason.trim() }, REQUEST_OPTIONS),
    onSuccess: async (created) => {
      setConfirm(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-commerce", accountId, tenantId, enterpriseId, "invoices"] }),
        queryClient.invalidateQueries({ queryKey: enterpriseRefundsInvoicesQueryKeys(accountId, tenantId, enterpriseId).invoice(invoice.id) }),
      ]);
      onCreated(created.id);
    },
  });
  return <section className="mt-5 border-t border-[#d7e5df] pt-4">
    <h3 className="font-bold text-[#06201c]">{t("createDebitNote")}</h3>
    <p className="mt-1 text-xs text-[#52736a]">{t("debitNoteCurrencyHint", { currency: invoice.currency })}</p>
    <p className="mt-1 text-xs text-[#52736a]">{t("debitNoteValidationHint")}</p>
    <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); if (valid) setConfirm(true); }}>
      <label className="text-sm font-semibold text-[#31594d]">{t("subtotal")} ({invoice.currency})<input required inputMode="decimal" value={subtotal} onChange={(event) => setSubtotal(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
      <label className="text-sm font-semibold text-[#31594d]">{t("taxAmount")} ({invoice.currency})<input required inputMode="decimal" value={taxAmount} onChange={(event) => setTaxAmount(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
      <label className="text-sm font-semibold text-[#31594d] sm:col-span-3">{t("reason")}<textarea required minLength={3} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7e5df] px-3 py-2 font-normal" rows={2} /></label>
      <button type="submit" disabled={!valid || mutation.isPending} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{t("createDebitNote")}</button>
    </form>
    {mutation.isError ? <FinanceRecordError error={mutation.error} onRetry={() => mutation.mutate()} /> : null}
    <ConfirmationDialog open={confirm} title={t("confirmDebitNote")} description={t("confirmDebitNoteDescription", { subtotal, tax: taxAmount, currency: invoice.currency, number: invoice.number })} confirmLabel={t("createDebitNote")} cancelLabel={t("cancelEdit")} pending={mutation.isPending} error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : t("invoiceActionFailed") : null} onCancel={() => setConfirm(false)} onConfirm={() => mutation.mutate()} />
  </section>;
}

function saveInvoicePdf(blob: Blob, invoiceId: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `invoice-${invoiceId}.pdf`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}
