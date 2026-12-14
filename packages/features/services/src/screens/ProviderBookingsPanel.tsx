"use client";

import React, { useEffect, useMemo, useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@ihp/shared";

import { providerServiceCopy } from "../provider-service-copy.en";
import { readProviderServicesUrlState, updateProviderServicesUrlState } from "../provider-services-state";
import { getAllProviderAssignedServices } from "../services/service.service";
import {
  providerAssignedServiceBookingsQueryKey,
  getProviderAssignedServiceBookings,
  ServiceBookingApiError,
  type GetProviderAssignedServiceBookingsRequest,
  type ServiceBookingListItem,
} from "../service-booking.service";
import { formatServiceBookingAppointment, formatServiceBookingEnum } from "../service-booking-management";
import ProviderBookingDetailsPanel from "./ProviderBookingDetailsPanel";
import ProviderSessionActionsPanel from "./ProviderSessionActionsPanel";

const DEFAULT_PAGE_SIZE = "10";
const SEARCH_DEBOUNCE_MS = 300;

type ProviderBookingsPanelProps = {
  enterpriseId: string;
  providerUserId: string | null;
  enabled?: boolean;
};

/** Loads the provider's authorized bookings without exposing booking mutations. */
export default function ProviderBookingsPanel({ enterpriseId, providerUserId, enabled = true }: ProviderBookingsPanelProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [serviceId, setServiceId] = useState("all");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(() => readProviderServicesUrlState().bookingId);
  const copy = providerServiceCopy.experience.bookings;
  const canQuery = Boolean(enabled && enterpriseId && providerUserId);

  useEffect(() => {
    const syncSelectedBooking = () => setSelectedBookingId(readProviderServicesUrlState().bookingId);
    window.addEventListener("popstate", syncSelectedBooking);
    return () => window.removeEventListener("popstate", syncSelectedBooking);
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const request = useMemo<GetProviderAssignedServiceBookingsRequest>(() => ({
    search: debouncedSearch,
    statusFilter: status,
    serviceId: serviceId === "all" ? undefined : serviceId,
    paymentStatus: paymentStatus === "all" ? undefined : paymentStatus,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page,
    pageSize: Number(pageSize),
  }), [dateFrom, dateTo, debouncedSearch, page, pageSize, paymentStatus, serviceId, status]);

  const bookingsQuery = useQuery({
    queryKey: providerAssignedServiceBookingsQueryKey(request),
    queryFn: ({ signal }) => getProviderAssignedServiceBookings(request, signal),
    enabled: canQuery,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: retryRead,
  });

  const servicesQuery = useQuery({
    queryKey: ["provider-services", "filter-options", enterpriseId, providerUserId],
    queryFn: ({ signal }) => getAllProviderAssignedServices({ enterpriseId }, signal),
    enabled: canQuery,
    staleTime: 30_000,
    retry: 1,
  });

  const data = bookingsQuery.data;
  const currentPage = data?.page ?? page;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const serviceOptions = servicesQuery.data ?? [];
  const hasFilters = Boolean(
    search.trim() || dateFrom || dateTo || serviceId !== "all" || status !== "all" || paymentStatus !== "all",
  );

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setDateFrom("");
    setDateTo("");
    setServiceId("all");
    setStatus("all");
    setPaymentStatus("all");
    setPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);
    setSelectedBookingId(null);
    updateProviderServicesUrlState({ bookingId: undefined });
  };

  const updateFilter = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
    setSelectedBookingId(null);
    updateProviderServicesUrlState({ bookingId: undefined });
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-2xl font-bold text-[#06201c]">{copy.title}</h2>
        <p className="mt-1 max-w-2xl text-sm text-[#52736a]">{copy.description}</p>
      </div>

      <div className="mt-4 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-3">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
        <label className="min-w-0 text-sm font-semibold text-[#52736a] sm:col-span-2 lg:col-span-2 xl:col-span-2 xl:min-w-[15rem]">
          <span className="sr-only">{copy.search}</span>
          <input type="search" value={search} onChange={(event) => updateFilter(setSearch, event.target.value)} placeholder={copy.searchPlaceholder} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] placeholder:text-[#8ca69e]" />
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.dateFrom}</span>
          <input type="date" value={dateFrom} onChange={(event) => updateFilter(setDateFrom, event.target.value)} className="h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" />
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.dateTo}</span>
          <input type="date" value={dateTo} onChange={(event) => updateFilter(setDateTo, event.target.value)} className="h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" />
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.service}</span>
          <select value={serviceId} onChange={(event) => updateFilter(setServiceId, event.target.value)} disabled={!canQuery || servicesQuery.isPending || serviceOptions.length === 0} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#52736a]" aria-describedby="provider-bookings-service-help">
            <option value="all">{copy.allServices}</option>
            {serviceOptions.map((service) => <option key={service.id} value={service.id}>{service.service_name}</option>)}
          </select>
          <span id="provider-bookings-service-help" className="mt-1 block text-xs font-normal text-[#7f9d94]">{servicesQuery.isError ? copy.serviceLoadError : servicesQuery.isPending ? copy.serviceLoading : serviceOptions.length === 0 ? copy.serviceUnavailable : ""}</span>
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.status}</span>
          <select value={status} onChange={(event) => updateFilter(setStatus, event.target.value)} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c]">
            <option value="all">{copy.allStatuses}</option>
            <option value="upcoming">{copy.upcoming}</option>
            <option value="pending">{copy.pending}</option>
            <option value="confirmed">{copy.confirmed}</option>
            <option value="in_progress">{copy.inProgress}</option>
            <option value="completed">{copy.completed}</option>
            <option value="cancelled">{copy.cancelled}</option>
            <option value="no_show">{copy.noShow}</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.paymentStatus}</span>
          <select value={paymentStatus} onChange={(event) => updateFilter(setPaymentStatus, event.target.value)} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c]">
            <option value="all">{copy.allPaymentStatuses}</option>
            <option value="not_required">{copy.notRequired}</option>
            <option value="unpaid">{copy.unpaid}</option>
            <option value="paid">{copy.paid}</option>
            <option value="refunded">{copy.refunded}</option>
            <option value="partially_refunded">{copy.partiallyRefunded}</option>
          </select>
        </label>
        </div>
      </div>

      <p className="mt-3 text-xs text-[#7f9d94]">{copy.filtersPreserved}</p>

      {!providerUserId ? <StatePanel title={providerServiceCopy.identityUnavailableTitle} description={copy.identityDescription} /> : !enterpriseId ? <StatePanel title={copy.loadErrorTitle} description={copy.invalidEnterprise} /> : bookingsQuery.isPending ? <StatePanel title={copy.loading} description={copy.loading} loading /> : bookingsQuery.isError ? <StatePanel title={copy.loadErrorTitle} description={readErrorMessage(bookingsQuery.error, copy.loadErrorDescription)} role="alert" action={<button type="button" onClick={() => void bookingsQuery.refetch()} className="mt-4 h-10 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white">{providerServiceCopy.retry}</button>} /> : data?.items.length === 0 ? <StatePanel title={hasFilters ? copy.filteredEmptyTitle : copy.emptyTitle} description={hasFilters ? copy.filteredEmptyDescription : copy.emptyDescription} /> : (
        <section className="mt-5 min-w-0 max-w-full overflow-hidden rounded-2xl border border-[#e1ebe6]" aria-labelledby="provider-bookings-table-title">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf3f0] px-3 py-3">
            <h3 id="provider-bookings-table-title" className="text-base font-bold text-[#06201c]">{copy.title}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-[#52736a]">{copy.recordsTotal.replace("{{total}}", String(data?.total ?? 0))}</span>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#52736a]">
                <span>{copy.pageSize}</span>
                <select aria-label={copy.pageSize} value={pageSize} onChange={(event) => updateFilter(setPageSize, event.target.value)} className="h-9 rounded-xl border border-[#d7e5df] bg-white px-2 text-sm text-[#06201c]">
                  {["10", "20", "50"].map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </label>
              <button type="button" onClick={resetFilters} className="h-9 rounded-full border border-[#d7e5df] px-3 text-xs font-semibold text-[#1f6a58]">{copy.reset}</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] table-fixed text-left text-sm" aria-busy={bookingsQuery.isFetching}>
              <colgroup><col className="w-[14%]" /><col className="w-[13%]" /><col className="w-[18%]" /><col className="w-[23%]" /><col className="w-[10%]" /><col className="w-[10%]" /><col className="w-[6%]" /><col className="w-[6%]" /></colgroup>
              <thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.1em] text-[#7f9d94]"><tr><th className="px-3 py-3 font-bold">Booking</th><th className="px-3 py-3 font-bold">Customer</th><th className="px-3 py-3 font-bold">Service</th><th className="px-3 py-3 font-bold">Appointment</th><th className="px-3 py-3 font-bold">Status</th><th className="px-3 py-3 font-bold">Payment</th><th className="px-3 py-3 font-bold">Amount</th><th className="px-3 py-3 font-bold">Details</th></tr></thead>
              <tbody>{data?.items.map((booking) => <BookingRow key={booking.id} booking={booking} isSelected={selectedBookingId === booking.id} onSelect={() => { setSelectedBookingId(booking.id); updateProviderServicesUrlState({ tab: "bookings", bookingId: booking.id }); }} />)}</tbody>
            </table>
          </div>
        </section>
      )}

      {data && !bookingsQuery.isError ? <div className="mt-4 flex items-center justify-between gap-2"><span className="text-sm text-[#52736a]" role="status">{bookingsQuery.isFetching && !bookingsQuery.isPending ? copy.loading : copy.page.replace("{{page}}", String(currentPage)) + " · " + copy.recordsTotal.replace("{{total}}", String(data.total))}</span><div className="flex gap-2"><button type="button" disabled={currentPage <= 1 || bookingsQuery.isFetching} onClick={() => { setSelectedBookingId(null); setPage((current) => Math.max(1, current - 1)); }} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:opacity-40">{copy.previous}</button><button type="button" disabled={currentPage >= totalPages || bookingsQuery.isFetching} onClick={() => { setSelectedBookingId(null); setPage((current) => current + 1); }} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:opacity-40">{copy.next}</button></div></div> : null}

      <div className="mt-4">
      {selectedBookingId ? (
          <ProviderBookingDetailsPanel bookingId={selectedBookingId} onClearSelection={() => { setSelectedBookingId(null); updateProviderServicesUrlState({ bookingId: undefined }); }}>
            {(booking) => <ProviderSessionActionsPanel booking={booking} />}
          </ProviderBookingDetailsPanel>
        ) : (
          <p className="px-1 text-sm text-[#52736a]">{copy.details.noSelection}</p>
        )}
      </div>
    </section>
  );
}

function BookingRow({ booking, isSelected, onSelect }: { booking: ServiceBookingListItem; isSelected: boolean; onSelect: () => void }) {
  const customer = booking.customer.name || booking.customer.email || booking.customer.user_id || "Not provided";
  return <tr className={isSelected ? "border-t border-[#edf3f0] align-top bg-[#f4faf7]" : "border-t border-[#edf3f0] align-top"}><td className="max-w-0 overflow-hidden px-3 py-3 font-mono text-xs text-[#31594d]" title={booking.id}><span className="block truncate whitespace-nowrap">{shortenBookingReference(booking.id)}</span></td><td className="break-words px-3 py-3 text-[#06201c]">{customer}</td><td className="break-words px-3 py-3 text-[#06201c]">{booking.service_name}</td><td className="px-3 py-3 text-[#06201c]"><span className="block whitespace-normal leading-5">{formatServiceBookingAppointment(booking.starts_at, booking.ends_at, booking.timezone, null)}</span></td><td className="break-words px-3 py-3 text-[#06201c]">{formatServiceBookingEnum(booking.status)}</td><td className="break-words px-3 py-3 text-[#06201c]">{formatServiceBookingEnum(booking.payment_status)}</td><td className="whitespace-nowrap px-3 py-3 text-[#06201c]">{formatCurrency(booking.amount, booking.currency ?? undefined)}</td><td className="whitespace-nowrap px-3 py-3"><button type="button" onClick={onSelect} className="font-semibold text-[#1f6a58] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">View details</button></td></tr>;
}

function shortenBookingReference(value: string): string {
  return value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
}

function StatePanel({ title, description, action, loading = false, role }: { title: string; description: string; action?: React.ReactNode; loading?: boolean; role?: "status" | "alert" }) {
  return <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] px-5 py-10 text-center" role={role ?? (loading ? "status" : undefined)}><p className="font-bold text-[#06201c]">{title}</p><p className="mt-2 text-sm text-[#52736a]">{description}</p>{action}</div>;
}

function retryRead(failureCount: number, error: unknown): boolean {
  return !(error instanceof ServiceBookingApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 1;
}

function readErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ServiceBookingApiError ? error.message : fallback;
}
