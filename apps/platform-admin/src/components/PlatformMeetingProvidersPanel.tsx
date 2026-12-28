"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getPlatformMeetingProviders,
  PLATFORM_MEETING_PROVIDERS_QUERY_KEY,
  platformMeetingProviderErrorMessage,
  type PlatformMeetingProviderItem,
  updatePlatformMeetingProvider,
} from "../lib/platform-meeting-providers";
import { PLATFORM_INTEGRATION_READINESS_QUERY_KEY } from "../lib/platform-integration-readiness";
import {
  confirmDisablePlatformMeetingProvider,
} from "../lib/platform-meeting-provider-controls";

/** Renders Super Admin platform availability controls without exposing Enterprise OAuth state. */
export default function PlatformMeetingProvidersPanel() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: PLATFORM_MEETING_PROVIDERS_QUERY_KEY, queryFn: ({ signal }) => getPlatformMeetingProviders(signal), staleTime: 15_000, retry: false });
  const mutation = useMutation({
    mutationFn: ({ provider, enabled }: { provider: PlatformMeetingProviderItem["provider"]; enabled: boolean }) => updatePlatformMeetingProvider(provider, enabled),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PLATFORM_MEETING_PROVIDERS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: PLATFORM_INTEGRATION_READINESS_QUERY_KEY }),
      ]);
    },
  });

  const toggleProvider = (provider: PlatformMeetingProviderItem) => {
    if (mutation.isPending) return;
    if (provider.enabled && !confirmDisablePlatformMeetingProvider(window.confirm.bind(window))) return;
    mutation.mutate({ provider: provider.provider, enabled: !provider.enabled });
  };

  return <section id="platform-meeting-providers" className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="platform-meeting-providers-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#52736a]">Platform controls</p><h2 id="platform-meeting-providers-title" className="mt-1 text-xl font-bold text-[#06201c]">Meeting Providers</h2><p className="mt-1 max-w-3xl text-sm text-[#52736a]">Control which providers businesses may connect for new virtual meeting generation.</p></div>
      <span className="rounded-full bg-[#eef7f2] px-3 py-1 text-xs font-bold text-[#31594d]">Super Admin only</span>
    </div>
    {query.isPending ? <p role="status" className="mt-5 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] px-4 py-5 text-sm text-[#52736a]">Loading Meeting Providers...</p> : null}
    {query.isError ? <div role="alert" className="mt-5 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]"><p>{platformMeetingProviderErrorMessage(query.error)}</p><button type="button" onClick={() => void query.refetch()} className="mt-3 rounded-full border border-[#d8a7a0] px-4 py-2 font-semibold">Retry</button></div> : null}
    {mutation.isError ? <p role="alert" className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">{platformMeetingProviderErrorMessage(mutation.error)}</p> : null}
    {mutation.isSuccess && !mutation.isPending ? <p role="status" className="mt-4 rounded-xl border border-[#bce8d1] bg-[#effaf4] px-4 py-3 text-sm font-semibold text-[#167550]">The authoritative Meeting Provider state was refreshed.</p> : null}
    {query.data ? <div className="mt-5 grid gap-3 lg:grid-cols-3">{query.data.items.map((provider) => <ProviderCard key={provider.provider} provider={provider} pending={mutation.isPending} onToggle={() => toggleProvider(provider)} />)}</div> : null}
  </section>;
}

function ProviderCard({ provider, pending, onToggle }: { provider: PlatformMeetingProviderItem; pending: boolean; onToggle: () => void }) {
  const unavailable = !provider.configured;
  return <article className="flex h-full flex-col rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
    <div className="flex-1"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[#06201c]">{provider.label}</h3><p className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#7f9d94]">{provider.provider}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${provider.enabled ? "bg-[#e8f6ee] text-[#16825b]" : "bg-[#f1f4f3] text-[#52736a]"}`}>{provider.enabled ? "Enabled" : "Disabled"}</span></div>
    <dl className="mt-4 space-y-2 text-sm"><div className="flex justify-between gap-3"><dt className="text-[#52736a]">Backend configuration</dt><dd className="font-semibold text-[#06201c]">{provider.configured ? "Configured" : "Not configured"}</dd></div><div className="flex justify-between gap-3"><dt className="text-[#52736a]">Connected businesses</dt><dd className="font-semibold text-[#06201c]">{provider.connected_businesses.toLocaleString("en-US")}</dd></div></dl>
    <p className="mt-4 text-xs leading-5 text-[#52736a]">{provider.enabled ? "Disabling prevents new business connections and new meeting generation. Existing generated links continue working." : unavailable ? "The provider is not configured; enabling availability does not make it connectable until backend credentials exist." : "Businesses may connect this provider and eligible new meetings may use it."}</p></div>
    <button type="button" onClick={onToggle} disabled={pending} className="mt-4 min-h-11 rounded-full border border-[#1f6a58] px-4 text-sm font-bold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Saving..." : provider.enabled ? "Disable provider" : "Enable provider"}</button>
  </article>;
}
