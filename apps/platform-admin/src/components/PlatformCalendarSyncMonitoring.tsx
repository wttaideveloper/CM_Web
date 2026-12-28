"use client";

import { useQuery } from "@tanstack/react-query";

import {
  getPlatformCalendarSyncOverview,
  platformCalendarSyncErrorMessage,
} from "@/lib/platform-calendar-sync-monitoring";
import PlatformIntegrationReadiness from "./PlatformIntegrationReadiness";
import PlatformMeetingProvidersPanel from "./PlatformMeetingProvidersPanel";

const OVERVIEW_QUERY_KEY = ["platform", "calendar-sync", "overview"] as const;

/** Renders read-only platform-wide Calendar Sync health without guessing opaque business fields. */
export default function PlatformCalendarSyncMonitoring() {
  const query = useQuery({
    queryKey: OVERVIEW_QUERY_KEY,
    queryFn: ({ signal }) => getPlatformCalendarSyncOverview(signal),
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: true,
  });

  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl space-y-5 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8" aria-busy={query.isFetching}>
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">Platform Monitoring</p>
        <h1 className="mt-1 text-2xl font-bold text-[#06201c]">Calendar Sync monitoring</h1>
        <p className="mt-1 max-w-3xl text-sm text-[#52736a]">Read-only visibility into business calendar connection and synchronization health.</p>
      </header>

      {query.isPending ? <LoadingState /> : null}
      {query.isError ? <ErrorState message={platformCalendarSyncErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : null}
      {query.data ? <OverviewContent overview={query.data} /> : null}
      <PlatformIntegrationReadiness />
      <PlatformMeetingProvidersPanel />
    </main>
  );
}

function LoadingState() {
  return <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Loading Calendar Sync monitoring"><div className="h-24 animate-pulse rounded-2xl bg-[#edf3f0]" /><div className="h-24 animate-pulse rounded-2xl bg-[#edf3f0]" /><div className="h-24 animate-pulse rounded-2xl bg-[#edf3f0]" /><div className="h-24 animate-pulse rounded-2xl bg-[#edf3f0]" /></section>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <section role="alert" className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-5 text-sm text-[#8f3b2f]"><p>{message}</p><button type="button" onClick={onRetry} className="mt-3 rounded-full border border-[#d8a7a0] px-4 py-2 font-semibold">Retry</button></section>;
}

function OverviewContent({ overview }: { overview: { connections: number; reconnect_needed: number; failed_items: number; businesses: readonly Record<string, unknown>[] } }) {
  return <>
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Calendar Sync summary">
      <MetricCard label="Connected businesses" value={overview.connections} />
      <MetricCard label="Reconnect needed" value={overview.reconnect_needed} warning={overview.reconnect_needed > 0} />
      <MetricCard label="Failed sync entries" value={overview.failed_items} warning={overview.failed_items > 0} />
      <MetricCard label="Businesses returned" value={overview.businesses.length} />
    </section>

    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="calendar-sync-businesses-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="calendar-sync-businesses-title" className="text-base font-bold text-[#06201c]">Business monitoring</h2>
          <p className="mt-1 text-sm text-[#52736a]">The aggregate endpoint returned {overview.businesses.length} business record{overview.businesses.length === 1 ? "" : "s"}.</p>
        </div>
        <span className="rounded-full bg-[#eef7f2] px-3 py-1 text-xs font-bold text-[#31594d]">Read-only</span>
      </div>
      {overview.businesses.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-[#cfe0d8] bg-[#f9fcfa] px-4 py-6 text-sm text-[#52736a]">No business Calendar Sync records were returned.</p> : <p className="mt-5 rounded-xl border border-[#e8d9a8] bg-[#fffaf0] px-4 py-4 text-sm text-[#805900]">Per-business fields are not displayed yet because the nested business schema is not verified. No business identity, status or failure detail is inferred from the opaque records.</p>}
    </section>

    <p className="text-xs text-[#7f9d94]">Super Admin monitoring does not expose Enterprise OAuth, resync, retry, disconnect or settings mutations.</p>
  </>;
}

function MetricCard({ label, value, warning = false }: { label: string; value: number; warning?: boolean }) {
  return <article className={`rounded-2xl border p-4 shadow-sm ${warning ? "border-[#e8d9a8] bg-[#fffaf0]" : "border-[#e1ebe6] bg-white"}`}><p className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">{label}</p><p className="mt-2 text-2xl font-bold text-[#06201c]">{value.toLocaleString("en-US")}</p></article>;
}
