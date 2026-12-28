"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  getCalendarEntryDateKeys,
  getServiceBookingCalendarRange,
  getUpcomingCalendarEntry,
  listCalendarDates,
  moveServiceBookingCalendarDate,
  type ServiceBookingCalendarEntry,
  type ServiceBookingCalendarView,
} from "../service-booking-calendar.models.ts";
import {
  enterpriseServiceBookingCalendarQueryKey,
  getEnterpriseServiceBookingCalendar,
  getProviderServiceBookingCalendar,
  providerServiceBookingCalendarQueryKey,
  serviceBookingCalendarErrorMessage,
} from "../service-booking-calendar.service";
import { formatServiceBookingEnum } from "../service-booking-management";
import { serviceBookingCopy } from "../service-booking-copy.en";
import type { ServiceProviderOptionsLoader } from "../types/service-screen-config.types";
import type { ServiceDto } from "../types/service.types";

const DEFAULT_TIMEZONE = "Asia/Kolkata";
const CALENDAR_STATUS_OPTIONS = ["pending", "confirmed", "in_progress", "completed", "no_show", "cancelled", "expired"] as const;

function readCalendarView(value: string | null, fallback: ServiceBookingCalendarView = "month"): ServiceBookingCalendarView {
  return value === "week" || value === "day" || value === "month" ? value : fallback;
}

function readCalendarDate(value: string | null): string | null {
  if (!value) return null;
  try {
    getServiceBookingCalendarRange("day", value);
    return value;
  } catch {
    return null;
  }
}

function readCalendarStatus(value: string | null): string {
  return value && CALENDAR_STATUS_OPTIONS.includes(value as (typeof CALENDAR_STATUS_OPTIONS)[number]) ? value : "";
}

type ServiceBookingCalendarPanelProps = {
  enterpriseId: string;
  enabled: boolean;
  serviceOptions: readonly ServiceDto[];
  providerOptionsLoader?: ServiceProviderOptionsLoader;
  providerUserId?: string | null;
  scope?: "enterprise" | "provider";
  defaultView?: ServiceBookingCalendarView;
  urlParamPrefix?: string;
  onSelectBooking: (bookingId: string) => void;
  title?: string;
  description?: string;
};

/** Renders the read-only Enterprise Service Booking calendar from the dedicated range API. */
export function ServiceBookingCalendarPanel({ enterpriseId, enabled, serviceOptions, providerOptionsLoader, providerUserId, scope = "enterprise", defaultView = "month", urlParamPrefix = "calendar_", onSelectBooking, title = serviceBookingCopy.calendar.title, description = serviceBookingCopy.calendar.description }: ServiceBookingCalendarPanelProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const calendarParam = (name: string) => `${urlParamPrefix}${name}`;
  const [view, setView] = useState<ServiceBookingCalendarView>(() => readCalendarView(searchParams.get(calendarParam("view")), defaultView));
  const [selectedDate, setSelectedDate] = useState(() => readCalendarDate(searchParams.get(calendarParam("date"))) ?? getTodayInTimeZone(DEFAULT_TIMEZONE));
  const [serviceId, setServiceId] = useState(() => searchParams.get(calendarParam("service_id")) ?? "");
  const [providerId, setProviderId] = useState(() => searchParams.get(calendarParam("provider_id")) ?? "");
  const [status, setStatus] = useState(() => readCalendarStatus(searchParams.get(calendarParam("status"))));
  const [includeCancelled, setIncludeCancelled] = useState(() => searchParams.get(calendarParam("include_cancelled")) === "true");
  const effectiveIncludeCancelled = includeCancelled || status === "cancelled";
  const hasCalendarFilters = Boolean(serviceId || providerId || status || includeCancelled);

  useEffect(() => {
    setView(readCalendarView(searchParams.get(calendarParam("view")), defaultView));
    setSelectedDate(readCalendarDate(searchParams.get(calendarParam("date"))) ?? getTodayInTimeZone(DEFAULT_TIMEZONE));
    setServiceId(searchParams.get(calendarParam("service_id")) ?? "");
    setProviderId(searchParams.get(calendarParam("provider_id")) ?? "");
    setStatus(readCalendarStatus(searchParams.get(calendarParam("status"))));
    setIncludeCancelled(searchParams.get(calendarParam("include_cancelled")) === "true");
  }, [defaultView, searchParams, urlParamPrefix]);

  const updateCalendarState = (next: Partial<{ view: ServiceBookingCalendarView; selectedDate: string; serviceId: string; providerId: string; status: string; includeCancelled: boolean }>) => {
    const nextView = next.view ?? view;
    const nextDate = next.selectedDate ?? selectedDate;
    const nextServiceId = next.serviceId ?? serviceId;
    const nextProviderId = next.providerId ?? providerId;
    const nextStatus = next.status ?? status;
    const nextIncludeCancelled = next.includeCancelled ?? includeCancelled;
    setView(nextView);
    setSelectedDate(nextDate);
    setServiceId(nextServiceId);
    setProviderId(nextProviderId);
    setStatus(nextStatus);
    setIncludeCancelled(nextIncludeCancelled);

    const nextSearchParams = new URLSearchParams(searchParams.toString());
    if (scope === "provider") nextSearchParams.set("tab", "schedule");
    nextSearchParams.set(calendarParam("view"), nextView);
    nextSearchParams.set(calendarParam("date"), nextDate);
    nextSearchParams.delete(calendarParam("service_id"));
    nextSearchParams.delete(calendarParam("provider_id"));
    nextSearchParams.delete(calendarParam("status"));
    nextSearchParams.delete(calendarParam("include_cancelled"));
    if (nextServiceId) nextSearchParams.set(calendarParam("service_id"), nextServiceId);
    if (scope === "enterprise" && nextProviderId) nextSearchParams.set(calendarParam("provider_id"), nextProviderId);
    if (nextStatus) nextSearchParams.set(calendarParam("status"), nextStatus);
    if (nextIncludeCancelled || nextStatus === "cancelled") nextSearchParams.set(calendarParam("include_cancelled"), "true");
    router.push(`${pathname}?${nextSearchParams.toString()}`, { scroll: false });
  };
  const range = useMemo(() => getServiceBookingCalendarRange(view, selectedDate), [selectedDate, view]);
  const providerOptionsQuery = useQuery({
    queryKey: ["enterprise-service-booking-calendar-provider-options", enterpriseId],
    queryFn: () => providerOptionsLoader ? providerOptionsLoader(enterpriseId) : Promise.resolve([]),
    enabled: Boolean(scope === "enterprise" && enabled && enterpriseId && providerOptionsLoader),
    staleTime: 60_000,
    retry: false,
  });
  const enterpriseCalendarRequest = {
    enterpriseId,
    dateFrom: range.dateFrom,
    dateTo: range.dateTo,
    timezone: DEFAULT_TIMEZONE,
    providerId: providerId || undefined,
    serviceId: serviceId || undefined,
    statuses: status ? [status] : undefined,
    includeCancelled: effectiveIncludeCancelled,
  } as const;
  const providerCalendarRequest = {
    dateFrom: range.dateFrom,
    dateTo: range.dateTo,
    timezone: DEFAULT_TIMEZONE,
    serviceId: serviceId || undefined,
    statuses: status ? [status] : undefined,
    includeCancelled: effectiveIncludeCancelled,
  } as const;
  const calendarQuery = useQuery({
    queryKey: scope === "provider" ? providerServiceBookingCalendarQueryKey(providerCalendarRequest) : enterpriseServiceBookingCalendarQueryKey(enterpriseCalendarRequest),
    queryFn: ({ signal }) => scope === "provider" ? getProviderServiceBookingCalendar(providerCalendarRequest, signal) : getEnterpriseServiceBookingCalendar(enterpriseCalendarRequest, signal),
    enabled: Boolean(enabled && enterpriseId && (scope === "enterprise" || providerUserId)),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const calendarTimezone = calendarQuery.data?.timezone ?? DEFAULT_TIMEZONE;
  const entriesByDate = useMemo(() => groupEntriesByDate(calendarQuery.data?.items ?? [], calendarTimezone), [calendarQuery.data?.items, calendarTimezone]);
  const displayedDates = useMemo(() => listCalendarDates(range.dateFrom, range.dateTo), [range.dateFrom, range.dateTo]);

  const moveRange = (direction: -1 | 1) => {
    updateCalendarState({ selectedDate: moveServiceBookingCalendarDate(view, selectedDate, direction) });
  };

  return (
    <section id={scope === "provider" ? "provider-service-booking-calendar" : "service-booking-tabpanel-calendar"} role="region" aria-label={scope === "provider" ? "Provider Service Appointment Calendar" : undefined} aria-labelledby={scope === "enterprise" ? "service-booking-tab-calendar" : undefined} className="space-y-4" hidden={!enabled}>
      <div className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm dark:border-[#29463d] dark:bg-[#10201d]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-xl font-bold text-[#06201c] dark:text-[#eef7f3]">{title}</h3>
            <p className="mt-1 text-sm text-[#52736a] dark:text-[#b6cec4]">{description} Timezone: {calendarTimezone}.</p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Calendar view">
            {(["month", "week", "day"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={view === option} onClick={() => updateCalendarState({ view: option })} className={`rounded-full px-3 py-2 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${view === option ? "bg-[#1f6a58] text-white" : "border border-[#d7e5df] text-[#1f6a58] dark:border-[#40645a] dark:text-[#b6cec4]"}`}>
                {serviceBookingCopy.calendar.views[option]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-[#edf3f0] pt-3 dark:border-[#29463d]">
          <h4 className="text-lg font-bold text-[#06201c] dark:text-[#eef7f3]">{formatCalendarPeriodHeading(view, selectedDate, range.dateFrom, range.dateTo)}</h4>
          <span className="text-xs font-semibold text-[#52736a] dark:text-[#b6cec4]">{selectedDate === getTodayInTimeZone(calendarTimezone) ? "Today" : `Today: ${formatShortCalendarDate(getTodayInTimeZone(calendarTimezone))}`}</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-[#52736a]">
            <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{serviceBookingCopy.serviceFilterLabel}</span>
            <select value={serviceId} onChange={(event) => updateCalendarState({ serviceId: event.target.value })} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] dark:border-[#40645a] dark:bg-[#162923] dark:text-[#eef7f3]">
              <option value="">{serviceBookingCopy.allServices}</option>
              {serviceOptions.map((service) => <option key={service.id} value={service.id}>{service.service_name}</option>)}
            </select>
          </label>
          {scope === "enterprise" ? <label className="text-sm font-semibold text-[#52736a]">
            <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{serviceBookingCopy.calendar.provider}</span>
            <select value={providerId} onChange={(event) => updateCalendarState({ providerId: event.target.value })} disabled={providerOptionsQuery.isPending || providerOptionsQuery.isError || !providerOptionsQuery.data?.length} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] disabled:opacity-60 dark:border-[#40645a] dark:bg-[#162923] dark:text-[#eef7f3]">
              <option value="">{providerOptionsQuery.isError ? serviceBookingCopy.calendar.providerUnavailable : serviceBookingCopy.calendar.allProviders}</option>
              {providerOptionsQuery.data?.map((provider) => <option key={provider.userId || provider.id} value={provider.userId || provider.id}>{provider.fullName}</option>)}
            </select>
          </label> : null}
          {scope === "enterprise" && providerOptionsQuery.isError ? (
            <div role="alert" className="col-span-full rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]">
              {providerOptionsQuery.error instanceof Error
                && providerOptionsQuery.error.message === "PROVIDER_SUSPENDED"
                ? serviceBookingCopy.calendar.providerSuspended
                : providerOptionsQuery.error instanceof Error
                  && providerOptionsQuery.error.message === "ENTERPRISE_INACTIVE"
                  ? serviceBookingCopy.calendar.enterpriseInactive
                  : providerOptionsQuery.error instanceof Error
                    && providerOptionsQuery.error.message === "PROVIDER_NOT_APPROVED"
                    ? serviceBookingCopy.calendar.providerNotApproved
                    : providerOptionsQuery.error instanceof Error
                      && providerOptionsQuery.error.message === "PROVIDER_CHECK_UNAVAILABLE"
                      ? serviceBookingCopy.calendar.providerCheckUnavailable
                      : providerOptionsQuery.error instanceof Error
                        && providerOptionsQuery.error.message === "PROVIDER_FORBIDDEN"
                        ? serviceBookingCopy.calendar.providerForbidden
                      : providerOptionsQuery.error instanceof Error
                        && providerOptionsQuery.error.message === "ENTERPRISE_NOT_FOUND"
                        ? serviceBookingCopy.calendar.enterpriseNotFound
                      : serviceBookingCopy.calendar.providerUnavailable}
              {!(providerOptionsQuery.error instanceof Error
                && ["PROVIDER_SUSPENDED", "ENTERPRISE_INACTIVE", "PROVIDER_NOT_APPROVED"].includes(providerOptionsQuery.error.message)) ? (
                <button type="button" onClick={() => void providerOptionsQuery.refetch()} className="ml-2 font-semibold underline">
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}
          <label className="text-sm font-semibold text-[#52736a]">
            <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{serviceBookingCopy.statusLabel}</span>
            <select value={status} onChange={(event) => updateCalendarState({ status: event.target.value })} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] dark:border-[#40645a] dark:bg-[#162923] dark:text-[#eef7f3]">
              <option value="">{serviceBookingCopy.calendar.allStatuses}</option>
              {CALENDAR_STATUS_OPTIONS.map((option) => <option key={option} value={option}>{formatServiceBookingEnum(option)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pt-5 text-sm font-semibold text-[#52736a]">
            <input type="checkbox" checked={effectiveIncludeCancelled} onChange={(event) => updateCalendarState({ includeCancelled: event.target.checked })} disabled={status === "cancelled"} className="h-4 w-4 accent-[#1f6a58] disabled:opacity-60" />
            {serviceBookingCopy.calendar.includeCancelled}
          </label>
        </div>
        {hasCalendarFilters ? <div className="mt-3 flex justify-end"><button type="button" onClick={() => updateCalendarState({ serviceId: "", providerId: "", status: "", includeCancelled: false })} className="rounded-lg border border-[#cbded5] px-3 py-2 text-xs font-bold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] dark:border-[#40645a] dark:text-[#b6cec4]">{serviceBookingCopy.clearFilters}</button></div> : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => moveRange(-1)} className="h-10 rounded-xl border border-[#d7e5df] px-3 text-sm font-bold text-[#1f6a58]" aria-label={serviceBookingCopy.calendar.previous}>←</button>
            <button type="button" onClick={() => updateCalendarState({ selectedDate: getTodayInTimeZone(calendarTimezone) })} className="h-10 rounded-xl border border-[#d7e5df] px-3 text-sm font-bold text-[#1f6a58]">{serviceBookingCopy.calendar.today}</button>
            <button type="button" onClick={() => moveRange(1)} className="h-10 rounded-xl border border-[#d7e5df] px-3 text-sm font-bold text-[#1f6a58]" aria-label={serviceBookingCopy.calendar.next}>→</button>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-[#52736a]">
            <span>{serviceBookingCopy.calendar.selectedDate}</span>
            <input type="date" value={selectedDate} onChange={(event) => { if (event.target.value) updateCalendarState({ selectedDate: event.target.value }); }} className="h-10 rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c] dark:border-[#40645a] dark:bg-[#162923] dark:text-[#eef7f3]" />
          </label>
        </div>
        <p className="mt-2 text-xs text-[#7f9d94]" aria-live="polite">{range.dateFrom} – {range.dateTo} · {calendarQuery.data?.total ?? 0} bookings</p>
      </div>

      {calendarQuery.isPending ? <CalendarState title={serviceBookingCopy.calendar.loading} /> : calendarQuery.isError ? <CalendarState title={serviceBookingCalendarErrorMessage(calendarQuery.error, scope)} role="alert" action={<button type="button" onClick={() => void calendarQuery.refetch()} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white">{serviceBookingCopy.retry}</button>} /> : calendarQuery.data?.items.length === 0 ? <CalendarState title={serviceBookingCopy.calendar.empty} /> : view === "day" ? <DayView date={selectedDate} todayDate={getTodayInTimeZone(calendarTimezone)} entries={entriesByDate.get(selectedDate) ?? []} timeZone={calendarTimezone} onSelectBooking={onSelectBooking} /> : <><div className="hidden sm:block"><CalendarGrid view={view} dates={displayedDates} currentMonth={selectedDate.slice(0, 7)} todayDate={getTodayInTimeZone(calendarTimezone)} selectedDate={selectedDate} entriesByDate={entriesByDate} onSelectBooking={onSelectBooking} onSelectDate={(date) => updateCalendarState({ view: "day", selectedDate: date })} /></div><div className="sm:hidden"><CalendarAgenda view={view} dates={displayedDates} currentMonth={selectedDate.slice(0, 7)} todayDate={getTodayInTimeZone(calendarTimezone)} selectedDate={selectedDate} entriesByDate={entriesByDate} onSelectBooking={onSelectBooking} onSelectDate={(date) => updateCalendarState({ view: "day", selectedDate: date })} /></div></>}
    </section>
  );
}

function CalendarGrid({ view, dates, currentMonth, todayDate, selectedDate, entriesByDate, onSelectBooking, onSelectDate }: { view: "week" | "month"; dates: string[]; currentMonth: string; todayDate: string; selectedDate: string; entriesByDate: Map<string, ServiceBookingCalendarEntry[]>; onSelectBooking: (bookingId: string) => void; onSelectDate: (date: string) => void }) {
  const columns = view === "week" ? "grid-cols-7" : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7";
  const grid = <div className={`grid ${view === "week" ? "min-w-[720px]" : ""} ${columns} gap-2`} role="grid" aria-label={view === "week" ? "Service Booking week" : "Service Booking month"}>{dates.map((date) => <CalendarDay key={date} date={date} view={view} currentMonth={currentMonth} todayDate={todayDate} selectedDate={selectedDate} entries={entriesByDate.get(date) ?? []} onSelectBooking={onSelectBooking} onSelectDate={onSelectDate} />)}</div>;
  return view === "week" ? <div className="max-w-full overflow-x-auto" aria-label="Scrollable Service Booking week">{grid}</div> : grid;
}

function CalendarDay({ date, view, currentMonth, todayDate, selectedDate, entries, onSelectBooking, onSelectDate }: { date: string; view: "week" | "month"; currentMonth: string; todayDate: string; selectedDate: string; entries: ServiceBookingCalendarEntry[]; onSelectBooking: (bookingId: string) => void; onSelectDate: (date: string) => void }) {
  const visibleEntries = entries.slice(0, 3);
  const remaining = entries.length - visibleEntries.length;
  const isToday = date === todayDate;
  const isSelected = date === selectedDate;
  const isAdjacent = view === "month" && !date.startsWith(currentMonth);
  return <section role="gridcell" aria-label={date} data-calendar-date={date} data-adjacent={isAdjacent ? "true" : "false"} className={`min-h-[10rem] rounded-xl border p-2 ${isAdjacent ? "border-[#edf3f0] bg-[#f2f8f5] dark:border-[#29463d] dark:bg-[#172823]" : "border-[#e1ebe6] bg-[#f9fcfa] dark:border-[#29463d] dark:bg-[#14241f]"} ${isToday ? "ring-1 ring-inset ring-[#8fb9a9]" : ""}`}><button type="button" onClick={() => onSelectDate(date)} className="rounded px-1 text-left text-xs font-bold uppercase tracking-[0.08em] text-[#52736a] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] dark:text-[#b6cec4] dark:hover:text-[#eef7f3]" aria-label={`Show appointments for ${formatCalendarDateLabel(date)}`} aria-current={isToday ? "date" : undefined}><span className={`inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-1 ${isToday ? "bg-[#1f6a58] text-white" : isSelected ? "ring-2 ring-[#8fb9a9]" : isAdjacent ? "text-[#9bb2aa]" : "text-[#52736a]"}`}>{formatCalendarGridDateLabel(date, currentMonth)}</span></button><div className="mt-2 space-y-1.5">{visibleEntries.map((entry) => <CalendarEntryButton key={entry.id} entry={entry} onSelectBooking={onSelectBooking} />)}</div>{entries.length > 3 ? <button type="button" onClick={() => onSelectDate(date)} className="mt-2 text-xs font-bold text-[#1f6a58] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] dark:text-[#b6cec4]">+{remaining} more appointments</button> : null}</section>;
}

function CalendarAgenda({ view, dates, currentMonth, todayDate, selectedDate, entriesByDate, onSelectBooking, onSelectDate }: { view: "week" | "month"; dates: string[]; currentMonth: string; todayDate: string; selectedDate: string; entriesByDate: Map<string, ServiceBookingCalendarEntry[]>; onSelectBooking: (bookingId: string) => void; onSelectDate: (date: string) => void }) {
  const days = dates.map((date) => ({ date, entries: entriesByDate.get(date) ?? [] })).filter((day) => day.entries.length > 0);
  return <div className="space-y-3" aria-label="Service Booking agenda">{days.map(({ date, entries }) => { const isToday = date === todayDate; const isSelected = date === selectedDate; const isAdjacent = view === "month" && !date.startsWith(currentMonth); return <section key={date} data-calendar-date={date} data-adjacent={isAdjacent ? "true" : "false"} className={`rounded-xl border p-3 ${isAdjacent ? "border-[#edf3f0] bg-[#f2f8f5] dark:border-[#29463d] dark:bg-[#172823]" : "border-[#e1ebe6] bg-[#f9fcfa] dark:border-[#29463d] dark:bg-[#14241f]"} ${isToday ? "ring-1 ring-inset ring-[#8fb9a9]" : ""}`}><button type="button" onClick={() => onSelectDate(date)} className="rounded px-1 text-left text-sm font-bold uppercase tracking-[0.08em] text-[#52736a] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] dark:text-[#b6cec4] dark:hover:text-[#eef7f3]" aria-label={`Show appointments for ${formatCalendarDateLabel(date)}`} aria-current={isToday ? "date" : undefined}><span className={`inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-1 ${isToday ? "bg-[#1f6a58] text-white" : isSelected ? "ring-2 ring-[#8fb9a9]" : isAdjacent ? "text-[#9bb2aa]" : "text-[#52736a]"}`}>{formatCalendarGridDateLabel(date, currentMonth)}</span></button><div className="mt-2 space-y-2">{entries.map((entry) => <CalendarEntryButton key={entry.id} entry={entry} onSelectBooking={onSelectBooking} detailed />)}</div></section>; })}</div>;
}

function DayView({ date, todayDate, entries, timeZone, onSelectBooking }: { date: string; todayDate: string; entries: ServiceBookingCalendarEntry[]; timeZone: string; onSelectBooking: (bookingId: string) => void }) {
  const upcoming = getUpcomingCalendarEntry(entries, date, timeZone);
  const isToday = date === todayDate;
  return <section className={`rounded-2xl border bg-white p-4 dark:bg-[#10201d] ${isToday ? "border-[#8fb9a9] ring-1 ring-inset ring-[#8fb9a9] dark:border-[#8fb9a9]" : "border-[#e1ebe6] dark:border-[#29463d]"}`} aria-label={`Appointments for ${date}`}><h4 className="text-base font-bold text-[#06201c] dark:text-[#eef7f3]"><span className={`mr-2 inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm ${isToday ? "bg-[#1f6a58] text-white" : "ring-2 ring-[#8fb9a9]"}`}>{formatCalendarGridDateLabel(date, date.slice(0, 7))}</span>{isToday ? "Today" : formatCalendarDateLabel(date)}</h4>{upcoming ? <div className="mt-3 rounded-xl border border-[#cfe4da] bg-[#f4fbf7] p-3 dark:border-[#40645a] dark:bg-[#14241f]"><p className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a] dark:text-[#b6cec4]">Next appointment</p><div className="mt-2"><CalendarEntryButton entry={upcoming} onSelectBooking={onSelectBooking} detailed /></div></div> : entries.length ? <p className="mt-3 text-sm text-[#52736a] dark:text-[#b6cec4]">No more upcoming appointments for this day.</p> : null}<div className="mt-3 space-y-2">{entries.length ? entries.map((entry) => <CalendarEntryButton key={entry.id} entry={entry} onSelectBooking={onSelectBooking} detailed />) : <p className="py-8 text-center text-sm text-[#52736a] dark:text-[#b6cec4]">No appointments for this day.</p>}</div></section>;
}

function CalendarEntryButton({ entry, onSelectBooking, detailed = false }: { entry: ServiceBookingCalendarEntry; onSelectBooking: (bookingId: string) => void; detailed?: boolean }) {
  return <button type="button" onClick={() => onSelectBooking(entry.id)} className="block w-full rounded-lg border border-[#b8d8cc] bg-white p-2 text-left text-xs text-[#06201c] hover:border-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]" aria-label={`Open booking ${entry.reference || entry.id}`}><span className="font-bold text-[#1f6a58]">{formatEntryTime(entry)}</span><span className="ml-1 font-semibold">{entry.title}</span><span className="mt-1 block truncate text-[#52736a]">{entry.provider_name || serviceBookingCopy.noValue}</span>{detailed ? <span className="mt-1 block text-[#52736a]">{entry.customer_name || serviceBookingCopy.noValue} · {formatServiceBookingEnum(entry.status)}</span> : null}</button>;
}

function CalendarState({ title, role, action }: { title: string; role?: "status" | "alert"; action?: React.ReactNode }) {
  return <div className="rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] px-5 py-12 text-center dark:border-[#29463d] dark:bg-[#14241f]" role={role ?? "status"}><p className="font-bold text-[#06201c] dark:text-[#eef7f3]">{title}</p>{action}</div>;
}

function groupEntriesByDate(entries: readonly ServiceBookingCalendarEntry[], timeZone: string): Map<string, ServiceBookingCalendarEntry[]> {
  const grouped = new Map<string, ServiceBookingCalendarEntry[]>();
  entries.forEach((entry) => getCalendarEntryDateKeys(entry, timeZone).forEach((date) => {
    const current = grouped.get(date) ?? [];
    if (!current.some((item) => item.id === entry.id)) grouped.set(date, [...current, entry]);
  }));
  grouped.forEach((items, date) => grouped.set(date, [...items].sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at) || left.id.localeCompare(right.id))));
  return grouped;
}

function getTodayInTimeZone(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "01";
  return `${read("year")}-${read("month")}-${read("day")}`;
}

function formatCalendarDateLabel(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatShortCalendarDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatCalendarGridDateLabel(value: string, currentMonth: string): string {
  return value.startsWith(currentMonth) ? value.slice(-2) : formatCalendarDateLabel(value);
}

function formatCalendarPeriodHeading(view: ServiceBookingCalendarView, selectedDate: string, dateFrom: string, dateTo: string): string {
  if (view === "month") {
    const [year, month, day] = selectedDate.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  }
  if (view === "day") return formatLongCalendarDateLabel(selectedDate);
  const fromYear = dateFrom.slice(0, 4);
  const left = formatShortCalendarDate(dateFrom).replace(`, ${fromYear}`, "");
  const right = formatShortCalendarDateWithYear(dateTo);
  return fromYear === dateTo.slice(0, 4) ? `${left} – ${right}` : `${formatShortCalendarDateWithYear(dateFrom)} – ${right}`;
}

function formatLongCalendarDateLabel(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatShortCalendarDateWithYear(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatEntryTime(entry: Pick<ServiceBookingCalendarEntry, "starts_at" | "ends_at" | "timezone">): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: entry.timezone || DEFAULT_TIMEZONE });
    return `${formatter.format(new Date(entry.starts_at))} – ${formatter.format(new Date(entry.ends_at))}`;
  } catch {
    return "Time unavailable";
  }
}
