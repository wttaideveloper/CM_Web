"use client";

import { useQuery } from "@tanstack/react-query";

import {
  getPlatformIntegrationReadiness,
  INTEGRATION_READINESS_KEYS,
  PLATFORM_INTEGRATION_READINESS_QUERY_KEY,
  platformIntegrationReadinessErrorMessage,
  type PlatformIntegrationReadiness,
  type PlatformIntegrationReadinessItem,
} from "../lib/platform-integration-readiness";

const LABELS: Record<(typeof INTEGRATION_READINESS_KEYS)[number], string> = {
  zoom: "Zoom",
  google_meet: "Google Meet",
  teams: "Microsoft Teams",
  google_calendar: "Google Calendar",
  outlook_calendar: "Microsoft Outlook Calendar",
};

/** Renders the read-only provider configuration report without implying live connectivity. */
export default function PlatformIntegrationReadiness({ variant = "full" }: { variant?: "full" | "providers" }) {
  const query = useQuery({
    queryKey: PLATFORM_INTEGRATION_READINESS_QUERY_KEY,
    queryFn: ({ signal }) => getPlatformIntegrationReadiness(signal),
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="integration-readiness-title" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#52736a]">Platform configuration</p>
          <h2 id="integration-readiness-title" className="mt-1 text-lg font-bold text-[#06201c]">{variant === "providers" ? "Provider readiness" : "Integration Readiness"}</h2>
          <p className="mt-1 max-w-3xl text-sm text-[#52736a]">Read-only server configuration checks for calendar and meeting providers. Configuration does not prove a live provider connection.</p>
        </div>
        <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className="min-h-11 rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50">
          {query.isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {query.isPending ? <ReadinessLoadingState /> : null}
      {query.isError ? <ReadinessErrorState message={platformIntegrationReadinessErrorMessage(query.error)} onRetry={() => void query.refetch()} busy={query.isFetching} /> : null}
      {query.data ? <ReadinessContent readiness={query.data} refreshing={query.isFetching} variant={variant} /> : null}
    </section>
  );
}

function ReadinessLoadingState() {
  return <div className="mt-5 grid gap-3 md:grid-cols-2" aria-label="Loading Integration Readiness"><div className="h-52 animate-pulse rounded-xl bg-[#edf3f0]" /><div className="h-52 animate-pulse rounded-xl bg-[#edf3f0]" /><div className="h-52 animate-pulse rounded-xl bg-[#edf3f0]" /><div className="h-52 animate-pulse rounded-xl bg-[#edf3f0]" /></div>;
}

function ReadinessErrorState({ message, onRetry, busy }: { message: string; onRetry: () => void; busy: boolean }) {
  return <div role="alert" className="mt-5 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]"><p>{message}</p><button type="button" onClick={onRetry} disabled={busy} className="mt-3 rounded-full border border-[#d8a7a0] px-4 py-2 font-semibold disabled:opacity-50">Retry</button></div>;
}

function ReadinessContent({ readiness, refreshing, variant }: { readiness: PlatformIntegrationReadiness; refreshing: boolean; variant: "full" | "providers" }) {
  const items = new Map(readiness.items.map((item) => [item.key, item]));
  return <div className="mt-5 space-y-4">
    {refreshing ? <p role="status" className="text-xs text-[#7f9d94]">Refreshing Integration Readiness…</p> : null}
    {readiness.items.length === 0 ? <p className="rounded-xl border border-dashed border-[#cfe0d8] bg-[#f9fcfa] px-4 py-5 text-sm text-[#52736a]">The readiness service returned no provider records.</p> : null}
    <div className="grid gap-4 lg:grid-cols-2">
      {INTEGRATION_READINESS_KEYS.map((key) => <IntegrationReadinessCard key={key} item={items.get(key)} compact={variant === "providers"} />)}
    </div>
    {variant === "full" ? <SharedReadinessCard shared={readiness.shared} /> : null}
    <p className="rounded-xl border border-[#e8d9a8] bg-[#fffaf0] px-4 py-3 text-xs leading-5 text-[#805900]">{readiness.note}</p>
  </div>;
}

function IntegrationReadinessCard({ item, compact }: { item: PlatformIntegrationReadinessItem | undefined; compact: boolean }) {
  if (!item) return <article className="rounded-xl border border-dashed border-[#d7e5df] p-4"><h3 className="font-bold text-[#06201c]">Integration not returned</h3><p className="mt-1 text-sm text-[#52736a]">The Backend did not return this provider in the readiness report.</p></article>;
  return <article className="rounded-xl border border-[#e1ebe6] p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-[#06201c]">{LABELS[item.key]}</h3><p className="mt-1 text-xs text-[#7f9d94]">{item.feature === "meeting" ? "Meeting provider" : "Calendar provider"} · {item.provider}</p></div><StatusBadge label={item.configured ? "Configured" : "Not configured"} tone={item.configured ? "good" : "warning"} /></div>
    <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
      <ReadinessRow label="Platform enabled" value={item.platform_enabled === null ? "Not applicable" : item.platform_enabled ? "Enabled" : "Disabled"} />
      <ReadinessRow label="Can connect" value={item.can_connect ? "Yes" : "No"} />
      <ReadinessRow label="Credential source" value={item.credential_source} />
      <ReadinessRow label="Connected businesses" value={String(item.connections)} />
      <ReadinessRow label="Live connection verified" value="Not reported by this endpoint" />
      <ReadinessRow label="Redirect base" value={item.redirect_base_source} />
    </dl>
    <ReadinessList label="Missing environment settings" values={item.missing_settings} emptyLabel="None reported" />
    {!compact ? <ReadinessList label="Required OAuth scopes" values={item.scopes} emptyLabel="None reported" /> : null}
    {!compact ? <div className="mt-3 rounded-lg bg-[#f9fcfa] p-3 text-xs"><p className="font-bold text-[#31594d]">OAuth callback URL</p><p className="mt-1 break-all text-[#52736a]">{item.redirect_uri}</p></div> : null}
    {item.warnings.length ? <ReadinessList label="Warnings" values={item.warnings} warning /> : null}
  </article>;
}

function SharedReadinessCard({ shared }: { shared: PlatformIntegrationReadiness["shared"] }) {
  return <article className="rounded-xl border border-[#e1ebe6] p-4"><h3 className="font-bold text-[#06201c]">Shared readiness</h3><dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><ReadinessRow label="Token encryption" value={shared.token_encryption_key} /><ReadinessRow label="Frontend callback configuration" value={shared.frontend_url_is_local ? "Local frontend URL" : "Configured frontend URL"} /><ReadinessRow label="Frontend URL" value={shared.frontend_url} /><ReadinessRow label="SMTP configuration" value={shared.smtp_configured ? `Configured (${shared.smtp_host})` : "Not configured"} /><ReadinessRow label="Invitation sender" value={shared.invitation_sender ?? "Not reported"} /><ReadinessRow label="Database readiness" value={shared.missing_tables.length ? `${shared.missing_tables.length} missing table(s)` : "No missing tables reported"} /></dl><ReadinessList label="Missing database tables" values={shared.missing_tables} emptyLabel="None reported" />{shared.warnings.length ? <ReadinessList label="Warnings" values={shared.warnings} warning /> : null}</article>;
}

function ReadinessRow({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{label}</dt><dd className="mt-1 break-words text-[#31594d]">{value}</dd></div>;
}

function ReadinessList({ label, values, emptyLabel = "", warning = false }: { label: string; values: readonly string[]; emptyLabel?: string; warning?: boolean }) {
  return <div className={`mt-3 rounded-lg p-3 text-xs ${warning ? "bg-[#fffaf0] text-[#805900]" : "bg-[#f9fcfa] text-[#52736a]"}`}><p className="font-bold">{label}</p>{values.length ? <ul className="mt-1 list-disc space-y-1 pl-4">{values.map((value) => <li key={value} className="break-words [overflow-wrap:anywhere]">{value}</li>)}</ul> : <p className="mt-1">{emptyLabel}</p>}</div>;
}

function StatusBadge({ label, tone }: { label: string; tone: "good" | "warning" }) {
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone === "good" ? "bg-[#e8f6ee] text-[#16825b]" : "bg-[#fffaf0] text-[#805900]"}`}>{label}</span>;
}
