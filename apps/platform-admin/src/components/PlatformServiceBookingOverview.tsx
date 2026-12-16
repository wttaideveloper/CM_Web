"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  formatPlatformAdminBookingEnum,
  getPlatformAdminServiceBookingSummary,
  getPlatformAdminServiceBookings,
  PlatformServiceBookingApiError,
  type PlatformAdminBookingSource,
  type PlatformAdminDeliveryMode,
  type PlatformAdminPaymentStatus,
  type PlatformAdminRefundStatus,
  type PlatformAdminServiceBookingListItem,
  type PlatformAdminServiceBookingSummary,
  type PlatformAdminServiceBookingStage,
  type PlatformAdminServiceBookingStatus,
} from "../lib/platform-service-bookings";
import PlatformServiceBookingDetailsPanel from "./PlatformServiceBookingDetailsPanel";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const STATUSES: readonly PlatformAdminServiceBookingStatus[] = ["pending", "confirmed", "in_progress", "completed", "cancellation_requested", "cancelled", "no_show", "expired"];
const STAGES: readonly PlatformAdminServiceBookingStage[] = ["pending_payment", "legacy_pending_approval", "confirmed", "in_progress", "completed", "cancellation_requested", "cancelled", "no_show", "expired"];
const PAYMENTS: readonly PlatformAdminPaymentStatus[] = ["not_required", "unpaid", "paid", "refunded", "partially_refunded"];
const REFUNDS: readonly PlatformAdminRefundStatus[] = ["pending", "processing", "completed", "failed"];
const SOURCES: readonly PlatformAdminBookingSource[] = ["customer", "manual"];
const DELIVERY_MODES: readonly PlatformAdminDeliveryMode[] = ["in_person", "virtual", "hybrid"];

function formatAppointment(booking: PlatformAdminServiceBookingListItem): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: booking.timezone });
    return `${formatter.format(new Date(booking.starts_at))} – ${new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: booking.timezone }).format(new Date(booking.ends_at))}`;
  } catch {
    return `${booking.starts_at} – ${booking.ends_at}`;
  }
}

function formatAmount(booking: PlatformAdminServiceBookingListItem): string {
  if (!booking.currency) return String(booking.amount);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: booking.currency }).format(booking.amount);
  } catch {
    return `${booking.amount} ${booking.currency}`;
  }
}

function shorten(value: string): string {
  return value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
}

function displayCustomer(booking: PlatformAdminServiceBookingListItem): string {
  return booking.customer.name || booking.customer.email || booking.customer.phone || "Not provided";
}

function selectClass() {
  return "h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]";
}

function statusClass(value: string) {
  if (["confirmed", "completed"].includes(value)) return "bg-[#e8f6ee] text-[#16825b]";
  if (["cancelled", "expired", "no_show"].includes(value)) return "bg-[#fff1ef] text-[#a63b2b]";
  return "bg-[#fff7e5] text-[#805900]";
}

export default function PlatformServiceBookingOverview() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [enterpriseId, setEnterpriseId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [status, setStatus] = useState("");
  const [stage, setStage] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [refundStatus, setRefundStatus] = useState("");
  const [source, setSource] = useState("");
  const [deliveryMode, setDeliveryMode] = useState("");
  const [when, setWhen] = useState<"" | "upcoming" | "past" | "all">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const request = useMemo(() => ({
    q: debouncedSearch || undefined,
    enterprise_id: enterpriseId.trim() || undefined,
    service_id: serviceId.trim() || undefined,
    status: status || undefined,
    stage: (stage || undefined) as PlatformAdminServiceBookingStage | undefined,
    payment_status: (paymentStatus || undefined) as PlatformAdminPaymentStatus | undefined,
    refund_status: (refundStatus || undefined) as PlatformAdminRefundStatus | undefined,
    source: (source || undefined) as PlatformAdminBookingSource | undefined,
    delivery_mode: (deliveryMode || undefined) as PlatformAdminDeliveryMode | undefined,
    when: (when || undefined) as "upcoming" | "past" | "all" | undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    page,
    page_size: PAGE_SIZE,
  }), [dateFrom, dateTo, debouncedSearch, deliveryMode, enterpriseId, page, paymentStatus, refundStatus, serviceId, source, stage, status, when]);

  const query = useQuery({
    queryKey: ["platform-admin", "service-bookings", request],
    queryFn: ({ signal }) => getPlatformAdminServiceBookings(request, signal),
    staleTime: 15_000,
    retry: (failureCount, error) => !(error instanceof PlatformServiceBookingApiError && [400, 401, 403, 404].includes(error.status)) && failureCount < 1,
  });
  const summaryRequest = useMemo(() => ({
    enterprise_id: enterpriseId.trim() || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  }), [dateFrom, dateTo, enterpriseId]);
  const summaryQuery = useQuery({
    queryKey: ["platform-admin", "service-booking-summary", summaryRequest],
    queryFn: ({ signal }) => getPlatformAdminServiceBookingSummary(summaryRequest, signal),
    staleTime: 15_000,
    retry: (failureCount, error) => !(error instanceof PlatformServiceBookingApiError && [400, 401, 403, 404].includes(error.status)) && failureCount < 1,
  });
  const data = query.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const currentPage = data?.page ?? page;
  const hasFilters = Boolean(search.trim() || enterpriseId || serviceId || status || stage || paymentStatus || refundStatus || source || deliveryMode || when || dateFrom || dateTo);
  const summaryHasListOnlyFilters = Boolean(search.trim() || serviceId || status || stage || paymentStatus || refundStatus || source || deliveryMode || when);

  const resetFilters = () => {
    setSearch(""); setDebouncedSearch(""); setEnterpriseId(""); setServiceId(""); setStatus(""); setStage(""); setPaymentStatus(""); setRefundStatus(""); setSource(""); setDeliveryMode(""); setWhen(""); setDateFrom(""); setDateTo(""); setPage(1); setSelectedBookingId(null);
  };
  const updateFilter = <T extends string>(setter: (value: T) => void, value: T) => { setter(value); setPage(1); setSelectedBookingId(null); };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7f9d94]">Services</p>
        <h2 className="text-2xl font-bold text-[#06201c]">Service Booking Overview</h2>
        <p className="mt-1 text-sm text-[#52736a]">Monitor read-only Service Bookings across authorized Enterprise accounts.</p>
      </div>

      <SummarySection data={summaryQuery.data} isPending={summaryQuery.isPending} isError={summaryQuery.isError} onRetry={() => void summaryQuery.refetch()} hasListOnlyFilters={summaryHasListOnlyFilters} hasEnterpriseOrDateScope={Boolean(summaryRequest.enterprise_id || summaryRequest.date_from || summaryRequest.date_to)} />

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-label="Service Booking filters">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="sm:col-span-2 lg:col-span-2"><span className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Search</span><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); setSelectedBookingId(null); }} placeholder="Customer, reference, Service, provider or Enterprise" className={`${selectClass()} mt-1`} /></label>
          <label><span className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Enterprise ID</span><input value={enterpriseId} onChange={(event) => updateFilter(setEnterpriseId, event.target.value)} className={`${selectClass()} mt-1`} /></label>
          <label><span className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Service ID</span><input value={serviceId} onChange={(event) => updateFilter(setServiceId, event.target.value)} className={`${selectClass()} mt-1`} /></label>
          <FilterSelect label="Status" value={status} onChange={(value) => updateFilter(setStatus, value)} options={STATUSES} />
          <FilterSelect label="Stage" value={stage} onChange={(value) => updateFilter(setStage, value)} options={STAGES} />
          <FilterSelect label="Payment" value={paymentStatus} onChange={(value) => updateFilter(setPaymentStatus, value)} options={PAYMENTS} />
          <FilterSelect label="Refund" value={refundStatus} onChange={(value) => updateFilter(setRefundStatus, value)} options={REFUNDS} />
          <FilterSelect label="Source" value={source} onChange={(value) => updateFilter(setSource, value)} options={SOURCES} />
          <FilterSelect label="Delivery" value={deliveryMode} onChange={(value) => updateFilter(setDeliveryMode, value)} options={DELIVERY_MODES} />
          <FilterSelect label="When" value={when} onChange={(value) => updateFilter(setWhen, value as typeof when)} options={["upcoming", "past", "all"] as const} />
          <label><span className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Date from</span><input type="date" value={dateFrom} onChange={(event) => updateFilter(setDateFrom, event.target.value)} className={`${selectClass()} mt-1`} /></label>
          <label><span className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Date to</span><input type="date" value={dateTo} onChange={(event) => updateFilter(setDateTo, event.target.value)} className={`${selectClass()} mt-1`} /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7f9d94]">
          <span>{hasFilters ? "Backend filters are active." : "Filters are applied by the authorized backend."}</span>
          {hasFilters ? <button type="button" onClick={resetFilters} className="font-semibold text-[#1f6a58] underline underline-offset-2">Clear filters</button> : null}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="platform-service-bookings-title">
        <div className="flex flex-col gap-2 border-b border-[#edf3f0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h3 id="platform-service-bookings-title" className="text-base font-bold text-[#06201c]">All Service Bookings</h3>
          <span className="text-sm text-[#52736a]">{data ? `${data.total} bookings · Page ${currentPage} of ${totalPages}` : query.isError ? "Unable to load bookings" : "Loading bookings..."}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1580px] text-left text-sm" aria-busy={query.isFetching}>
            <thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.1em] text-[#7f9d94]"><tr>{["Booking reference", "Enterprise", "Service", "Customer", "Provider", "Appointment", "Status", "Stage", "Payment", "Amount", "Source", "Details"].map((label) => <th key={label} className="px-4 py-3 font-bold">{label}</th>)}</tr></thead>
            <tbody>
              {query.isPending ? <tr><td colSpan={12} className="px-5 py-14 text-center text-sm text-[#52736a]">Loading bookings...</td></tr> : null}
              {query.isError ? <tr><td colSpan={12} className="px-5 py-14 text-center"><div role="alert" className="mx-auto max-w-lg rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]">Bookings could not be loaded. No unverified records are shown.<button type="button" onClick={() => void query.refetch()} className="ml-3 font-semibold underline">Retry</button></div></td></tr> : null}
              {data && data.items.length === 0 ? <tr><td colSpan={12} className="px-5 py-14 text-center"><p className="font-bold text-[#06201c]">{hasFilters ? "No matching bookings" : "No bookings found"}</p><p className="mt-2 text-sm text-[#52736a]">{hasFilters ? "Try changing or clearing the filters." : "No Service Bookings were returned."}</p></td></tr> : null}
              {data?.items.map((booking) => <BookingRow key={booking.id} booking={booking} isSelected={selectedBookingId === booking.id} onSelect={() => setSelectedBookingId(booking.id)} />)}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[#edf3f0] px-5 py-3"><span role="status" className="text-sm text-[#52736a]">{query.isFetching && !query.isPending ? "Refreshing..." : ""}</span><div className="flex gap-2"><button type="button" disabled={!data || currentPage <= 1 || query.isFetching} onClick={() => { setSelectedBookingId(null); setPage((value) => Math.max(1, value - 1)); }} className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-40">Previous</button><button type="button" disabled={!data || currentPage >= totalPages || query.isFetching} onClick={() => { setSelectedBookingId(null); setPage((value) => value + 1); }} className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-40">Next</button></div></div>
      </section>
      {selectedBookingId ? <PlatformServiceBookingDetailsPanel bookingId={selectedBookingId} onClearSelection={() => setSelectedBookingId(null)} /> : null}
      <p className="text-xs text-[#7f9d94]">This overview is read-only. Meeting links and credentials remain hidden. Summary cards use only their supported Enterprise/date filters.</p>
    </div>
  );
}

function SummarySection({
  data,
  isPending,
  isError,
  onRetry,
  hasListOnlyFilters,
  hasEnterpriseOrDateScope,
}: {
  data: PlatformAdminServiceBookingSummary | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  hasListOnlyFilters: boolean;
  hasEnterpriseOrDateScope: boolean;
}) {
  const scope = hasEnterpriseOrDateScope
    ? "Summary is scoped by the selected Enterprise/date range."
    : "Platform-wide summary across all Service Bookings."
    ;
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-labelledby="platform-service-booking-summary-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="platform-service-booking-summary-title" className="text-base font-bold text-[#06201c]">Booking summary</h3>
          <p className="mt-1 text-xs text-[#7f9d94]">{scope}{hasListOnlyFilters ? " Other list filters affect the table only." : ""}</p>
        </div>
        {isError ? <button type="button" onClick={onRetry} className="text-sm font-semibold text-[#1f6a58] underline underline-offset-2">Retry summary</button> : null}
      </div>
      {isPending ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-busy="true">{[1, 2, 3, 4].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-[#edf3f0]" />)}</div> : null}
      {isError ? <p role="alert" className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">Booking summary is unavailable. No summary values are inferred from the current page.</p> : null}
      {data ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7">
        <SummaryCard label="Total bookings" value={data.total} emphasis />
        {Object.entries(data.by_stage).map(([stage, count]) => <SummaryCard key={`stage-${stage}`} label={formatPlatformAdminBookingEnum(stage)} value={count} />)}
        {Object.entries(data.refunds).map(([refund, count]) => <SummaryCard key={`refund-${refund}`} label={`Refund · ${formatPlatformAdminBookingEnum(refund)}`} value={count} />)}
        {Object.entries(data.exceptions).map(([exception, count]) => <SummaryCard key={`exception-${exception}`} label={`Exception · ${formatPlatformAdminBookingEnum(exception)}`} value={count} />)}
      </div> : null}
    </section>
  );
}

function SummaryCard({ label, value, emphasis = false }: { label: string; value: number; emphasis?: boolean }) {
  return <div className={`rounded-xl border px-3 py-3 ${emphasis ? "border-[#b8d9ca] bg-[#f1faf5]" : "border-[#edf3f0] bg-[#f9fcfa]"}`}><p className="truncate text-[11px] font-bold uppercase tracking-[0.08em] text-[#7f9d94]" title={label}>{label}</p><p className="mt-1 text-xl font-bold text-[#06201c]">{value.toLocaleString("en-US")}</p></div>;
}

function FilterSelect<T extends string>({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: readonly T[] }) {
  return <label><span className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} className={`${selectClass()} mt-1`}><option value="">All {label.toLowerCase()}s</option>{options.map((option) => <option key={option} value={option}>{formatPlatformAdminBookingEnum(option)}</option>)}</select></label>;
}

function BookingRow({ booking, isSelected, onSelect }: { booking: PlatformAdminServiceBookingListItem; isSelected: boolean; onSelect: () => void }) {
  const reference = booking.reference || shorten(booking.id);
  return <tr className={`border-t border-[#edf3f0] align-top ${isSelected ? "bg-[#f4faf7]" : ""}`}>
    <td className="px-4 py-4 font-mono text-xs text-[#31594d]" title={booking.reference ? booking.id : booking.id}>{reference}</td>
    <td className="px-4 py-4 text-[#06201c]">{booking.enterprise_name || booking.enterprise_id}</td>
    <td className="px-4 py-4 text-[#06201c]">{booking.service_name}</td>
    <td className="px-4 py-4 text-[#06201c]">{displayCustomer(booking)}</td>
    <td className="px-4 py-4 text-[#06201c]">{booking.provider_name || booking.provider_id || "Not assigned"}</td>
    <td className="whitespace-nowrap px-4 py-4 text-[#06201c]">{formatAppointment(booking)}</td>
    <td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${statusClass(booking.status)}`}>{formatPlatformAdminBookingEnum(booking.status)}</span></td>
    <td className="px-4 py-4 text-[#06201c]">{formatPlatformAdminBookingEnum(booking.stage)}</td>
    <td className="px-4 py-4 text-[#06201c]">{formatPlatformAdminBookingEnum(booking.payment_status)}</td>
    <td className="whitespace-nowrap px-4 py-4 text-[#06201c]">{formatAmount(booking)}</td>
    <td className="px-4 py-4 text-[#06201c]">{formatPlatformAdminBookingEnum(booking.source)}</td>
    <td className="px-4 py-4"><button type="button" onClick={onSelect} className="font-semibold text-[#1f6a58] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">{isSelected ? "Selected" : "View details"}</button></td>
  </tr>;
}
