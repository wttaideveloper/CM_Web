"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  formatServiceBookingEnum,
  formatServiceBookingAppointment,
  getServiceBookingPageSummary,
  getServiceBookingStatusLabel,
  serviceBookingPaymentStatusFilters,
  serviceBookingColumnKeys,
  serviceBookingStatusFilters,
  readServiceBookingIdQueryParam,
  type ServiceBookingStatusFilter,
} from "../service-booking-management";
import { ServiceBookingCalendarPanel } from "./ServiceBookingCalendarPanel";
import {
  enterpriseServiceBookingsQueryKey,
  getEnterpriseServiceBookings,
  SERVICE_BOOKING_PAGE_SIZE,
  ServiceBookingApiError,
  type ServiceBookingListItem,
} from "../service-booking.service";
import { getServicesPage } from "../services/service.service";
import type { ServiceDto } from "../types/service.types";
import type { ServiceBookingManagementScreenProps } from "../types/service-screen-config.types";
import { serviceBookingCopy } from "../service-booking-copy.en";
import { ServiceBookingActionControls } from "./ServiceBookingActionControls";
import { ServiceBookingCancellationRequestsPanel } from "./ServiceBookingCancellationRequestsPanel";
import { ServiceBookingDetailsPanel } from "./ServiceBookingDetailsPanel";
import ServiceBookingOperationsPanel from "./ServiceBookingOperationsPanel";

const SEARCH_DEBOUNCE_MS = 300;

type ServiceBookingManagementTab = "bookings" | "calendar" | "cancellations" | "manual";

const SERVICE_BOOKING_TABS: readonly ServiceBookingManagementTab[] = ["bookings", "calendar", "cancellations", "manual"];
const SERVICE_FILTER_PAGE_SIZE = 100;

function readServiceBookingManagementTab(value: string | null): ServiceBookingManagementTab {
  return value === "calendar" || value === "cancellations" || value === "manual" ? value : "bookings";
}

async function getEnterpriseServiceFilterOptions(enterpriseId: string, signal?: AbortSignal): Promise<ServiceDto[]> {
  const firstPage = await getServicesPage({ enterprise_id: enterpriseId, status: "active", page: 1, page_size: SERVICE_FILTER_PAGE_SIZE }, signal);
  const pages = [firstPage];
  for (let page = 2; page <= firstPage.pagination.total_pages; page += 1) {
    pages.push(await getServicesPage({ enterprise_id: enterpriseId, status: "active", page, page_size: SERVICE_FILTER_PAGE_SIZE }, signal));
  }
  return pages.flatMap((page) => page.items).filter((service) => service.enterprise_id === enterpriseId);
}

/** Renders the Enterprise-scoped, read-only Service Booking list. */
export default function ServiceBookingManagementScreen({
  enterpriseId,
  enterpriseName,
  providerOptionsLoader,
}: ServiceBookingManagementScreenProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ServiceBookingStatusFilter>("all");
  const [serviceFilter, setServiceFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const detailsSectionRef = useRef<HTMLElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromUrl = readServiceBookingManagementTab(searchParams.get("tab"));
  const [activeTab, setActiveTab] = useState<ServiceBookingManagementTab>(tabFromUrl);
  const requestedBookingId = readServiceBookingIdQueryParam(searchParams.get("booking_id"));
  const hasInvalidBookingLink = searchParams.get("booking_id") !== null && requestedBookingId === null;

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => setSelectedBookingId(requestedBookingId));
    return () => window.cancelAnimationFrame(frameId);
  }, [requestedBookingId]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => setActiveTab(tabFromUrl));
    return () => window.cancelAnimationFrame(frameId);
  }, [tabFromUrl]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const request = useMemo(
    () => ({
      enterpriseId,
      search: debouncedSearch,
      statusFilter,
      serviceId: serviceFilter || undefined,
      paymentStatus: paymentStatusFilter || undefined,
      dateFrom: dateRangeInvalid ? undefined : dateFrom || undefined,
      dateTo: dateRangeInvalid ? undefined : dateTo || undefined,
      page,
      pageSize: SERVICE_BOOKING_PAGE_SIZE,
    }),
    [dateFrom, dateRangeInvalid, dateTo, debouncedSearch, enterpriseId, page, paymentStatusFilter, serviceFilter, statusFilter],
  );

  const bookingsQuery = useQuery({
    queryKey: enterpriseServiceBookingsQueryKey(request),
    queryFn: ({ signal }) => getEnterpriseServiceBookings(request, signal),
    enabled: Boolean(enterpriseId && activeTab === "bookings" && !dateRangeInvalid),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: (failureCount, error) =>
      !(error instanceof ServiceBookingApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 1,
  });

  const serviceOptionsQuery = useQuery({
    queryKey: ["enterprise-service-booking-filter-services", enterpriseId],
    queryFn: ({ signal }) => getEnterpriseServiceFilterOptions(enterpriseId, signal),
    enabled: Boolean(enterpriseId && (activeTab === "bookings" || activeTab === "calendar")),
    staleTime: 60_000,
    retry: false,
  });
  const serviceOptions = useMemo(
    () => [...(serviceOptionsQuery.data ?? [])].sort((left, right) => left.service_name.localeCompare(right.service_name)),
    [serviceOptionsQuery.data],
  );

  const hasFilters = search.trim().length > 0 || statusFilter !== "all" || Boolean(serviceFilter) || Boolean(paymentStatusFilter) || Boolean(dateFrom) || Boolean(dateTo);
  const data = bookingsQuery.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const currentPage = data?.page ?? page;

  const updateSearch = (value: string) => {
    setSearch(value);
    setPage(1);
    setSelectedBookingId(null);
  };

  const updateStatusFilter = (value: ServiceBookingStatusFilter) => {
    setStatusFilter(value);
    setPage(1);
    setSelectedBookingId(null);
  };

  const updateServiceFilter = (value: string) => {
    setServiceFilter(value);
    setPage(1);
    setSelectedBookingId(null);
  };

  const updatePaymentStatusFilter = (value: string) => {
    setPaymentStatusFilter(value);
    setPage(1);
    setSelectedBookingId(null);
  };

  const updateDateFrom = (value: string) => {
    setDateFrom(value);
    setPage(1);
    setSelectedBookingId(null);
  };

  const updateDateTo = (value: string) => {
    setDateTo(value);
    setPage(1);
    setSelectedBookingId(null);
  };

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setServiceFilter("");
    setPaymentStatusFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    setSelectedBookingId(null);
  };

  const clearBookingSelection = () => {
    setSelectedBookingId(null);
    if (searchParams.get("booking_id") === null) return;

    const nextSearchParams = new URLSearchParams(searchParams.toString());
    nextSearchParams.delete("booking_id");
    const nextUrl = nextSearchParams.toString() ? `${pathname}?${nextSearchParams.toString()}` : pathname;
    router.replace(nextUrl, { scroll: false });
  };

  const selectTab = (tab: ServiceBookingManagementTab) => {
    setActiveTab(tab);
    const nextSearchParams = new URLSearchParams(searchParams.toString());
    nextSearchParams.set("tab", tab);
    router.push(`${pathname}?${nextSearchParams.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7f9d94]">Services</p>
          <h2 className="text-2xl font-bold text-[#06201c]">{serviceBookingCopy.title}</h2>
          <p className="mt-1 text-sm text-[#52736a]">{serviceBookingCopy.subtitle}</p>
        </div>
        {enterpriseName ? <p className="text-sm font-semibold text-[#52736a]">{enterpriseName}</p> : null}
      </div>

      {hasInvalidBookingLink ? (
        <p role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">
          {serviceBookingCopy.invalidNotificationBookingLink}
        </p>
      ) : null}

      <section className="rounded-2xl border border-[#e8d9a8] bg-[#fffaf0] p-4" role="status">
        <p className="text-sm font-bold text-[#805900]">{serviceBookingCopy.lifecycleNotice}</p>
      </section>

      <div role="tablist" aria-label="Service booking management" className="flex flex-wrap gap-1 rounded-2xl border border-[#e1ebe6] bg-white p-1 shadow-sm">
        {SERVICE_BOOKING_TABS.map((tab) => (
          <button
            key={tab}
            id={`service-booking-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`service-booking-tabpanel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => selectTab(tab)}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${activeTab === tab ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a] hover:bg-[#f4faf7]"}`}
          >
            {serviceBookingCopy.tabs[tab]}
          </button>
        ))}
      </div>

      <div id="service-booking-tabpanel-bookings" role="tabpanel" aria-labelledby="service-booking-tab-bookings" hidden={activeTab !== "bookings"} className="space-y-5">
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-label="Booking filters">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="block sm:col-span-2 xl:col-span-2">
            <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.searchLabel}</span>
            <input
              type="search"
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
              placeholder={serviceBookingCopy.searchPlaceholder}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.statusLabel}</span>
            <select
              value={statusFilter}
              onChange={(event) => updateStatusFilter(event.target.value as ServiceBookingStatusFilter)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]"
            >
              {serviceBookingStatusFilters.map((filter) => (
                <option key={filter} value={filter}>{getServiceBookingStatusLabel(filter)}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.serviceFilterLabel}</span>
            <select
              value={serviceFilter}
              onChange={(event) => updateServiceFilter(event.target.value)}
              disabled={serviceOptionsQuery.isPending || serviceOptionsQuery.isError}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">{serviceOptionsQuery.isPending ? serviceBookingCopy.serviceOptionsLoading : serviceBookingCopy.allServices}</option>
              {serviceOptions.map((service) => <option key={service.id} value={service.id}>{service.service_name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.paymentStatusLabel}</span>
            <select
              value={paymentStatusFilter}
              onChange={(event) => updatePaymentStatusFilter(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]"
            >
              <option value="">{serviceBookingCopy.allPaymentStatuses}</option>
              {serviceBookingPaymentStatusFilters.map((status) => <option key={status} value={status}>{formatServiceBookingEnum(status)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.dateFromLabel}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => updateDateFrom(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]"
            />
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.dateToLabel}</span>
            <input
              type="date"
              value={dateTo}
              onChange={(event) => updateDateTo(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {dateRangeInvalid ? (
            <p role="alert" className="text-xs font-semibold text-[#8f3b2f]">{serviceBookingCopy.dateRangeInvalid}</p>
          ) : serviceOptionsQuery.isError ? (
            <p role="alert" className="text-xs font-semibold text-[#8f3b2f]">{serviceBookingCopy.serviceOptionsError}</p>
          ) : (
            <p className="text-xs text-[#7f9d94]">{hasFilters ? serviceBookingCopy.filtersApplied : serviceBookingCopy.filtersConnected}</p>
          )}
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="rounded-lg border border-[#cbded5] px-3 py-2 text-xs font-bold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {serviceBookingCopy.clearFilters}
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm" aria-labelledby="service-booking-table-title">
        <div className="flex flex-col gap-2 border-b border-[#edf3f0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h3 id="service-booking-table-title" className="text-base font-bold text-[#06201c]">Bookings</h3>
          <span className="text-sm text-[#52736a]">
            {dateRangeInvalid
              ? serviceBookingCopy.dateRangeInvalid
              : data
              ? `${getServiceBookingPageSummary(currentPage, data.total, data.page_size)} · ${serviceBookingCopy.recordsTotal.replace("{{total}}", String(data.total))}`
              : bookingsQuery.isError ? serviceBookingCopy.loadError : serviceBookingCopy.loading}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] text-left text-sm" aria-busy={bookingsQuery.isFetching}>
            <thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.1em] text-[#7f9d94]">
              <tr>
                {serviceBookingColumnKeys.map((column) => <th key={column} className="px-4 py-3 font-bold">{serviceBookingCopy.columns[column]}</th>)}
              </tr>
            </thead>
            <tbody>
              {bookingsQuery.isPending ? <LoadingRows /> : null}
              {bookingsQuery.isError ? (
                <tr>
                  <td colSpan={serviceBookingColumnKeys.length} className="px-5 py-14 text-center">
                    <div role="alert" className="mx-auto max-w-lg rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]">
                      <p>{serviceBookingCopy.loadError}</p>
                      <button type="button" onClick={() => void bookingsQuery.refetch()} className="mt-3 rounded-lg border border-[#d8a7a0] px-3 py-1.5 font-semibold">
                        {serviceBookingCopy.retry}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : null}
              {data && !dateRangeInvalid && data.items.length === 0 ? (
                <tr>
                  <td colSpan={serviceBookingColumnKeys.length} className="px-5 py-14 text-center">
                    <p className="text-base font-bold text-[#06201c]">
                      {hasFilters ? serviceBookingCopy.filteredEmptyTitle : serviceBookingCopy.emptyTitle}
                    </p>
                    <p className="mt-2 text-sm text-[#52736a]">
                      {hasFilters ? serviceBookingCopy.filteredEmptyDescription : serviceBookingCopy.emptyDescription}
                    </p>
                  </td>
                </tr>
              ) : null}
              {!dateRangeInvalid ? data?.items.map((booking) => (
                <BookingRow
                  key={booking.id}
                  booking={booking}
                  isSelected={selectedBookingId === booking.id}
                  onSelect={() => setSelectedBookingId(booking.id)}
                />
              )) : null}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[#edf3f0] px-5 py-3">
          <span className="text-sm text-[#52736a]" role="status">
            {bookingsQuery.isFetching && !bookingsQuery.isPending ? serviceBookingCopy.loading : ""}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={dateRangeInvalid || currentPage <= 1 || bookingsQuery.isFetching || !data}
              onClick={() => {
                setSelectedBookingId(null);
                setPage((current) => Math.max(1, current - 1));
              }}
              className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a] opacity-60 disabled:cursor-not-allowed"
            >
              {serviceBookingCopy.previous}
            </button>
            <button
              type="button"
              disabled={dateRangeInvalid || currentPage >= totalPages || bookingsQuery.isFetching || !data}
              onClick={() => {
                setSelectedBookingId(null);
                setPage((current) => current + 1);
              }}
              className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a] opacity-60 disabled:cursor-not-allowed"
            >
              {serviceBookingCopy.next}
            </button>
          </div>
        </div>
      </section>

      {selectedBookingId ? (
        <div className="space-y-5">
          <ServiceBookingActionControls
            key={selectedBookingId}
            bookingId={selectedBookingId}
            enabled={activeTab === "bookings"}
            onReviewCancellation={() => selectTab("cancellations")}
          />
          <ServiceBookingDetailsPanel
            bookingId={selectedBookingId}
            enabled={activeTab === "bookings"}
            onClearSelection={clearBookingSelection}
            sectionRef={detailsSectionRef}
            autoScrollToDetails
          />
        </div>
      ) : null}
      </div>

      <ServiceBookingCalendarPanel
        enterpriseId={enterpriseId}
        enabled={activeTab === "calendar"}
        serviceOptions={serviceOptions}
        providerOptionsLoader={providerOptionsLoader}
        onSelectBooking={(bookingId) => {
          setSelectedBookingId(bookingId);
          const nextSearchParams = new URLSearchParams(searchParams.toString());
          nextSearchParams.set("tab", "bookings");
          nextSearchParams.set("booking_id", bookingId);
          setActiveTab("bookings");
          router.push(`${pathname}?${nextSearchParams.toString()}`, { scroll: false });
        }}
      />

      <div id="service-booking-tabpanel-cancellations" role="tabpanel" aria-labelledby="service-booking-tab-cancellations" hidden={activeTab !== "cancellations"}>
        <ServiceBookingCancellationRequestsPanel
          enterpriseId={enterpriseId}
          enabled={activeTab === "cancellations"}
          onOpenBooking={(bookingId) => {
            setSelectedBookingId(bookingId);
            selectTab("bookings");
          }}
        />
      </div>

      <div id="service-booking-tabpanel-manual" role="tabpanel" aria-labelledby="service-booking-tab-manual" hidden={activeTab !== "manual"}>
      <ServiceBookingOperationsPanel
        enterpriseId={enterpriseId}
        enabled={activeTab === "manual"}
        onBookingCreated={(bookingId) => setSelectedBookingId(bookingId)}
      />
      </div>
    </div>
  );
}
function LoadingRows() {
  return <tr><td colSpan={serviceBookingColumnKeys.length} className="px-5 py-14 text-center"><span role="status" className="text-sm text-[#52736a]">{serviceBookingCopy.loading}</span></td></tr>;
}
function BookingRow({
  booking,
  isSelected,
  onSelect,
}: {
  booking: ServiceBookingListItem;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <tr className={`border-t border-[#edf3f0] align-top ${isSelected ? "bg-[#f4faf7]" : ""}`}>
      <td className="max-w-[190px] break-all px-4 py-4 font-mono text-xs text-[#31594d]">{booking.id}</td>
      <td className="px-4 py-4 text-[#06201c]">{booking.customer.name || booking.customer.email || booking.customer.user_id || serviceBookingCopy.noValue}</td>
      <td className="px-4 py-4 text-[#06201c]">{booking.service_name}</td>
      <td className="px-4 py-4 text-[#06201c]">{booking.provider_name || booking.provider_id || serviceBookingCopy.noValue}</td>
      <td className="whitespace-nowrap px-4 py-4 text-[#06201c]">{formatServiceBookingAppointment(booking.starts_at, booking.ends_at, booking.timezone)}</td>
      <td className="px-4 py-4 text-[#06201c]">{formatServiceBookingEnum(booking.delivery_mode)}</td>
      <td className="px-4 py-4 text-[#06201c]">{formatServiceBookingEnum(booking.status)}</td>
      <td className="px-4 py-4 text-[#06201c]">{formatServiceBookingEnum(booking.payment_status)}</td>
      <td className="px-4 py-4">
        <button
          type="button"
          onClick={onSelect}
          className="font-semibold text-[#1f6a58] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
        >
          {serviceBookingCopy.viewDetails}
        </button>
      </td>
    </tr>
  );
}
