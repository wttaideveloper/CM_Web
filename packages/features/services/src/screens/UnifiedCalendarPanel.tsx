"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";

import { formatServiceBookingEnum } from "../service-booking-management";
import { getUnifiedCalendarEntryDateKeys, listCalendarDates, getUnifiedCalendarRange, moveUnifiedCalendarDate, type UnifiedCalendarEntry, type UnifiedCalendarModule, type UnifiedCalendarView } from "../unified-calendar.models";
import { getUnifiedCalendar, unifiedCalendarErrorMessage, unifiedCalendarQueryKey, type UnifiedCalendarRole } from "../unified-calendar.service";
import type { ServiceProviderOption } from "../types/service-screen-config.types";
import type { ServiceDto } from "../types/service.types";

const DEFAULT_TIMEZONE = "Asia/Kolkata";
const STATUS_OPTIONS = ["pending", "pending_payment", "confirmed", "in_progress", "completed", "cancellation_requested", "cancelled", "expired", "no_show"] as const;
const MODULE_OPTIONS: readonly UnifiedCalendarModule[] = ["service", "event", "training"];
const PROVIDER_MODULE_OPTIONS: readonly UnifiedCalendarModule[] = ["service", "event", "training"];

type UnifiedCalendarPanelProps = {
  role: UnifiedCalendarRole;
  enterpriseId?: string;
  enterpriseName?: string;
  providerUserId?: string | null;
  serviceOptions?: readonly ServiceDto[];
  providerOptions?: readonly ServiceProviderOption[];
  providerOptionsLoadFailed?: boolean;
  providerOptionsErrorCode?: string | null;
  onRetryProviderOptions?: () => void;
};

function today(timeZone = DEFAULT_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "01";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function validDate(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today();
  try { getUnifiedCalendarRange("day", value); return value; } catch { return today(); }
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatShortDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatPeriodHeading(view: UnifiedCalendarView, selectedDate: string, dateFrom: string, dateTo: string): string {
  if (view === "month") {
    const [year, month, day] = selectedDate.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  }
  if (view === "day") return formatDate(selectedDate);
  const fromYear = dateFrom.slice(0, 4);
  return fromYear === dateTo.slice(0, 4) ? `${formatShortDate(dateFrom).replace(`, ${fromYear}`, "")} – ${formatShortDate(dateTo)}` : `${formatShortDate(dateFrom)} – ${formatShortDate(dateTo)}`;
}

function formatGridDateLabel(value: string, currentMonth: string): string {
  return value.startsWith(currentMonth) ? value.slice(-2) : formatShortDate(value).replace(/, \d{4}$/, "");
}

function localDateKey(value: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatClock(value: string, timeZone: string): string {
  try { return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(value)); } catch { return "Time unavailable"; }
}

function formatEntryTime(entry: UnifiedCalendarEntry, dateKey: string, timeZone: string): string {
  const startDate = localDateKey(entry.starts_at, timeZone);
  const endDate = localDateKey(entry.ends_at, timeZone);
  if (startDate === endDate) return formatTime(entry, timeZone);
  if (dateKey === startDate) return `Starts ${formatClock(entry.starts_at, timeZone)}`;
  if (dateKey === endDate) return `Ends ${formatClock(entry.ends_at, timeZone)}`;
  return "Continues";
}

function formatTime(entry: UnifiedCalendarEntry, timeZone = entry.timezone): string {
  try {
    if (localDateKey(entry.starts_at, timeZone) !== localDateKey(entry.ends_at, timeZone)) return "Multi-day event";
    const formatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone });
    return `${formatter.format(new Date(entry.starts_at))} – ${formatter.format(new Date(entry.ends_at))}`;
  } catch { return "Time unavailable"; }
}

function isAggregateEventOrTraining(entry: UnifiedCalendarEntry): boolean {
  return (entry.module === "event" && entry.kind === "event") || (entry.module === "training" && entry.kind === "training" && entry.session_id === null);
}

export function getUnifiedCalendarEntryDisplayDateKeys(entry: UnifiedCalendarEntry, timezone: string): string[] {
  if (isAggregateEventOrTraining(entry)) {
    return [...new Set([localDateKey(entry.starts_at, timezone), localDateKey(entry.ends_at, timezone)])];
  }
  return getUnifiedCalendarEntryDateKeys(entry, timezone);
}

function entryDates(entry: UnifiedCalendarEntry, timezone: string): string[] {
  return getUnifiedCalendarEntryDisplayDateKeys(entry, timezone);
}

export function getUnifiedCalendarEntryDateRange(entry: UnifiedCalendarEntry, timezone: string): string {
  const startDate = localDateKey(entry.starts_at, timezone);
  const endDate = localDateKey(entry.ends_at, timezone);
  if (startDate === endDate) return formatShortDate(startDate);
  return `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
}

export function getUnifiedCalendarOverview(entries: readonly UnifiedCalendarEntry[], selectedDate: string, timezone: string): { ongoing: UnifiedCalendarEntry[]; upcoming: UnifiedCalendarEntry[] } {
  const uniqueAggregateEntries = [...new Map(entries.filter(isAggregateEventOrTraining).map((entry) => {
    const identity = entry.module === "event" ? entry.event_id ?? entry.id : entry.training_id ?? entry.id;
    return [`${entry.module}:${identity}`, entry] as const;
  })).values()];
  const ongoing = uniqueAggregateEntries
    .filter((entry) => getUnifiedCalendarEntryDateKeys(entry, timezone).includes(selectedDate))
    .sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at) || left.id.localeCompare(right.id));
  const upcoming = uniqueAggregateEntries
    .filter((entry) => localDateKey(entry.starts_at, timezone) > selectedDate)
    .sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at) || left.id.localeCompare(right.id))
    .slice(0, 3);
  return { ongoing, upcoming };
}

export function safeDetailPath(entry: UnifiedCalendarEntry): string | null {
  if (entry.detail_path && entry.detail_path.startsWith("/admin/") && !entry.detail_path.includes("://") && !entry.detail_path.includes("\\") && !entry.detail_path.includes("..")) {
    if (entry.module === "service" && entry.detail_path.startsWith("/admin/services/bookings")) return entry.detail_path;
    if (entry.module === "event" && entry.detail_path.startsWith("/admin/events/")) return entry.detail_path;
    if (entry.module === "training" && entry.detail_path.startsWith("/admin/trainings/")) return entry.detail_path;
  }
  if (entry.module === "service" && entry.booking_ids[0]) return `/admin/services/bookings?tab=bookings&booking_id=${encodeURIComponent(entry.booking_ids[0])}`;
  if (entry.module === "event" && entry.event_id) return `/admin/events/${encodeURIComponent(entry.event_id)}${entry.session_id ? `?session_id=${encodeURIComponent(entry.session_id)}` : ""}`;
  if (entry.module === "training" && entry.training_id) return `/admin/trainings/${encodeURIComponent(entry.training_id)}${entry.session_id ? `?session_id=${encodeURIComponent(entry.session_id)}` : ""}`;
  return null;
}

export function UnifiedCalendarPanel({ role, enterpriseId, enterpriseName, providerUserId, serviceOptions = [], providerOptions = [], providerOptionsLoadFailed = false, providerOptionsErrorCode = null, onRetryProviderOptions }: UnifiedCalendarPanelProps) {
  const { t } = useTranslation("physicianOnboarding");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const allowedModules = role === "provider" ? PROVIDER_MODULE_OPTIONS : MODULE_OPTIONS;
  const [view, setView] = useState<UnifiedCalendarView>(searchParams.get("view") === "week" || searchParams.get("view") === "day" ? searchParams.get("view") as UnifiedCalendarView : "month");
  const [selectedDate, setSelectedDate] = useState(() => validDate(searchParams.get("date")));
  const [moduleFilter, setModuleFilter] = useState<UnifiedCalendarModule | "all">((allowedModules as readonly string[]).includes(searchParams.get("module") ?? "") ? searchParams.get("module") as UnifiedCalendarModule : "all");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") ?? "all");
  const [providerFilter, setProviderFilter] = useState(searchParams.get("provider_id") ?? "");
  const [serviceFilter, setServiceFilter] = useState(searchParams.get("service_id") ?? "");
  const [includeCancelled, setIncludeCancelled] = useState(searchParams.get("include_cancelled") === "true");
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    const nextView = searchParams.get("view");
    const nextModule = searchParams.get("module");
    setView(nextView === "week" || nextView === "day" || nextView === "month" ? nextView : "month");
    setSelectedDate(validDate(searchParams.get("date")));
    setModuleFilter((allowedModules as readonly string[]).includes(nextModule ?? "") ? nextModule as UnifiedCalendarModule : "all");
    setStatusFilter(searchParams.get("status") ?? "all");
    setProviderFilter(searchParams.get("provider_id") ?? "");
    setServiceFilter(searchParams.get("service_id") ?? "");
    setIncludeCancelled(searchParams.get("include_cancelled") === "true");
  }, [allowedModules, searchParams]);
  const activeFilterSummary = useMemo(() => {
    const summary: string[] = [];
    if (moduleFilter !== "all") summary.push(formatServiceBookingEnum(moduleFilter));
    if (statusFilter !== "all") summary.push(formatServiceBookingEnum(statusFilter));
    if (providerFilter) summary.push(providerOptions.find((provider) => provider.id === providerFilter)?.fullName ?? "Provider");
    if (serviceFilter) summary.push(serviceOptions.find((service) => service.id === serviceFilter)?.service_name ?? "Service");
    if (includeCancelled) summary.push("Include cancelled");
    return summary;
  }, [includeCancelled, moduleFilter, providerFilter, providerOptions, serviceFilter, serviceOptions, statusFilter]);
  const range = useMemo(() => getUnifiedCalendarRange(view, selectedDate), [selectedDate, view]);
  const request = useMemo(() => ({ role, enterpriseId, dateFrom: range.dateFrom, dateTo: range.dateTo, timezone: DEFAULT_TIMEZONE, modules: moduleFilter === "all" ? undefined : [moduleFilter], providerId: role === "enterprise" ? providerFilter || undefined : undefined, serviceId: serviceFilter || undefined, includeCancelled }), [enterpriseId, includeCancelled, moduleFilter, providerFilter, range.dateFrom, range.dateTo, role, serviceFilter, view]);
  const query = useQuery({ queryKey: unifiedCalendarQueryKey(request), queryFn: ({ signal }) => getUnifiedCalendar(request, signal), enabled: role === "provider" ? Boolean(providerUserId) : Boolean(enterpriseId), staleTime: 15_000, retry: false });
  const timezone = query.data?.timezone ?? DEFAULT_TIMEZONE;
  const todayDate = today(timezone);
  const visibleEntries = useMemo(() => (query.data?.items ?? []).filter((entry) => allowedModules.includes(entry.module) && (moduleFilter === "all" || entry.module === moduleFilter) && (statusFilter === "all" || entry.status === statusFilter)), [allowedModules, moduleFilter, query.data?.items, statusFilter]);
  const overview = useMemo(() => getUnifiedCalendarOverview(visibleEntries, selectedDate, timezone), [selectedDate, timezone, visibleEntries]);
  const statusOptions = useMemo(() => [...new Set([...STATUS_OPTIONS, ...(query.data?.items ?? []).map((entry) => entry.status)])], [query.data?.items]);
  const dates = useMemo(() => listCalendarDates(range.dateFrom, range.dateTo), [range.dateFrom, range.dateTo]);
  const updateUrl = (next: { view?: UnifiedCalendarView; date?: string; module?: string; status?: string; provider_id?: string; service_id?: string; include_cancelled?: boolean }) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(next).forEach(([key, value]) => { if (!value || value === "all" || (key === "include_cancelled" && value !== true)) params.delete(key); else params.set(key, String(value)); });
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };
  const changeView = (next: UnifiedCalendarView) => { setView(next); updateUrl({ view: next }); };
  const changeDate = (next: string, nextView = view) => { setSelectedDate(next); setView(nextView); updateUrl({ date: next, view: nextView }); };
  const openEntry = (entry: UnifiedCalendarEntry) => { const path = safeDetailPath(entry); if (path) router.push(path); };
  const filteredByDate = (date: string) => visibleEntries.filter((entry) => entryDates(entry, timezone).includes(date)).sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at) || left.id.localeCompare(right.id));

  return <section className="space-y-5" aria-label="Unified Calendar">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7f9d94]">Calendar</p><h1 className="text-2xl font-bold text-[#06201c]">Unified Calendar</h1><p className="mt-1 text-sm text-[#52736a]">{enterpriseName ? `Review authorized Services, Events and Trainings for ${enterpriseName}.` : "Review your authorized scheduled items."}</p></div><span className="text-sm font-semibold text-[#52736a]">{formatDate(selectedDate)}</span></div>
    <div className="rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold text-[#06201c]">Calendar Filters</p>
          <p className="mt-1 text-xs text-[#52736a]" aria-live="polite">{activeFilterSummary.length > 0 ? `${activeFilterSummary.length} active: ${activeFilterSummary.join(" · ")}` : "No filters applied"}</p>
        </div>
        <button type="button" aria-expanded={filtersOpen} aria-controls="unified-calendar-filters" onClick={() => setFiltersOpen((open) => !open)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{filtersOpen ? "Hide Filters" : "Show Filters"}</button>
      </div>
      {filtersOpen ? <div id="unified-calendar-filters" className="grid gap-3 border-t border-[#e1ebe6] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-bold text-[#52736a]">Module<select value={moduleFilter} onChange={(event) => { const value = event.target.value as UnifiedCalendarModule | "all"; setModuleFilter(value); updateUrl({ module: value }); }} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]"><option value="all">All modules</option>{allowedModules.map((module) => <option key={module} value={module}>{formatServiceBookingEnum(module)}</option>)}</select></label>
        <label className="text-xs font-bold text-[#52736a]">Status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); updateUrl({ status: event.target.value }); }} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]"><option value="all">All statuses</option>{statusOptions.map((status) => <option key={status} value={status}>{formatServiceBookingEnum(status)}</option>)}</select></label>
        {role === "enterprise" ? <label className="text-xs font-bold text-[#52736a]">Provider<select value={providerFilter} onChange={(event) => { setProviderFilter(event.target.value); updateUrl({ provider_id: event.target.value }); }} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]"><option value="">All Providers</option>{providerOptions.map((provider) => <option key={provider.id} value={provider.id}>{provider.fullName}</option>)}</select></label> : null}
        <label className="text-xs font-bold text-[#52736a]">Service<select value={serviceFilter} onChange={(event) => { setServiceFilter(event.target.value); updateUrl({ service_id: event.target.value }); }} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]"><option value="">All Services</option>{serviceOptions.map((service) => <option key={service.id} value={service.id}>{service.service_name}</option>)}</select></label>
        <label className="flex items-center gap-2 self-end text-sm font-semibold text-[#31594d]"><input type="checkbox" checked={includeCancelled} onChange={(event) => { setIncludeCancelled(event.target.checked); updateUrl({ include_cancelled: event.target.checked }); }} /> Include cancelled</label>
      </div> : null}
      {providerOptionsLoadFailed && role === "enterprise" ? (
        <div role="alert" className="border-t border-[#e1ebe6] px-4 py-3 text-sm text-[#52736a]">
          <p className="font-semibold">
            {providerOptionsErrorCode === "PROVIDER_SUSPENDED"
              ? t("services.providerSuspended")
              : providerOptionsErrorCode === "ENTERPRISE_INACTIVE"
                ? t("services.enterpriseInactive")
                : providerOptionsErrorCode === "PROVIDER_NOT_APPROVED"
                  ? t("services.providerNotApproved")
                  : providerOptionsErrorCode === "PROVIDER_CHECK_UNAVAILABLE"
                    ? t("services.providerCheckUnavailable")
                    : providerOptionsErrorCode === "PROVIDER_FORBIDDEN"
                      ? t("services.providerForbidden")
                      : providerOptionsErrorCode === "ENTERPRISE_NOT_FOUND"
                        ? t("services.enterpriseNotFound")
                        : t("services.providerOptionsLoadFailed")}
          </p>
          {providerOptionsErrorCode !== "PROVIDER_SUSPENDED"
            && providerOptionsErrorCode !== "ENTERPRISE_INACTIVE"
            && providerOptionsErrorCode !== "PROVIDER_NOT_APPROVED"
            && onRetryProviderOptions ? (
              <button type="button" onClick={onRetryProviderOptions} className="mt-1 font-semibold underline">
                {t("services.retryEligibleProviders")}
              </button>
            ) : null}
        </div>
      ) : null}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => changeDate(today(timezone))} className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58]">Today</button><button type="button" onClick={() => changeDate(moveUnifiedCalendarDate(view, selectedDate, -1))} className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a]">Previous</button><button type="button" onClick={() => changeDate(moveUnifiedCalendarDate(view, selectedDate, 1))} className="h-9 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a]">Next</button></div><div className="flex gap-1 rounded-full bg-[#f4faf7] p-1">{(["month", "week", "day"] as const).map((item) => <button key={item} type="button" onClick={() => changeView(item)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === item ? "bg-white text-[#1f6a58] shadow-sm" : "text-[#52736a]"}`}>{formatServiceBookingEnum(item)}</button>)}</div></div>
    {query.data ? <div className="grid gap-3 lg:grid-cols-2">
      <CalendarOverviewSection title="Ongoing" description={`Scheduled on ${formatShortDate(selectedDate)}`} entries={overview.ongoing} emptyMessage="No aggregate Events or Trainings cover the selected date." timezone={timezone} onOpen={openEntry} />
      <CalendarOverviewSection title="Upcoming" description="Nearest aggregate items in the loaded calendar range" entries={overview.upcoming} emptyMessage="No upcoming aggregate Events or Trainings in the loaded range." timezone={timezone} onOpen={openEntry} />
    </div> : null}
    {query.isPending ? <p role="status" className="rounded-2xl border border-[#e1ebe6] bg-white p-8 text-center text-sm text-[#52736a]">Loading calendar...</p> : null}
    {query.isError ? <div role="alert" className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]"><p>{unifiedCalendarErrorMessage(query.error, role)}</p><button type="button" onClick={() => void query.refetch()} className="mt-3 rounded-full border border-[#d8a7a0] px-4 py-2 font-semibold">Retry</button></div> : null}
    {query.data && visibleEntries.length === 0 ? <p className="rounded-2xl border border-dashed border-[#d7e5df] bg-white p-8 text-center text-sm text-[#52736a]">No scheduled items match the selected filters.</p> : null}
    {query.data && visibleEntries.length > 0 ? <div className="overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm"><h2 className="border-b border-[#e1ebe6] px-4 py-3 text-lg font-bold text-[#06201c]">{formatPeriodHeading(view, selectedDate, range.dateFrom, range.dateTo)}</h2>{view === "day" ? <div className={`space-y-2 p-4 ${selectedDate === todayDate ? "bg-[#f5faf7] ring-1 ring-inset ring-[#8fb9a9] dark:bg-[#172823]" : ""}`}><p className="text-xs font-bold uppercase tracking-[0.1em] text-[#52736a]"><span className="mr-2 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#1f6a58] px-1 text-white">{formatGridDateLabel(selectedDate, selectedDate.slice(0, 7))}</span>{selectedDate === todayDate ? "Today" : "Selected day"}</p>{filteredByDate(selectedDate).map((entry) => <CalendarEntry key={entry.id} entry={entry} dateKey={selectedDate} timeZone={timezone} onOpen={openEntry} />)}</div> : <div className="grid grid-cols-1 gap-px bg-[#e1ebe6] md:grid-cols-7"><div className="hidden bg-[#f9fcfa] px-2 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-[#7f9d94] md:col-span-7 md:grid md:grid-cols-7">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>{dates.map((date) => <CalendarDateCell key={date} date={date} currentMonth={selectedDate.slice(0, 7)} todayDate={todayDate} selectedDate={selectedDate} view={view} entries={filteredByDate(date)} timeZone={timezone} onSelect={changeDate} onOpen={openEntry} />)}</div>}</div> : null}
    {query.data?.legend?.length ? <p className="text-xs text-[#7f9d94]">Legend: {query.data.legend.map(({ key, label }) => `${label} (${key})`).join(" · ")}</p> : null}
  </section>;
}

function CalendarOverviewSection({ title, description, entries, emptyMessage, timezone, onOpen }: { title: string; description: string; entries: readonly UnifiedCalendarEntry[]; emptyMessage: string; timezone: string; onOpen: (entry: UnifiedCalendarEntry) => void }) {
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-3 shadow-sm" aria-label={`${title} calendar overview`}>
    <div className="flex items-start justify-between gap-3 border-b border-[#edf3f0] pb-2"><div><h2 className="text-base font-bold text-[#06201c]">{title}</h2><p className="mt-0.5 text-xs text-[#52736a]">{description}</p></div><span className="rounded-full bg-[#f4faf7] px-2 py-1 text-xs font-bold text-[#1f6a58]">{entries.length}</span></div>
    {entries.length > 0 ? <div className="mt-2 grid gap-2 sm:grid-cols-2">{entries.map((entry) => <button key={`${entry.module}:${entry.id}`} type="button" onClick={() => onOpen(entry)} className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-2.5 text-left hover:border-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]"><span className="block truncate text-sm font-bold text-[#06201c]">{entry.title}</span><span className="mt-0.5 block text-xs font-semibold text-[#1f6a58]">{formatServiceBookingEnum(entry.module)}</span><span className="mt-0.5 block text-xs text-[#52736a]">{getUnifiedCalendarEntryDateRange(entry, timezone)}</span></button>)}</div> : <p className="mt-2 text-xs text-[#52736a]">{emptyMessage}</p>}
  </section>;
}

function CalendarDateCell({ date, currentMonth, todayDate, selectedDate, view, entries, timeZone, onSelect, onOpen }: {
  date: string;
  currentMonth: string;
  todayDate: string;
  selectedDate: string;
  view: UnifiedCalendarView;
  entries: readonly UnifiedCalendarEntry[];
  timeZone: string;
  onSelect: (date: string, view?: UnifiedCalendarView) => void;
  onOpen: (entry: UnifiedCalendarEntry) => void;
}) {
  const isToday = date === todayDate;
  const isSelected = date === selectedDate;
  const isAdjacent = view === "month" && !date.startsWith(currentMonth);
  const cellLabel = entries[0] ? `${formatDate(date)}; ${formatEntryTime(entries[0], date, timeZone)}` : formatDate(date);
  return <div data-calendar-date={date} data-adjacent={isAdjacent ? "true" : "false"} className={`min-h-32 p-2 ${isAdjacent ? "bg-[#f5faf7] dark:bg-[#172823]" : "bg-white dark:bg-[#10201c]"} ${isToday ? "ring-1 ring-inset ring-[#8fb9a9]" : ""}`}>
    <button type="button" aria-label={cellLabel} aria-current={isToday ? "date" : undefined} onClick={() => onSelect(date, "day")} className="text-left text-xs font-bold text-[#52736a] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]"><span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1 ${isToday ? "bg-[#1f6a58] text-white" : isSelected ? "ring-2 ring-[#8fb9a9]" : isAdjacent ? "text-[#9bb2aa]" : "text-[#52736a]"}`}>{formatGridDateLabel(date, currentMonth)}</span></button>
    <div className="mt-2 space-y-1">{entries.slice(0, view === "month" ? 3 : undefined).map((entry) => <CalendarEntry key={`${date}-${entry.id}`} entry={entry} dateKey={date} timeZone={timeZone} compact onOpen={onOpen} />)}{view === "month" && entries.length > 3 ? <button type="button" onClick={() => onSelect(date, "day")} className="text-xs font-bold text-[#1f6a58]">+{entries.length - 3} more scheduled items</button> : null}</div>
  </div>;
}

function CalendarEntry({ entry, dateKey, timeZone = entry.timezone, compact = false, onOpen }: { entry: UnifiedCalendarEntry; compact?: boolean; dateKey: string; timeZone?: string; onOpen: (entry: UnifiedCalendarEntry) => void }) {
  const entryTime = formatEntryTime(entry, dateKey, timeZone);
  const status = formatServiceBookingEnum(entry.status);
  const module = formatServiceBookingEnum(entry.module);
  return <button type="button" onClick={() => onOpen(entry)} aria-label={`${entry.title}; ${entryTime}; ${module}; ${status}`} className={`w-full rounded-lg border border-[#d7e5df] bg-[#f9fcfa] text-left hover:border-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58] ${compact ? "p-1.5" : "p-3"}`}><span className="block truncate text-xs font-bold text-[#06201c]">{entry.title}</span><span className="mt-0.5 block text-[11px] text-[#52736a]">{entryTime} · {module} · {status}</span>{!compact && entry.attendees.registered !== null ? <span className="mt-1 block text-xs text-[#52736a]">{entry.attendees.registered}{entry.attendees.capacity !== null ? ` / ${entry.attendees.capacity}` : ""} attendees</span> : null}</button>;
}
