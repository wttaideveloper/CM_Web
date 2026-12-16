"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { useTranslation } from "react-i18next";

import { CommerceApiError, createInvoiceDebitNote, downloadInvoicePdf, emailInvoice, generateInvoice, getInvoice, listInvoices, type CommerceJsonValue, type CommerceRecord, type InvoiceResponse } from "@ihp/commerce";
import { DateCell, MoneyCell, ShortId } from "@ihp/ui";
import { ConfirmationDialog } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformInvoiceTemplateCard from "./PlatformInvoiceTemplateCard";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

import { buildInvoiceListParams, getInvoiceListDisplayValues, getInvoicePagination, invoiceDocumentTypeKey, invoiceErrorKey, invoiceListColumnKeys, type InvoiceListColumnKey, type InvoiceListFilters } from "./platform-invoices-live";

const PAGE_SIZE = 20;
const initialFilters: InvoiceListFilters = { search: "", paymentId: "", tenantId: "", documentType: "", from: "", to: "" };
const card = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm";

/** Renders backend-authoritative invoices, details, platform template and protected PDF downloads. */
export default function PlatformInvoicesLiveScreen() {
  const { t } = useTranslation("platform");
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (selectedInvoiceId) detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedInvoiceId]);
  const tenantsQuery = usePlatformEnterpriseTenants();
  const tenantOptions = useMemo<SearchableSelectOption[]>(() => [
    { value: "", label: "All enterprises" },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ], [tenantsQuery.data?.items]);
  const params = useMemo(() => buildInvoiceListParams(filters, page, PAGE_SIZE), [filters, page]);
  const invoicesQuery = useQuery({ queryKey: ["platform-commerce", "invoices", params], queryFn: () => listInvoices(params, platformCommerceRequest), placeholderData: keepPreviousData, retry: false, staleTime: 30_000 });
  const updateFilter = <K extends keyof InvoiceListFilters>(key: K, value: InvoiceListFilters[K]) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };

  return <div className="space-y-5" aria-labelledby="invoice-management-page-title">
    <h2 id="invoice-management-page-title" className="sr-only">{t("commerceInvoices.pageTitle")}</h2>
    <section className={card} aria-labelledby="invoice-filters-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 id="invoice-filters-title" className="text-base font-bold text-[#06201c]">{t("commerceInvoices.filtersTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceInvoices.filtersDescription")}</p></div><button type="button" disabled={!Object.values(filters).some(Boolean)} onClick={() => { setFilters(initialFilters); setPage(1); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45">{t("commerceInvoices.resetFilters")}</button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="platform-invoice-search" className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.searchInvoiceNumber")}</label>
          <input id="platform-invoice-search" type="search" value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} placeholder={t("commerceInvoices.searchInvoicePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] placeholder:text-[#52736a]" />
        </div>
        <div>
          <label htmlFor="platform-invoice-payment-id" className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.paymentId")}</label>
          <input id="platform-invoice-payment-id" value={filters.paymentId} onChange={(event) => updateFilter("paymentId", event.target.value)} placeholder={t("commerceInvoices.paymentIdPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] placeholder:text-[#52736a]" />
        </div>
        <div>
          <label className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.tenantId")}<SearchableSelectField value={filters.tenantId} options={tenantOptions} placeholder={t("commerceInvoices.searchEnterprise")} onChange={(value) => updateFilter("tenantId", value)} /></label>
        </div>
        <div>
          <label htmlFor="platform-invoice-document-type" className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.documentType")}</label>
          <select id="platform-invoice-document-type" value={filters.documentType} onChange={(event) => updateFilter("documentType", event.target.value as InvoiceListFilters["documentType"])} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"><option value="">{t("commerceInvoices.allDocumentTypes")}</option><option value="invoice">{t("commerceInvoices.invoice")}</option><option value="credit_note">{t("commerceInvoices.creditNote")}</option><option value="debit_note">{t("commerceInvoices.debitNote")}</option></select>
        </div>
        <div>
          <label htmlFor="platform-invoice-date-from" className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.fromUtc")}</label>
          <input id="platform-invoice-date-from" type="date" value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" />
        </div>
        <div>
          <label htmlFor="platform-invoice-date-to" className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.toUtc")}</label>
          <input id="platform-invoice-date-to" type="date" value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" />
        </div>
      </div>
      {filters.paymentId.trim() ? <InvoiceRecoveryAction paymentId={filters.paymentId.trim()} onCreated={setSelectedInvoiceId} /> : null}
    </section>
    {invoicesQuery.isPending && !invoicesQuery.data ? <section className={card} role="status" aria-live="polite">{t("commerceInvoices.loadingInvoices")}</section> : null}
    {invoicesQuery.isError ? <InvoiceError error={invoicesQuery.error} retry={() => void invoicesQuery.refetch()} busy={invoicesQuery.isFetching} label={t("commerceInvoices.invoiceListTitle")} /> : null}
    {invoicesQuery.data ? <InvoiceListTable data={invoicesQuery.data} requestedPage={page} busy={invoicesQuery.isFetching} onPage={setPage} onSelect={setSelectedInvoiceId} /> : null}
    <div ref={detailsRef} className="scroll-mt-24">
      {selectedInvoiceId ? <InvoiceDetailPanel invoiceId={selectedInvoiceId} onSelect={setSelectedInvoiceId} onClose={() => setSelectedInvoiceId(null)} /> : <section className={card} aria-labelledby="invoice-detail-empty-title"><h2 id="invoice-detail-empty-title" className="text-lg font-bold text-[#06201c]">{t("commerceInvoices.detailsTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceInvoices.selectInvoice")}</p></section>}
    </div>
    <PlatformInvoiceTemplateCard />
    <p className="text-xs leading-5 text-[#52736a]">{t("commerceInvoices.footer")}</p>
  </div>;
}

function InvoiceRecoveryAction({ paymentId, onCreated }: { paymentId: string; onCreated: (invoiceId: string) => void }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const mutation = useMutation({
    mutationFn: () => generateInvoice(paymentId, platformCommerceRequest),
    onSuccess: async (invoice) => {
      setConfirm(false);
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "invoices"] });
      onCreated(invoice.id);
    },
  });
  return <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#edf3f0] pt-4">
    <button type="button" disabled={mutation.isPending} onClick={() => { mutation.reset(); setConfirm(true); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-50">{mutation.isPending ? t("commerceInvoices.generatingInvoice") : t("commerceInvoices.recoverInvoice")}</button>
    <span className="text-xs text-[#52736a]">{t("commerceInvoices.recoverInvoiceHint")}</span>
    {mutation.isError ? <p role="alert" className="text-sm text-[#b42318]">{mutation.error instanceof Error ? mutation.error.message : t("commerceInvoices.invoiceActionFailed")}</p> : null}
    <ConfirmationDialog open={confirm} title={t("commerceInvoices.recoverInvoice")} description={t("commerceInvoices.recoverInvoiceConfirm", { paymentId })} confirmLabel={t("commerceInvoices.recoverInvoice")} cancelLabel={t("commerceInvoices.close")} pending={mutation.isPending} error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : t("commerceInvoices.invoiceActionFailed") : null} onCancel={() => setConfirm(false)} onConfirm={() => mutation.mutate()} />
  </div>;
}

function InvoiceListTable({ data, requestedPage, busy, onPage, onSelect }: { data: Awaited<ReturnType<typeof listInvoices>>; requestedPage: number; busy: boolean; onPage: (page: number) => void; onSelect: (id: string) => void }) {
  const { t } = useTranslation("platform");
  const pagination = getInvoicePagination(data, requestedPage, PAGE_SIZE);
  const columnLabels: Record<InvoiceListColumnKey, string> = { number: t("commerceInvoices.number"), type: t("commerceInvoices.type"), total: t("commerceInvoices.totalCurrency"), status: t("commerceInvoices.status"), issued: t("commerceInvoices.issued") };
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="invoice-table-title" aria-busy={busy}>
    <div className="border-b border-[#edf3f0] p-5"><h2 id="invoice-table-title" className="text-lg font-bold text-[#06201c]">{t("commerceInvoices.invoiceListTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceInvoices.invoiceListDescription")}</p>{busy ? <p className="mt-1 text-xs text-[#52736a]" role="status">{t("commerceInvoices.refreshingInvoices")}</p> : null}</div>
    <div className="overflow-x-auto"><table className="min-w-[720px] w-full text-left text-sm"><caption className="sr-only">{t("commerceInvoices.invoiceTableCaption")}</caption><thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-sm font-semibold text-[#31594d]"><tr>{invoiceListColumnKeys.map((column) => <th key={column} scope="col" className="px-4 py-3">{columnLabels[column]}</th>)}<th scope="col" className="px-4 py-3">{t("commerceInvoices.action")}</th></tr></thead>
      <tbody>{data.items.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center"><p className="font-semibold text-[#06201c]">{t("commerceInvoices.noInvoices")}</p><p className="mt-1 text-sm text-[#52736a]">{t("commerceInvoices.noInvoicesDescription")}</p></td></tr> : data.items.map((invoice) => { const values = getInvoiceListDisplayValues(invoice); const typeKey = invoiceDocumentTypeKey(invoice.doc_type); return <tr key={invoice.id} className="border-b border-[#edf3f0]">{invoiceListColumnKeys.map((column) => <td key={column} className="px-4 py-3">{column === "number" ? <span className="font-semibold text-[#06201c]">{values[column]}</span> : column === "type" && typeKey ? t(`commerceInvoices.${typeKey}`) : column === "issued" ? <DateCell value={invoice.issued_at} /> : values[column]}</td>)}<td className="px-4 py-3"><button type="button" onClick={() => onSelect(invoice.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]">{t("commerceInvoices.viewDetails")}</button></td></tr>; })}</tbody>
    </table></div>
    <div className="flex items-center justify-between border-t border-[#edf3f0] p-4 text-sm text-[#52736a]"><span>{t("commerceInvoices.pageRecords", { page: pagination.page, pages: pagination.pageCount, count: pagination.total })}</span><div className="flex gap-2"><button type="button" disabled={pagination.page <= 1 || busy} onClick={() => onPage(pagination.page - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">{t("commerceInvoices.previous")}</button><button type="button" disabled={pagination.page >= pagination.pageCount || busy} onClick={() => onPage(pagination.page + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">{t("commerceInvoices.next")}</button></div></div>
  </section>;
}

function InvoiceDetailPanel({ invoiceId, onSelect, onClose }: { invoiceId: string; onSelect: (invoiceId: string) => void; onClose: () => void }) {
  const { t } = useTranslation("platform");
  const query = useQuery({ queryKey: ["platform-commerce", "invoices", "detail", invoiceId], queryFn: () => getInvoice(invoiceId, platformCommerceRequest), retry: false, staleTime: 30_000 });
  return <section className={card} role="region" aria-labelledby="invoice-detail-title" aria-busy={query.isFetching}><div className="flex items-start justify-between gap-3"><div><h2 id="invoice-detail-title" className="text-lg font-bold text-[#06201c]">{t("commerceInvoices.detailsTitle")}</h2><p className="mt-1 break-all text-sm text-[#52736a]">{t("commerceInvoices.invoicePrefix", { id: invoiceId })}</p></div><button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#52736a]">{t("commerceInvoices.close")}</button></div>
    {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("commerceInvoices.loadingDetails")}</p> : null}{query.isError ? <InvoiceError error={query.error} retry={() => void query.refetch()} busy={query.isFetching} label={t("commerceInvoices.detailsTitle")} /> : null}{query.data ? <InvoiceDetail invoice={query.data} onSelect={onSelect} /> : null}
  </section>;
}

function InvoiceDetail({ invoice, onSelect }: { invoice: InvoiceResponse; onSelect: (invoiceId: string) => void }) {
  const { t } = useTranslation("platform");
  const missing = t("commerceInvoices.notSupplied");
  const typeKey = invoiceDocumentTypeKey(invoice.doc_type);
  const documentType = typeKey ? t(`commerceInvoices.${typeKey}`) : invoice.doc_type;
  const values: readonly [string, string, string?][] = [
    ["Customer", invoice.customer_name?.trim() || invoice.customer_email?.trim() || invoice.customer_user_id || missing],
    [t("commerceInvoices.documentNumber"), invoice.number],
    [t("commerceInvoices.type"), documentType],
    [t("commerceInvoices.status"), invoice.status],
    [t("commerceInvoices.id"), invoice.id],
    [t("commerceInvoices.tenantIdLabel"), invoice.tenant_id ?? missing],
    [t("commerceInvoices.customerUserId"), invoice.customer_user_id ?? missing],
    [t("commerceInvoices.paymentId"), invoice.payment_id],
    [t("commerceInvoices.refundId"), invoice.refund_id ?? missing],
    [t("commerceInvoices.parentInvoiceId"), invoice.parent_invoice_id ?? missing],
    [t("commerceInvoices.currency"), invoice.currency],
    [t("commerceInvoices.itemCurrency"), invoice.item_currency],
    [t("commerceInvoices.exchangeRate"), invoice.exchange_rate],
    [t("commerceInvoices.baseCurrency"), invoice.base_currency],
    [t("commerceInvoices.baseRate"), invoice.base_rate],
    [t("commerceInvoices.baseTotal"), invoice.base_total, invoice.base_currency],
    [t("commerceInvoices.subtotal"), invoice.subtotal, invoice.currency],
    [t("commerceInvoices.taxTotal"), invoice.tax_total, invoice.currency],
    [t("commerceInvoices.total"), invoice.total, invoice.currency],
    [t("commerceInvoices.issuedAt"), invoice.issued_at],
    [t("commerceInvoices.emailedAt"), invoice.emailed_at ?? missing],
    [t("commerceInvoices.emailCount"), invoice.email_count === undefined ? missing : String(invoice.email_count)],
    [t("commerceInvoices.notes"), invoice.notes ?? missing],
    [t("commerceInvoices.reason"), invoice.reason ?? missing],
    [t("commerceInvoices.discounts"), t("commerceInvoices.discountsNotSupplied")],
  ];
  return <>
    <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{values.map(([label, value, currency]) => <div key={label} className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{isInvoiceIdentifierLabel(label)
      ? <ShortId value={value === missing ? null : value} />
      : currency !== undefined
        ? <MoneyCell value={value} currency={currency} />
        : label === t("commerceInvoices.issuedAt") || label === t("commerceInvoices.emailedAt") && value !== missing
          ? <DateCell value={value} />
          : value}</dd></div>)}</dl>
    {invoice.doc_type === "invoice" ? <InvoiceActions invoiceId={invoice.id} /> : null}
    <OpaqueInvoiceRecord title={t("commerceInvoices.billingDetails")} record={invoice.billing} /><OpaqueInvoiceRecord title={t("commerceInvoices.sellerDetails")} record={invoice.supplier} />
    <InvoiceLines lines={invoice.lines ?? []} currency={invoice.currency} /><InvoiceTaxBreakdown rows={invoice.tax_breakdown ?? []} currency={invoice.currency} /><InvoiceTaxSnapshot invoice={invoice} />
    <div className="mt-5 border-t border-[#d7e5df] pt-4"><h3 className="font-bold text-[#06201c]">{t("commerceInvoices.invoiceActions")}</h3><p className="mt-1 text-sm text-[#52736a]">{t("commerceInvoices.pdfDescription")}</p><InvoicePdfButton invoiceId={invoice.id} />{invoice.doc_type === "invoice" ? <div className="mt-3"><InvoiceDebitNoteAction invoice={invoice} onCreated={onSelect} /></div> : null}</div>
  </>;
}

/** Checks whether an invoice detail label represents an identifier that should be shortened. */
function isInvoiceIdentifierLabel(label: string): boolean {
  return label === "Customer" ? false : /\b(ID|Id)\b/i.test(label) || /payment|refund|invoice|tenant/i.test(label);
}

function invoiceSnapshotValue(snapshot: CommerceRecord | null | undefined, key: string): string {
  const value = snapshot?.[key];
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : "—";
}

function InvoiceTaxSnapshot({ invoice }: { invoice: InvoiceResponse }) {
  if (!invoice.tax_snapshot) return null;
  return <section className="mt-5" aria-labelledby="invoice-tax-snapshot-title"><h3 id="invoice-tax-snapshot-title" className="text-base font-bold text-[#06201c]">Tax snapshot</h3><dl className="mt-2 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Provider</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{invoiceSnapshotValue(invoice.tax_snapshot, "provider")}</dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Calculation ID</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{invoiceSnapshotValue(invoice.tax_snapshot, "calculation_id")}</dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Tax source</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{invoice.tax_source ?? invoiceSnapshotValue(invoice.tax_snapshot, "tax_source")}</dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Fallback policy</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{invoiceSnapshotValue(invoice.tax_snapshot, "fallback_policy")}</dd></div><div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Tax reversal ID</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{invoice.tax_reversal_id ?? "—"}</dd></div></dl></section>;
}

function InvoiceActions({ invoiceId }: { invoiceId: string }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const emailMutation = useMutation({
    mutationFn: () => emailInvoice(invoiceId, platformCommerceRequest),
    onMutate: () => setEmailStatus(null),
    onSuccess: async () => {
      setEmailStatus("Sent");
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "invoices"] });
    },
  });
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <button type="button" disabled={emailMutation.isPending} onClick={() => emailMutation.mutate()} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{emailMutation.isPending ? t("commerceInvoices.sendingInvoice") : (emailStatus === "Sent" ? t("commerceInvoices.emailSent") : t("commerceInvoices.emailInvoice"))}</button>
      {emailMutation.isError ? <p className="text-sm text-[#b42318]" role="alert">{t("commerceInvoices.emailActionFailed")}</p> : null}
    </div>
  );
}

/** Creates a backend-validated debit note for an original invoice. */
function InvoiceDebitNoteAction({ invoice, onCreated }: { invoice: InvoiceResponse; onCreated: (invoiceId: string) => void }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [subtotal, setSubtotal] = useState("");
  const [taxAmount, setTaxAmount] = useState("0");
  const [reason, setReason] = useState("");
  const [confirmDebit, setConfirmDebit] = useState(false);
  const invalidAmount = (value: string) => !/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(value) || Number(value) < 0;
  const valid = !invalidAmount(subtotal) && Number(subtotal) > 0 && !invalidAmount(taxAmount) && reason.trim().length >= 3 && reason.trim().length <= 255;
  const mutation = useMutation({
    mutationFn: () => createInvoiceDebitNote(invoice.id, { subtotal, tax_amount: taxAmount, reason: reason.trim() }, platformCommerceRequest),
    onSuccess: async (created) => {
      setConfirmDebit(false);
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "invoices"] });
      onCreated(created.id);
    },
  });
  return (
    <div>
      <p className="mb-2 text-xs text-[#52736a]">{t("commerceInvoices.debitNoteCurrencyHint", { currency: invoice.currency })} {t("commerceInvoices.debitNoteValidationHint")}</p>
      <form className="grid gap-3 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); if (valid) setConfirmDebit(true); }}>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.subtotal")} ({invoice.currency})<input required inputMode="decimal" value={subtotal} onChange={(event) => setSubtotal(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceInvoices.tax")} ({invoice.currency})<input required inputMode="decimal" value={taxAmount} onChange={(event) => setTaxAmount(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
        <label className="text-sm font-semibold text-[#31594d] sm:col-span-3">{t("commerceInvoices.reason")}<textarea required minLength={3} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7e5df] px-3 py-2 font-normal" rows={2} /></label>
        <button type="submit" disabled={!valid || mutation.isPending} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-50">{t("commerceInvoices.createDebitNote")}</button>
      </form>
      {mutation.isError ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{mutation.error instanceof Error ? mutation.error.message : t("commerceInvoices.invoiceActionFailed")}</p> : null}
      <ConfirmationDialog
        open={confirmDebit}
        title={t("commerceInvoices.confirmDebitNote")}
        description={t("commerceInvoices.confirmDebitNoteDescription", { subtotal, tax: taxAmount, currency: invoice.currency, number: invoice.number })}
        confirmLabel={t("commerceInvoices.createDebitNote")}
        cancelLabel={t("commerceInvoices.close")}
        pending={mutation.isPending}
        error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : t("commerceInvoices.invoiceActionFailed") : null}
        onCancel={() => setConfirmDebit(false)}
        onConfirm={() => mutation.mutate()}
      />
    </div>
  );
}

function InvoiceLines({ lines, currency }: { lines: NonNullable<InvoiceResponse["lines"]>; currency: string }) {
  const { t } = useTranslation("platform");
  return <section className="mt-5" aria-labelledby="invoice-lines-title"><h3 id="invoice-lines-title" className="text-base font-bold text-[#06201c]">{t("commerceInvoices.lineItems")}</h3>{lines.length ? <div className="mt-2 overflow-x-auto rounded-xl border border-[#edf3f0]"><table className="min-w-[700px] w-full text-left text-sm"><caption className="sr-only">{t("commerceInvoices.lineItemsCaption")}</caption><thead className="bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]"><tr><th className="px-3 py-2">{t("commerceInvoices.description")}</th><th className="px-3 py-2">{t("commerceInvoices.category")}</th><th className="px-3 py-2">{t("commerceInvoices.quantity")}</th><th className="px-3 py-2">{t("commerceInvoices.unitPrice")}</th><th className="px-3 py-2">{t("commerceInvoices.net")}</th><th className="px-3 py-2">{t("commerceInvoices.tax")}</th><th className="px-3 py-2">{t("commerceInvoices.gross")}</th></tr></thead><tbody>{lines.map((line, index) => <tr key={`${line.description}-${index}`} className="border-t border-[#edf3f0]"><td className="px-3 py-2">{line.description}</td><td className="px-3 py-2">{line.category ?? t("commerceInvoices.notSupplied")}</td><td className="px-3 py-2">{line.quantity ?? t("commerceInvoices.notSupplied")}</td><td className="px-3 py-2"><MoneyCell value={line.unit_price} currency={currency} /></td><td className="px-3 py-2"><MoneyCell value={line.net} currency={currency} /></td><td className="px-3 py-2"><MoneyCell value={line.tax} currency={currency} /></td><td className="px-3 py-2"><MoneyCell value={line.gross} currency={currency} /></td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-[#52736a]">{t("commerceInvoices.noLineItems")}</p>}</section>;
}

function InvoiceTaxBreakdown({ rows, currency }: { rows: NonNullable<InvoiceResponse["tax_breakdown"]>; currency: string }) {
  const { t } = useTranslation("platform");
  return <section className="mt-5" aria-labelledby="invoice-tax-title"><h3 id="invoice-tax-title" className="text-base font-bold text-[#06201c]">{t("commerceInvoices.taxBreakdown")}</h3>{rows.length ? <div className="mt-2 overflow-x-auto rounded-xl border border-[#edf3f0]"><table className="min-w-[600px] w-full text-left text-sm"><caption className="sr-only">{t("commerceInvoices.taxBreakdownCaption")}</caption><thead className="bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]"><tr><th className="px-3 py-2">{t("commerceInvoices.name")}</th><th className="px-3 py-2">{t("commerceInvoices.taxType")}</th><th className="px-3 py-2">{t("commerceInvoices.rate")}</th><th className="px-3 py-2">{t("commerceInvoices.taxableAmount")}</th><th className="px-3 py-2">{t("commerceInvoices.taxAmount")}</th></tr></thead><tbody>{rows.map((row, index) => <tr key={`${row.name}-${index}`} className="border-t border-[#edf3f0]"><td className="px-3 py-2">{row.name}</td><td className="px-3 py-2">{row.tax_type ?? t("commerceInvoices.notSupplied")}</td><td className="px-3 py-2">{row.rate}</td><td className="px-3 py-2"><MoneyCell value={row.taxable_amount} currency={currency} /></td><td className="px-3 py-2"><MoneyCell value={row.tax_amount} currency={currency} /></td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-[#52736a]">{t("commerceInvoices.noTaxBreakdown")}</p>}</section>;
}

/** Formats unconstrained invoice address/contact values as readable text. */
function formatOpaqueInvoiceValue(value: CommerceJsonValue, fallback: string): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map((item) => formatOpaqueInvoiceValue(item, fallback)).join(", ");
  if (value && typeof value === "object") {
    return Object.entries(value).map(([key, entry]) => `${key.replace(/_/g, " ")}: ${formatOpaqueInvoiceValue(entry, fallback)}`).join("; ");
  }
  return fallback;
}

function OpaqueInvoiceRecord({ title, record }: { title: string; record?: CommerceRecord | null }) {
  const { t } = useTranslation("platform");
  const entries = record ? Object.entries(record) : [];
  return (
    <section className="mt-5" aria-label={title}>
      <h3 className="text-base font-bold text-[#06201c]">{title}</h3>
      {entries.length ? (
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          {entries.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-[#edf3f0] bg-white p-3">
              <dt className="text-xs font-bold uppercase text-[#52736a]">{key.replace(/_/g, " ")}</dt>
              <dd className="mt-1 break-words text-sm text-[#31594d]">{formatOpaqueInvoiceValue(value, t("commerceInvoices.notSupplied"))}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-1 text-sm text-[#52736a]">{t("commerceInvoices.notSuppliedPeriod")}</p>}
    </section>
  );
}

function InvoicePdfButton({ invoiceId }: { invoiceId: string }) {
  const { t } = useTranslation("platform");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const blob = await downloadInvoicePdf(invoiceId, platformCommerceRequest);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `invoice-${invoiceId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (downloadError) {
      setError(t(`commerceInvoices.${invoiceErrorKey(downloadError instanceof CommerceApiError ? downloadError.status : undefined)}`));
    } finally {
      setBusy(false);
    }
  };
  return <div className="mt-3"><button type="button" onClick={() => void download()} disabled={busy} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60">{busy ? t("commerceInvoices.downloading") : t("commerceInvoices.downloadPdf")}</button>{error ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{error}</p> : null}</div>;
}

function InvoiceError({ error, retry, busy, label }: { error: unknown; retry: () => void; busy: boolean; label: string }) {
  const { t } = useTranslation("platform");
  const status = error instanceof CommerceApiError ? error.status : undefined;
  return <div className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4" role="alert"><p className="text-sm font-semibold text-[#b42318]">{t("commerceInvoices.couldNotLoad", { label })}</p><p className="mt-1 text-sm text-[#7f2922]">{t(`commerceInvoices.${invoiceErrorKey(status)}`)}</p><button type="button" onClick={retry} disabled={busy} className="mt-3 rounded-full border border-[#e7b8b2] px-3 py-1.5 text-xs font-semibold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-60">{busy ? t("commerceInvoices.retrying") : t("commerceInvoices.retry")}</button></div>;
}
