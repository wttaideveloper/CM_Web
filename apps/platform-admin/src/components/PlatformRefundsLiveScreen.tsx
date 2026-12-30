"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { ConfirmationDialog, DateCell, MoneyCell, ShortId } from "@ihp/ui";

import { completeRefundManually, decideRefund, downloadInvoicePdf, getRefund, listRefunds, retryRefund, type RefundResponse } from "@ihp/commerce";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";

import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { buildRefundListParams, getRefundPagination, refundFiltersFromQuery, type RefundListFilters } from "./platform-refunds-live";
import { formatLabel } from "./PlatformTransactionDetailsParts";

const PAGE_SIZE = 20;
const initialFilters: RefundListFilters = { status: "", paymentId: "", tenantId: "", overdue: "all", from: "", to: "" };
const card = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm";

export default function PlatformRefundsLiveScreen() {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(() => refundFiltersFromQuery(searchParams));
  const [page, setPage] = useState(1);
  const [selectedRefundId, setSelectedRefundId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (selectedRefundId) detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedRefundId]);
  const tenantsQuery = usePlatformEnterpriseTenants();
  const enterpriseOptions = useMemo<SearchableSelectOption[]>(() => [
    { value: "", label: "All enterprises" },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ], [tenantsQuery.data]);
  const tenantNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tenant of tenantsQuery.data?.items ?? []) map[tenant.id] = tenant.name;
    return map;
  }, [tenantsQuery.data]);
  const params = useMemo(() => buildRefundListParams(filters, page, PAGE_SIZE), [filters, page]);
  const refundsQuery = useQuery({
    queryKey: ["platform-commerce", "refunds", params],
    queryFn: () => listRefunds(params, platformCommerceRequest),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });
  const updateFilter = (key: keyof RefundListFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return <div className="space-y-5" aria-labelledby="refund-management-page-title">
    <h2 id="refund-management-page-title" className="sr-only">Refund Management</h2>
    <section className={card} aria-labelledby="refund-filters-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div><h2 id="refund-filters-title" className="text-base font-bold text-[#06201c]">Filter refunds</h2><p className="mt-1 text-sm text-[#52736a]">Use payment, enterprise, status, overdue, or UTC date filters to narrow refund requests.</p></div>
        <button type="button" disabled={!Object.values(filters).some(Boolean)} onClick={() => { setFilters(initialFilters); setPage(1); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45">Reset filters</button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold text-[#31594d]">Payment ID<input value={filters.paymentId} onChange={(event) => updateFilter("paymentId", event.target.value)} placeholder="Enter a payment ID" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] placeholder:text-[#52736a]" /></label>
        <label className="text-sm font-semibold text-[#31594d]">Enterprise
          <SearchableSelectField value={filters.tenantId} options={enterpriseOptions} placeholder="Search enterprises" onChange={(value) => updateFilter("tenantId", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Status
          <SearchableSelectField value={filters.status} options={[{ value: "", label: "All statuses" }, ...["requested", "approved", "processing", "completed", "rejected", "failed"].map((status) => ({ value: status, label: formatLabel(status) }))]} placeholder="Search statuses" onChange={(value) => updateFilter("status", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Overdue<SearchableSelectField value={filters.overdue} options={[{ value: "all", label: "All refunds" }, { value: "true", label: "Overdue" }, { value: "false", label: "Not overdue" }]} placeholder="Search overdue status" onChange={(value) => updateFilter("overdue", value)} /></label>
        <label className="text-sm font-semibold text-[#31594d]">From (UTC date)<input type="date" value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" /></label>
        <label className="text-sm font-semibold text-[#31594d]">To (UTC date)<input type="date" value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" /></label>
      </div>
    </section>

    {refundsQuery.isPending && !refundsQuery.data ? <section className={`${card} space-y-2`} role="status" aria-live="polite">{[0,1,2,3].map((row) => <div key={row} className="h-12 animate-pulse rounded-lg bg-[#f4faf7]" />)}</section> : null}
    {refundsQuery.isError ? <RequestError error={refundsQuery.error} retry={() => void refundsQuery.refetch()} busy={refundsQuery.isFetching} label="Refund history" /> : null}
    {refundsQuery.data ? <RefundListTable data={refundsQuery.data} requestedPage={page} isFetching={refundsQuery.isFetching} tenantNames={tenantNames} onPage={setPage} onSelect={setSelectedRefundId} /> : null}
    <div ref={detailsRef} className="scroll-mt-24">
      {selectedRefundId ? <RefundDetailPanel refundId={selectedRefundId} onClose={() => setSelectedRefundId(null)} /> : <section className={card} aria-labelledby="refund-details-empty-title"><h2 id="refund-details-empty-title" className="text-lg font-bold text-[#06201c]">Refund details</h2><p className="mt-1 text-sm text-[#52736a]">Select a refund to see its details.</p></section>}
    </div>
  </div>;
}

function RefundListTable({ data, requestedPage, isFetching, tenantNames, onPage, onSelect }: { data: Awaited<ReturnType<typeof listRefunds>>; requestedPage: number; isFetching: boolean; tenantNames: Record<string, string>; onPage: (page: number) => void; onSelect: (id: string) => void }) {
  const pagination = getRefundPagination(data, requestedPage, PAGE_SIZE);
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="refund-table-title" aria-busy={isFetching}>
    <div className="border-b border-[#edf3f0] p-5"><h2 id="refund-table-title" className="text-lg font-bold text-[#06201c]">Refund requests</h2><p className="mt-1 text-sm text-[#52736a]">Amounts and currencies are shown exactly as provided for each refund.</p>{isFetching ? <p className="mt-1 text-xs text-[#52736a]" role="status">Refreshing refund history...</p> : null}</div>
    <div className="overflow-x-auto"><table className="min-w-[1150px] w-full text-left text-sm"><caption className="sr-only">Backend refund records</caption><thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]"><tr><th className="px-5 py-3">Refund ID</th><th className="px-5 py-3">Payment ID</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Tenant ID</th><th className="px-5 py-3">Amount / currency</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Destination</th><th className="px-5 py-3">Requested</th><th className="px-5 py-3">Overdue</th><th className="px-5 py-3">Actions</th></tr></thead>
      <tbody>{data.items.length === 0 ? <tr><td colSpan={11} className="px-5 py-12 text-center"><p className="font-semibold text-[#06201c]">No refund records found</p><p className="mt-1 text-sm text-[#52736a]">No refunds match these filters. Change your filters or reset them to see other refunds.</p></td></tr> : data.items.map((refund) => <tr key={refund.id} className="border-b border-[#edf3f0] hover:bg-[#fbfdfc]"><td className="whitespace-nowrap px-4 py-3"><ShortId value={refund.id} /></td><td className="whitespace-nowrap px-4 py-3"><ShortId value={refund.payment_id} /></td><td className="px-4 py-3 text-[#06201c]">{refund.customer_name?.trim() || refund.customer_email?.trim() || (refund.customer_user_id ? <ShortId value={refund.customer_user_id} /> : "Not supplied")}</td><td className="whitespace-nowrap px-4 py-3 text-[#52736a]">{refund.tenant_id ? <span className="block"><span>{tenantNames[refund.tenant_id] ?? "Enterprise"}</span><span className="mt-0.5 block"><ShortId value={refund.tenant_id} /></span></span> : "Not supplied"}</td>      <td className="whitespace-nowrap px-4 py-3"><MoneyCell value={refund.amount} currency={refund.currency} /></td><td className="whitespace-nowrap px-4 py-3"><RefundStatus refund={refund} /></td><td className="whitespace-nowrap px-4 py-3">{formatLabel(refund.refund_type)}</td><td className="whitespace-nowrap px-4 py-3">{formatLabel(refund.destination)}</td><td className="whitespace-nowrap px-4 py-3 text-[#52736a]"><DateCell value={refund.created_at} /></td><td className="whitespace-nowrap px-4 py-3">{refund.is_overdue === undefined ? "—" : refund.is_overdue ? <span className="inline-flex rounded-full bg-[#fff1f0] px-2.5 py-0.5 text-xs font-bold text-[#b42318]">Yes</span> : <span className="inline-flex rounded-full bg-[#f1f5f3] px-2.5 py-0.5 text-xs font-bold text-[#52736a]">No</span>}</td><td className="whitespace-nowrap px-4 py-3"><button type="button" onClick={() => onSelect(refund.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">View details</button></td></tr>)}</tbody>
    </table></div>
    <div className="flex items-center justify-between border-t border-[#edf3f0] p-4 text-sm text-[#52736a]"><span>Page {pagination.page} of {pagination.pageCount} · {pagination.total} records</span><div className="flex gap-2"><button type="button" disabled={pagination.page <= 1 || isFetching} onClick={() => onPage(pagination.page - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">Previous</button><button type="button" disabled={pagination.page >= pagination.pageCount || isFetching} onClick={() => onPage(pagination.page + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">Next</button></div></div>
  </section>;
}

function RefundStatus({ refund }: { refund: RefundResponse }) {
  const normalized = (refund.status || "").toLowerCase();
  const tone = normalized === "approved" || normalized === "completed" || normalized === "succeeded"
    ? "bg-[#e8f6ee] text-[#167550]"
    : normalized === "rejected" || normalized === "failed" || normalized === "cancelled"
      ? "bg-[#fff1f0] text-[#b42318]"
      : "bg-[#fff8eb] text-[#9a5b00]";
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{refund.status_label || formatLabel(refund.status)}</span>;
}

function RefundDetailPanel({ refundId, onClose }: { refundId: string; onClose: () => void }) {
  const query = useQuery({ queryKey: ["platform-commerce", "refunds", "detail", refundId], queryFn: () => getRefund(refundId, platformCommerceRequest), enabled: Boolean(refundId), retry: false, staleTime: 30_000 });
  return <section className={card} role="region" aria-labelledby="refund-detail-title" aria-busy={query.isFetching}>
    <div className="flex items-start justify-between gap-3"><div><h2 id="refund-detail-title" className="text-lg font-bold text-[#06201c]">Refund details</h2><p className="mt-1 text-sm text-[#52736a]">Refund <ShortId value={refundId} /></p></div><button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#52736a]">Close</button></div>
    {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">Loading refund details...</p> : null}
    {query.isError ? <RequestError error={query.error} retry={() => void query.refetch()} busy={query.isFetching} label="Refund details" /> : null}
    {query.data ? <RefundDetail refund={query.data} /> : null}
  </section>;
}

function RefundDetail({ refund }: { refund: RefundResponse }) {
  const { t } = useTranslation("platform");
  const fields: readonly (readonly [string, string])[] = [
    ["Customer", refund.customer_name?.trim() || refund.customer_email?.trim() || refund.customer_user_id || "Not supplied"],
    ["Refund ID", refund.id], ["Original payment ID", refund.payment_id], ["Tenant", refund.tenant_id ?? "—"],
    ["Status", refund.status_label || refund.status], ["Refund type", refund.refund_type], ["Amount", refund.amount],
    ["Destination", refund.destination], ["Reason", refund.reason ?? "—"], ["Decision reason", refund.decision_reason ?? "—"],
    ["Tax refunded", refund.tax_refunded], ["Bank reference", refund.bank_reference ?? "—"], ["Gateway failure reason", refund.failure_reason ?? "—"],
    ...(isNonZeroDecimalString(refund.refunded_service_fee_amount) ? [[t("commerceRefunds.refundedServiceFee"), refund.refunded_service_fee_amount!] as const] : []),
    ["Credit note ID", refund.credit_note_id ?? "—"], ["Requested by role", refund.requested_by_role ?? "—"],
    ["Created at", refund.created_at], ["Decided at", refund.decided_at ?? "—"], ["Approved at", refund.approved_at ?? "—"],
    ["Completed at", refund.completed_at ?? "—"], ["SLA due at", refund.sla_due_at ?? "—"],
    ["Overdue", refund.is_overdue === undefined ? "—" : refund.is_overdue ? "Yes" : "No"], ["Escalated at", refund.escalated_at ?? "—"],
  ];
  return <>
    <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([label, value]) => <div key={label} className="min-w-0 rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{label === "Amount" || label === "Tax refunded" || label === t("commerceRefunds.refundedServiceFee") ? <MoneyCell value={label === "Amount" ? refund.amount : label === "Tax refunded" ? refund.tax_refunded : refund.refunded_service_fee_amount ?? null} currency={refund.currency} /> : label.includes("ID") || label === "Tenant" ? <ShortId value={value === "—" ? null : value} /> : label.endsWith(" at") && value !== "—" ? <DateCell value={value} /> : ["Status", "Refund type", "Destination", "Requested by role"].includes(label) ? formatLabel(value) : value}</dd></div>)}</dl>
    <RefundActionBar refund={refund} />
  </>;
}

function isNonZeroDecimalString(value: string | null | undefined): value is string {
  return value !== undefined && value !== null && /^-?\d+(?:\.\d+)?$/.test(value) && value.replace(/[-.]/g, "").split("").some((digit) => digit !== "0");
}

function RefundActionBar({ refund }: { refund: RefundResponse }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<"approve" | "reject" | "retry" | "complete" | null>(null);
  const invalidate = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["platform-commerce", "refunds"] }),
    queryClient.invalidateQueries({ queryKey: ["platform-commerce", "refunds", "detail", refund.id] }),
  ]);
  const approveMutation = useMutation({
    mutationFn: () => decideRefund(refund.id, { decision: "approve", note: note.trim() || undefined }, platformCommerceRequest),
    onSuccess: async () => { setConfirmation(null); setStatus("Approved"); await invalidate(); },
  });
  const rejectMutation = useMutation({
    mutationFn: () => decideRefund(refund.id, { decision: "reject", reason: reason.trim() }, platformCommerceRequest),
    onSuccess: async () => { setConfirmation(null); setStatus("Rejected"); await invalidate(); },
  });
  const retryMutation = useMutation({
    mutationFn: () => retryRefund(refund.id, platformCommerceRequest),
    onSuccess: async () => { setConfirmation(null); setStatus("Retried"); await invalidate(); },
  });
  const completeMutation = useMutation({
    mutationFn: () => completeRefundManually(refund.id, { bank_reference: bankReference.trim() }, platformCommerceRequest),
    onSuccess: async () => { setConfirmation(null); setStatus("Completed"); await invalidate(); },
  });
  const creditNoteMutation = useMutation({
    mutationFn: async () => {
      if (!refund.credit_note_id) throw new Error("Credit note is not available.");
      const blob = await downloadInvoicePdf(refund.credit_note_id, platformCommerceRequest);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `credit-note-${refund.credit_note_id}.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  const actions = refund.actions ?? [];
  const actionError = approveMutation.error ?? rejectMutation.error ?? retryMutation.error ?? completeMutation.error;
  return (
    <section className="mt-5 border-t border-[#d7e5df] pt-4" aria-labelledby="refund-actions-title">
      <h3 id="refund-actions-title" className="font-bold text-[#06201c]">Eligible actions</h3>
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
            <button type="button" disabled={rejectMutation.isPending || reason.trim().length < 1 || reason.trim().length > 500} onClick={() => setConfirmation("reject")} className="rounded-full bg-[#b42318] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{rejectMutation.isPending ? "Rejecting..." : "Reject Refund"}</button>
          </div>
        ) : null}
        {actions.includes("retry") ? (
          <button type="button" disabled={retryMutation.isPending} onClick={() => setConfirmation("retry")} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-bold text-[#1f6a58] disabled:opacity-60">{retryMutation.isPending ? "Retrying..." : "Retry Gateway Refund"}</button>
        ) : null}
        {actions.includes("download_credit_note") && refund.credit_note_id ? (
          <button type="button" disabled={creditNoteMutation.isPending} onClick={() => creditNoteMutation.mutate()} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-bold text-[#1f6a58] disabled:opacity-60">{creditNoteMutation.isPending ? "Downloading..." : "Download Credit Note"}</button>
        ) : null}
        {actions.includes("complete_manual") ? (
          <div className="flex flex-wrap items-center gap-2">
            <input value={bankReference} onChange={(e) => setBankReference(e.target.value)} minLength={3} maxLength={120} placeholder="Bank reference (3-120 chars)" className="h-9 rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <button type="button" disabled={completeMutation.isPending || bankReference.trim().length < 3 || bankReference.trim().length > 120} onClick={() => setConfirmation("complete")} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-bold text-[#1f6a58] disabled:opacity-60">{completeMutation.isPending ? "Completing..." : "Mark Completed Manually"}</button>
          </div>
        ) : null}
      </div>
      {actionError ? (
        <p className="mt-2 text-sm text-[#b42318]" role="alert">{actionError instanceof Error ? actionError.message : "The action failed. Please try again."}</p>
      ) : null}
      {creditNoteMutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{creditNoteMutation.error instanceof Error ? creditNoteMutation.error.message : "Credit note download failed."}</p> : null}
      <ConfirmationDialog
        open={confirmation !== null}
        title={confirmation === "approve" ? "Approve refund?" : confirmation === "reject" ? "Reject refund?" : confirmation === "retry" ? "Retry refund gateway?" : "Complete refund manually?"}
        description={confirmation === "approve"
          ? "Approve this refund and continue the configured refund workflow."
          : confirmation === "reject"
            ? `Reject this refund. Reason: "${reason.trim()}".`
            : confirmation === "retry"
              ? "Retry the gateway refund for this record."
              : `Mark this refund completed manually using bank reference "${bankReference.trim()}".`}
        confirmLabel={confirmation === "approve" ? "Confirm approval" : confirmation === "reject" ? "Confirm rejection" : confirmation === "retry" ? "Confirm retry" : "Confirm completion"}
        destructive={confirmation === "reject"}
        pending={approveMutation.isPending || rejectMutation.isPending || retryMutation.isPending || completeMutation.isPending}
        error={actionError instanceof Error ? actionError.message : null}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation === "approve") approveMutation.mutate();
          else if (confirmation === "reject") rejectMutation.mutate();
          else if (confirmation === "retry") retryMutation.mutate();
          else if (confirmation === "complete") completeMutation.mutate();
        }}
      />
    </section>
  );
}

function RequestError({ error, retry, busy, label }: { error: unknown; retry: () => void; busy: boolean; label: string }) {
  const message = error instanceof Error ? error.message : "Unable to load the backend response.";
  return <div className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4" role="alert"><p className="text-sm font-semibold text-[#b42318]">{label} could not be loaded: {message}</p><button type="button" onClick={retry} disabled={busy} className="mt-3 rounded-full border border-[#e7b8b2] px-3 py-1.5 text-xs font-semibold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Retrying..." : "Retry"}</button></div>;
}
