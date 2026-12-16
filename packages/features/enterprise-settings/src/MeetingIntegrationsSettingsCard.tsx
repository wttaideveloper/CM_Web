"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  connectMeetingProvider,
  disconnectMeetingProvider,
  getMeetingAudit,
  getMeetingProviders,
  getMeetingSettings,
  isSafeMeetingAuthorizationUrl,
  meetingIntegrationErrorMessage,
  updateMeetingSettings,
} from "./meeting-integration.service";
import type { MeetingAuditResponse, MeetingProvider, MeetingProviderStatus, MeetingSettings } from "./meeting-integration.models";

const PROVIDERS_QUERY_KEY = ["meeting-integrations", "providers"] as const;
const SETTINGS_QUERY_KEY = ["meeting-integrations", "settings"] as const;
const AUDIT_QUERY_KEY = ["meeting-integrations", "audit"] as const;

export const MEETING_DISCONNECT_CONFIRMATION = "Disconnect this meeting provider? Existing meeting links will keep their address.";

export function confirmMeetingProviderDisconnect(confirm: (message: string) => boolean): boolean {
  return confirm(MEETING_DISCONNECT_CONFIRMATION);
}

/** Renders shared Enterprise meeting-provider settings, separate from Calendar Sync. */
export function MeetingIntegrationsSettingsCard({ canManage = true }: { canManage?: boolean }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [defaultProvider, setDefaultProvider] = useState<MeetingProvider | null>(null);
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [callbackMessage, setCallbackMessage] = useState<string | null>(null);
  const providersQuery = useQuery({ queryKey: PROVIDERS_QUERY_KEY, queryFn: ({ signal }) => getMeetingProviders(signal), enabled: canManage, staleTime: 15_000, retry: false });
  const settingsQuery = useQuery({ queryKey: SETTINGS_QUERY_KEY, queryFn: ({ signal }) => getMeetingSettings(signal), enabled: canManage, staleTime: 15_000, retry: false });
  const auditQuery = useQuery({ queryKey: AUDIT_QUERY_KEY, queryFn: ({ signal }) => getMeetingAudit(50, undefined, signal), enabled: canManage, staleTime: 15_000, retry: false });
  const providers = providersQuery.data?.items ?? [];
  const settings = settingsQuery.data;

  useEffect(() => {
    if (!settings) return;
    setDefaultProvider(settings.default_provider);
    setAutoGenerate(settings.auto_generate);
  }, [settings]);

  useEffect(() => {
    const provider = searchParams.get("meeting_provider");
    const connected = searchParams.get("meeting_connected");
    if (!provider && !connected) return;
    void Promise.all([providersQuery.refetch(), settingsQuery.refetch()]);
    setCallbackMessage(connected === "true" ? `${provider || "Meeting provider"} OAuth returned. Connection status is being verified.` : `${provider || "Meeting provider"} connection was not completed.`);
  }, [providersQuery.refetch, searchParams, settingsQuery.refetch]);

  const invalidateMeetingQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: PROVIDERS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: AUDIT_QUERY_KEY }),
    ]);
  };
  const connectMutation = useMutation({ mutationFn: (provider: string) => connectMeetingProvider(provider), onSuccess: (result) => { if (!isSafeMeetingAuthorizationUrl(result.authorization_url)) { setFeedback("The meeting provider returned an unsafe authorization URL."); return; } window.location.href = result.authorization_url; }, onError: (error) => setFeedback(meetingIntegrationErrorMessage(error)) });
  const disconnectMutation = useMutation({ mutationFn: (provider: string) => disconnectMeetingProvider(provider), onSuccess: async () => { setFeedback("Meeting provider disconnected. Existing meeting links were not changed."); await invalidateMeetingQueries(); }, onError: (error) => setFeedback(meetingIntegrationErrorMessage(error)) });
  const settingsMutation = useMutation({ mutationFn: (update: Parameters<typeof updateMeetingSettings>[0]) => updateMeetingSettings(update), onSuccess: async (result) => { setDefaultProvider(result.default_provider); setAutoGenerate(result.auto_generate); setFeedback("Meeting settings saved."); await invalidateMeetingQueries(); }, onError: (error) => setFeedback(meetingIntegrationErrorMessage(error)) });

  const connectedProviders = useMemo(() => providers.filter((provider) => provider.status === "connected"), [providers]);
  const serverSettings = settings ?? null;
  const settingsChanged = Boolean(serverSettings && (defaultProvider !== serverSettings.default_provider || autoGenerate !== serverSettings.auto_generate));

  if (!canManage) return null;
  if (providersQuery.isPending || settingsQuery.isPending) return <MeetingSettingsShell><StateMessage title="Loading Meeting Integrations" /></MeetingSettingsShell>;
  if (providersQuery.isError || settingsQuery.isError || !providersQuery.data || !settings) return <MeetingSettingsShell><StateMessage title={meetingIntegrationErrorMessage(providersQuery.error ?? settingsQuery.error)} error onRetry={() => { void providersQuery.refetch(); void settingsQuery.refetch(); }} /></MeetingSettingsShell>;

  return <MeetingSettingsShell>
    {callbackMessage ? <Notice>{callbackMessage}</Notice> : null}
    {feedback ? <Notice>{feedback}</Notice> : null}
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7f9d94]">Meeting Integrations</p><h2 className="mt-1 text-xl font-bold text-[#06201c]">Shared virtual meeting providers</h2><p className="mt-1 text-sm text-[#52736a]">Configure backend-managed meeting links for Services, Events and Trainings.</p></div>
      <div className="mt-5 grid gap-3 lg:grid-cols-3">{providers.map((provider) => <ProviderCard key={provider.provider} provider={provider} pending={connectMutation.isPending || disconnectMutation.isPending} onConnect={(value) => { setFeedback(null); connectMutation.mutate(value); }} onDisconnect={(value) => { if (confirmMeetingProviderDisconnect(window.confirm.bind(window))) disconnectMutation.mutate(value); }} />)}</div>
    </section>
    <MeetingPreferences settings={settings} providers={connectedProviders} defaultProvider={defaultProvider} autoGenerate={autoGenerate} changed={settingsChanged} pending={settingsMutation.isPending} onDefaultProviderChange={setDefaultProvider} onAutoGenerateChange={setAutoGenerate} onSave={() => settingsMutation.mutate({ ...(defaultProvider !== settings.default_provider ? { default_provider: defaultProvider } : {}), ...(autoGenerate !== settings.auto_generate ? { auto_generate: autoGenerate } : {}) })} />
    <MeetingAudit auditQuery={auditQuery} />
  </MeetingSettingsShell>;
}

function MeetingSettingsShell({ children }: { children: ReactNode }) { return <div className="mt-5 space-y-5">{children}</div>; }

function ProviderCard({ provider, pending, onConnect, onDisconnect }: { provider: MeetingProviderStatus; pending: boolean; onConnect: (provider: MeetingProvider) => void; onDisconnect: (provider: MeetingProvider) => void }) {
  const connected = provider.status === "connected";
  const reconnect = provider.status === "reconnect_needed";
  return <article className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold text-[#06201c]">{provider.label}</h3><p className="mt-1 text-xs text-[#52736a]">{provider.platform_enabled && provider.configured ? "Platform configured" : "Unavailable until platform setup is complete."}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${connected ? "bg-[#e8f6ee] text-[#16825b]" : reconnect ? "bg-[#fff5dd] text-[#805900]" : "bg-[#f1f4f3] text-[#52736a]"}`}>{provider.status.replaceAll("_", " ")}</span></div>{provider.account_email || provider.account_name ? <p className="mt-3 text-sm text-[#31594d]">{provider.account_name || provider.account_email}{provider.account_name && provider.account_email ? ` · ${provider.account_email}` : ""}</p> : null}{reconnect ? <p className="mt-2 text-xs font-semibold text-[#805900]">Reconnect is required before new automatic links can be generated.</p> : null}<div className="mt-4 flex flex-wrap gap-2">{provider.can_connect ? <button type="button" disabled={pending} onClick={() => onConnect(provider.provider)} className="rounded-full bg-[#1f6a58] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{reconnect ? "Reconnect" : connected ? "Reconnect" : "Connect"}</button> : null}{connected || reconnect ? <button type="button" disabled={pending} onClick={() => onDisconnect(provider.provider)} className="rounded-full border border-[#d8a7a0] px-3 py-2 text-xs font-bold text-[#8f3b2f] disabled:opacity-50">Disconnect</button> : null}</div></article>;
}

function MeetingPreferences({ settings, providers, defaultProvider, autoGenerate, changed, pending, onDefaultProviderChange, onAutoGenerateChange, onSave }: { settings: MeetingSettings; providers: MeetingProviderStatus[]; defaultProvider: MeetingProvider | null; autoGenerate: boolean; changed: boolean; pending: boolean; onDefaultProviderChange: (value: MeetingProvider | null) => void; onAutoGenerateChange: (value: boolean) => void; onSave: () => void }) {
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm"><h2 className="text-base font-bold text-[#06201c]">Meeting preferences</h2><p className="mt-1 text-sm text-[#52736a]">Only connected providers can be selected as the default.</p><div className="mt-4 grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold text-[#52736a]">Default meeting provider<select value={defaultProvider ?? ""} disabled={pending} onChange={(event) => onDefaultProviderChange((event.target.value || null) as MeetingProvider | null)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c]"><option value="">No default provider</option>{providers.map((provider) => <option key={provider.provider} value={provider.provider}>{provider.label}</option>)}</select></label><div><p className="text-sm font-semibold text-[#52736a]">Automatic meeting generation</p><label className="mt-2 flex items-center gap-2 text-sm text-[#06201c]"><input type="checkbox" checked={autoGenerate} disabled={pending} onChange={(event) => onAutoGenerateChange(event.target.checked)} /> Generate links for eligible virtual sessions</label><p className="mt-1 text-xs text-[#7f9d94]">The backend owns eligibility, provider calls and link storage.</p></div></div>{changed ? <button type="button" disabled={pending} onClick={onSave} className="mt-4 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{pending ? "Saving..." : "Save meeting settings"}</button> : null}<span className="sr-only">Current automatic meeting generation: {settings.auto_generate ? "enabled" : "disabled"}</span></section>;
}

function MeetingAudit({ auditQuery }: { auditQuery: { data?: MeetingAuditResponse; isPending: boolean; isError: boolean; error: unknown } }) {
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm"><h2 className="text-base font-bold text-[#06201c]">Recent meeting activity</h2><p className="mt-1 text-sm text-[#52736a]">Backend audit events for this Enterprise account.</p>{auditQuery.isPending ? <StateMessage title="Loading meeting activity" /> : auditQuery.isError ? <StateMessage title={meetingIntegrationErrorMessage(auditQuery.error)} error /> : auditQuery.data?.items.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.08em] text-[#7f9d94]"><tr>{["Action", "Provider", "Resource", "Details", "Created"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead><tbody>{auditQuery.data.items.map((item) => <tr key={item.id} className="border-t border-[#edf3f0] align-top"><td className="px-3 py-3">{item.action}</td><td className="px-3 py-3">{item.provider || "—"}</td><td className="px-3 py-3">{[item.resource_type, item.resource_id].filter(Boolean).join(" / ") || "—"}</td><td className="max-w-sm break-words px-3 py-3">{formatAuditDetails(item.details)}</td><td className="px-3 py-3">{formatTimestamp(item.created_at)}</td></tr>)}</tbody></table></div> : <p className="mt-4 text-sm text-[#52736a]">No meeting activity was returned.</p>}</section>;
}

function formatAuditDetails(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); } catch { return "Details unavailable"; }
}

function formatTimestamp(value: string): string { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString(); }
function StateMessage({ title, error = false, onRetry }: { title: string; error?: boolean; onRetry?: () => void }) { return <div className={`mt-4 rounded-xl border p-4 text-sm ${error ? "border-[#f3d5d1] bg-[#fff7f6] text-[#8f3b2f]" : "border-[#edf3f0] bg-[#f9fcfa] text-[#52736a]"}`} role={error ? "alert" : "status"}>{title}{onRetry ? <button type="button" onClick={onRetry} className="ml-3 font-bold underline">Retry</button> : null}</div>; }
function Notice({ children }: { children: ReactNode }) { return <div role="status" className="rounded-xl border border-[#cfe4da] bg-[#f4fbf7] px-4 py-3 text-sm font-medium text-[#31594d]">{children}</div>; }
