"use client";

import type { PaymentResponse } from "@ihp/commerce";
import { DateCell, ShortId } from "@ihp/ui";
import {
  getPaymentEnterpriseReference,
  getPaymentModule,
  getPaymentStatusLabel,
} from "./platform-transactions";
import {
  ErrorState,
  FilterBar,
  formatDateTime,
  formatPurchaseType,
  LoadingState,
  PAGE_SIZE,
  parsePage,
  StatusBadge,
} from "./PlatformTransactionsLiveFilters";

export {
  ErrorState,
  FilterBar,
  formatDateTime,
  formatPurchaseType,
  LoadingState,
  PAGE_SIZE,
  parsePage,
  StatusBadge,
};

export function TransactionTable({
  payments,
  page,
  pageSize,
  total,
  isFetching,
  tenantNames,
  onPageChange,
  onSelect,
}: {
  payments: readonly PaymentResponse[];
  page: number;
  pageSize: number;
  total: number;
  isFetching: boolean;
  tenantNames: Record<string, string>;
  onPageChange: (nextPage: number) => void;
  onSelect: (paymentId: string) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="transactions-table-title" aria-busy={isFetching}>
      <div className="border-b border-[#edf3f0] p-4 sm:p-5">
        <h2 id="transactions-table-title" className="text-lg font-bold text-[#06201c]">Transactions</h2>
        <p className="mt-1 text-sm text-[#52736a]">Backend-authoritative payment records. Completed amounts are read-only and remain separated by currency.</p>
        {isFetching ? <p className="mt-1 text-xs text-[#52736a]" role="status">Refreshing payment history...</p> : null}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <caption className="sr-only">Commerce transactions</caption>
          <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">
            <tr>
              <th className="px-4 py-3">Payment ID</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Enterprise</th>
              <th className="px-4 py-3">Purchase type</th>
              <th className="px-4 py-3">Original amount</th>
              <th className="px-4 py-3">Charged amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Gateway</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-5 py-12 text-center">
                  <p className="font-semibold text-[#06201c]">No payments found</p>
                  <p className="mt-1 text-sm text-[#52736a]">No payments matched these filters.</p>
                </td>
              </tr>
            ) : (
              payments.map((payment) => <PaymentRow key={payment.id} payment={payment} tenantNames={tenantNames} onSelect={onSelect} />)
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f0] p-4 text-sm text-[#52736a]">
        <span>Page {page} of {pageCount} · {total} records</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1 || isFetching} onClick={() => onPageChange(page - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">Previous</button>
          <button type="button" disabled={page >= pageCount || isFetching} onClick={() => onPageChange(page + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-45">Next</button>
        </div>
      </div>
    </section>
  );
}

export function PaymentRow({
  payment,
  tenantNames,
  onSelect,
}: {
  payment: PaymentResponse;
  tenantNames: Record<string, string>;
  onSelect: (paymentId: string) => void;
}) {
  const tenantRef = getPaymentEnterpriseReference(payment);
  const tenantName = tenantNames[tenantRef];
  const purchaseType = formatPurchaseType(getPaymentModule(payment));
  const customerName = payment.customer_name?.trim() || payment.user_name?.trim() || payment.buyer_name?.trim() || "Not supplied";
  const customerEmail = payment.customer_email?.trim() || payment.email?.trim();
  return (
    <tr className="border-b border-[#edf3f0] hover:bg-[#fbfdfc]">
      <td className="whitespace-nowrap px-4 py-3 text-[#31594d]"><ShortId value={payment.id} /></td>
      <td className="min-w-40 px-4 py-3 text-[#06201c]"><span className="block font-medium">{customerName}</span>{customerEmail ? <span className="mt-0.5 block text-xs text-[#52736a]">{customerEmail}</span> : null}</td>
      <td className="whitespace-nowrap px-4 py-3 text-[#52736a]">{tenantRef === "Not supplied" ? "Not supplied" : <span className="block"><span>{tenantName || "Enterprise"}</span><span className="mt-0.5 block"><ShortId value={tenantRef} /></span></span>}</td>
      <td className="whitespace-nowrap px-4 py-3">
        <span className="inline-flex items-center rounded-md bg-[#f1f5f3] px-2 py-0.5 text-xs font-semibold text-[#31594d]">
          {purchaseType}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-[#06201c]">{payment.total_amount} {payment.item_currency}</td>
      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-[#06201c]">{payment.charge_total} {payment.charge_currency}</td>
      <td className="whitespace-nowrap px-4 py-3"><StatusBadge status={payment.status} label={getPaymentStatusLabel(payment)} /></td>
      <td className="whitespace-nowrap px-4 py-3 capitalize text-[#31594d]">{payment.provider}</td>
      <td className="whitespace-nowrap px-4 py-3 text-[#52736a]"><DateCell value={payment.created_at} /></td>
      <td className="whitespace-nowrap px-4 py-3">
        <button type="button" onClick={() => onSelect(payment.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">
          View details
        </button>
      </td>
    </tr>
  );
}
