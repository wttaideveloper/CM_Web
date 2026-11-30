"use client";

import React, { useMemo, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { providerServiceCopy } from "../provider-service-copy.en";
import { getAllProviderAssignedServices } from "../services/service.service";
import { getAllProviderAssignedServiceBookings, providerAssignedServiceBookingsQueryKey } from "../service-booking.service";
import { formatServiceBookingAppointment, formatServiceBookingEnum } from "../service-booking-management";
import {
  formatProviderDateLabel,
  getProviderTodayDate,
  normalizeProviderDate,
  readProviderServicesUrlState,
  shiftProviderDate,
  updateProviderServicesUrlState,
  type ProviderScheduleView,
} from "../provider-services-state";
import ProviderBookingDetailsPanel from "./ProviderBookingDetailsPanel";
import ProviderSessionActionsPanel from "./ProviderSessionActionsPanel";

/** Renders assigned Provider appointments with compact day/week controls. */
export default function ProviderSchedulePanel({ enterpriseId, providerUserId, enabled = true }: { enterpriseId: string; providerUserId: string | null; enabled?: boolean }) {
  const initialUrlState = readProviderServicesUrlState();
  const [view, setView] = useState<ProviderScheduleView>(initialUrlState.view);
  const [selectedDate, setSelectedDate] = useState(initialUrlState.date);
  const [selectedServiceId, setSelectedServiceId] = useState("all");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const copy = providerServiceCopy.experience.schedule;
  const identityAvailable = Boolean(providerUserId);
  const dateRange = getDateRange(view, selectedDate);
  const scheduleRequest = {
    statusFilter: "all",
    serviceId: selectedServiceId === "all" ? undefined : selectedServiceId,
    dateFrom: dateRange.from,
    dateTo: dateRange.to,
    page: 1,
    pageSize: 25,
  } as const;
  const scheduleQuery = useQuery({
    queryKey: providerAssignedServiceBookingsQueryKey(scheduleRequest),
    queryFn: ({ signal }) => getAllProviderAssignedServiceBookings(scheduleRequest, signal),
    enabled: Boolean(enabled && identityAvailable),
    staleTime: 15_000,
    retry: 1,
  });
  const servicesQuery = useQuery({
    queryKey: ["provider-services", "schedule-options", providerUserId],
    queryFn: ({ signal }) => getAllProviderAssignedServices({ enterpriseId }, signal),
    enabled: Boolean(enabled && identityAvailable && enterpriseId),
  });
  const appointments = useMemo(
    () => [...(scheduleQuery.data?.items ?? [])].sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at)),
    [scheduleQuery.data?.items],
  );

  const changeView = (nextView: ProviderScheduleView) => {
    const nextDate = nextView === "today" ? getProviderTodayDate() : selectedDate;
    setView(nextView);
    setSelectedDate(nextDate);
    setSelectedBookingId(null);
    updateProviderServicesUrlState({ view: nextView, date: nextDate });
  };

  const moveDate = (days: number) => {
    const nextDate = shiftProviderDate(selectedDate, days);
    setSelectedDate(nextDate);
    setView("day");
    setSelectedBookingId(null);
    updateProviderServicesUrlState({ view: "day", date: nextDate });
  };

  const selectDate = (value: string) => {
    const nextDate = normalizeProviderDate(value);
    setSelectedDate(nextDate);
    setView("day");
    setSelectedBookingId(null);
    updateProviderServicesUrlState({ view: "day", date: nextDate });
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">{copy.title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-[#52736a]">{copy.description}</p>
        </div>
        <div className="flex rounded-full border border-[#d7e5df] bg-[#f9fcfa] p-1" role="group" aria-label="Schedule view">
          {(["today", "day", "week"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => changeView(option)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${view === option ? "bg-[#1f6a58] text-white" : "text-[#52736a]"}`}
              aria-pressed={view === option}
            >
              {copy[option]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-2">
        <button type="button" onClick={() => moveDate(view === "week" ? -7 : -1)} className="h-11 rounded-xl border border-[#d7e5df] px-3 text-sm font-semibold text-[#1f6a58]" aria-label={view === "week" ? copy.previousWeek : copy.previousDay}>
          ←
        </button>
        <label className="min-w-[12rem] flex-1 text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.date}</span>
          <input type="date" value={selectedDate} onChange={(event) => selectDate(event.target.value)} className="h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c]" />
        </label>
        <button type="button" onClick={() => moveDate(view === "week" ? 7 : 1)} className="h-11 rounded-xl border border-[#d7e5df] px-3 text-sm font-semibold text-[#1f6a58]" aria-label={view === "week" ? copy.nextWeek : copy.nextDay}>
          →
        </button>
        <button type="button" onClick={() => changeView("today")} className="h-11 rounded-xl border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58]">{copy.today}</button>
      </div>

      <p className="mt-3 text-sm font-semibold text-[#52736a]" aria-live="polite">{copy.selectedDateLabel}: {formatProviderDateLabel(selectedDate)}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.service}</span>
          <select value={selectedServiceId} onChange={(event) => setSelectedServiceId(event.target.value)} disabled={servicesQuery.isPending || !servicesQuery.data?.length} className="h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#52736a]" aria-describedby="provider-schedule-service-help">
            <option value="all">{copy.allServices}</option>
            {servicesQuery.data?.map((service) => <option key={service.id} value={service.id}>{service.service_name}</option>)}
          </select>
          <span id="provider-schedule-service-help" className="mt-1 block text-xs font-normal text-[#7f9d94]">{servicesQuery.isError ? copy.serviceLoadError : servicesQuery.isPending ? copy.serviceLoading : servicesQuery.data?.length ? "" : copy.serviceUnavailable}</span>
        </label>
      </div>

      {!identityAvailable ? <div className="mt-5 rounded-2xl border border-[#f0dfb2] bg-[#fffaf0] px-4 py-5" role="status"><p className="font-bold text-[#805900]">{providerServiceCopy.identityUnavailableTitle}</p><p className="mt-1 text-sm text-[#805900]">{copy.identityDescription}</p></div> : scheduleQuery.isPending ? <ScheduleState title={copy.loading} description={copy.loadingDescription} loading /> : scheduleQuery.isError ? <ScheduleState title={copy.errorTitle} description={copy.errorDescription} role="alert" action={<button type="button" onClick={() => void scheduleQuery.refetch()} className="mt-4 h-10 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white">{providerServiceCopy.retry}</button>} /> : appointments.length === 0 ? <ScheduleState title={copy.emptyTitle} description={copy.emptyDescription} /> : (
        <div className="mt-5 space-y-3">
          {appointments.map((booking) => <article key={booking.id} className="rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-[#06201c]">{booking.service_name}</p><p className="mt-1 text-sm text-[#52736a]">{formatServiceBookingAppointment(booking.starts_at, booking.ends_at, booking.timezone, null)}</p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-bold text-[#16825b]">{formatServiceBookingEnum(booking.status)}</span><button type="button" onClick={() => setSelectedBookingId(booking.id)} className="rounded-full border border-[#b8d8cc] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]">{providerServiceCopy.viewDetails}</button></div></div><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">Booking</dt><dd className="mt-1 break-all font-mono text-xs text-[#31594d]">{booking.id}</dd></div><div><dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">Customer</dt><dd className="mt-1 text-[#06201c]">{booking.customer.name || booking.customer.email || "Not provided"}</dd></div><div><dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">Payment</dt><dd className="mt-1 text-[#06201c]">{formatServiceBookingEnum(booking.payment_status)}</dd></div></dl></article>)}
        </div>
      )}

      {selectedBookingId ? (
        <div className="mt-5">
          <ProviderBookingDetailsPanel bookingId={selectedBookingId} onClearSelection={() => setSelectedBookingId(null)}>
            {(booking) => <ProviderSessionActionsPanel booking={booking} />}
          </ProviderBookingDetailsPanel>
        </div>
      ) : null}
    </section>
  );
}

function getDateRange(view: ProviderScheduleView, date: string) {
  if (view !== "week") return { from: date, to: date };
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  const mondayOffset = (day + 6) % 7;
  return { from: shiftProviderDate(date, -mondayOffset), to: shiftProviderDate(date, 6 - mondayOffset) };
}

function ScheduleState({ title, description, loading = false, role, action }: { title: string; description: string; loading?: boolean; role?: "status" | "alert"; action?: React.ReactNode }) {
  return <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] px-5 py-10 text-center" role={role ?? (loading ? "status" : undefined)}><p className="font-bold text-[#06201c]">{title}</p><p className="mt-2 text-sm text-[#52736a]">{description}</p>{action}</div>;
}
