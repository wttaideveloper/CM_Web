"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  calendarSyncErrorMessage,
  connectCalendarProvider,
  disconnectCalendarSync,
  getCalendarSyncCalendars,
  getCalendarSyncInvites,
  getCalendarSyncItems,
  getCalendarSyncStatus,
  isSafeCalendarAuthorizationUrl,
  resyncCalendar,
  retryCalendarSyncItem,
  updateCalendarSyncSettings,
} from "./calendar-sync.service";
import type { CalendarSyncCalendar, CalendarSyncItemList, CalendarSyncInviteList, CalendarSyncStatus } from "./calendar-sync.models";
import { formatCalendarSyncTimestamp as formatTimestamp } from "./calendar-sync-formatters";

const ITEMS_PAGE_SIZE = 50;
const INVITES_PAGE_SIZE = 50;
const STATUS_QUERY_KEY = ["calendar-sync", "status"] as const;
export const CALENDAR_SYNC_DISCONNECT_CONFIRMATION = "Disconnect Calendar Sync? Synchronization will stop. IHP bookings and existing external calendar events will not be deleted.";

export function confirmCalendarSyncDisconnect(confirm: (message: string) => boolean): boolean {
  return confirm(confirmMessageForCalendarSyncDisconnect());
}

function confirmMessageForCalendarSyncDisconnect(): string {
  return CALENDAR_SYNC_DISCONNECT_CONFIRMATION;
}

/** Renders Enterprise Admin Calendar Sync settings using only the documented backend contracts. */
export function CalendarSyncSettingsCard({ canManage = true }: { canManage?: boolean }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [itemStatus, setItemStatus] = useState("");
  const [itemPage, setItemPage] = useState(1);
  const [inviteStatus, setInviteStatus] = useState("");
  const [invitePage, setInvitePage] = useState(1);
  const [calendarId, setCalendarId] = useState<string | null>(null);
  const [calendarChanged, setCalendarChanged] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [callbackMessage, setCallbackMessage] = useState<string | null>(null);
  const statusQuery = useQuery({ queryKey: STATUS_QUERY_KEY, queryFn: ({ signal }) => getCalendarSyncStatus(undefined, signal), enabled: canManage, staleTime: 15_000, retry: false });
  const { refetch: refetchStatus } = statusQuery;
  const status = statusQuery.data;
  const connected = Boolean(status?.connected && status.status === "connected");
  const calendarsQuery = useQuery({ queryKey: ["calendar-sync", "calendars"], queryFn: ({ signal }) => getCalendarSyncCalendars(signal), enabled: canManage && connected, staleTime: 30_000, retry: false });
  const itemsQuery = useQuery({ queryKey: ["calendar-sync", "items", itemStatus, itemPage], queryFn: ({ signal }) => getCalendarSyncItems({ status: itemStatus || undefined, page: itemPage, pageSize: ITEMS_PAGE_SIZE }, signal), enabled: canManage && connected, staleTime: 15_000, retry: false });
  const invitesQuery = useQuery({ queryKey: ["calendar-sync", "invites", inviteStatus, invitePage], queryFn: ({ signal }) => getCalendarSyncInvites({ status: inviteStatus || undefined, page: invitePage, pageSize: INVITES_PAGE_SIZE }, signal), enabled: canManage && connected, staleTime: 15_000, retry: false });

  useEffect(() => {
    if (status) {
      setCalendarId(status.calendar_id);
      setCalendarChanged(false);
    }
  }, [status]);

  useEffect(() => {
    const provider = searchParams.get("calendar_provider");
    const connectedValue = searchParams.get("calendar_connected");
    const reason = searchParams.get("reason");
    if (!provider && !connectedValue && !reason) return;
    void refetchStatus();
    setCallbackMessage(connectedValue === "true" ? `The ${provider || "external calendar"} callback completed. Connection status is being verified.` : `Calendar connection was not completed${reason ? `: ${reason}` : "."}`);
  }, [refetchStatus, searchParams]);

  const invalidateSyncQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: STATUS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ["calendar-sync", "calendars"] }),
      queryClient.invalidateQueries({ queryKey: ["calendar-sync", "items"] }),
      queryClient.invalidateQueries({ queryKey: ["calendar-sync", "invites"] }),
    ]);
  };
  const connectMutation = useMutation({ mutationFn: (provider: string) => connectCalendarProvider(provider), onSuccess: (result) => { if (!isSafeCalendarAuthorizationUrl(result.authorization_url)) { setFeedback("The provider returned an unsafe authorization URL."); return; } window.location.href = result.authorization_url; }, onError: (error) => setFeedback(calendarSyncErrorMessage(error)) });
  const settingsMutation = useMutation({ mutationFn: (update: Parameters<typeof updateCalendarSyncSettings>[0]) => updateCalendarSyncSettings(update), onSuccess: async () => { setFeedback("Calendar settings saved."); await invalidateSyncQueries(); }, onError: (error) => setFeedback(calendarSyncErrorMessage(error)) });
  const disconnectMutation = useMutation({ mutationFn: () => disconnectCalendarSync(), onSuccess: async () => { setFeedback("Calendar disconnected. IHP bookings and existing external events were not changed."); await invalidateSyncQueries(); }, onError: (error) => setFeedback(calendarSyncErrorMessage(error)) });
  const resyncMutation = useMutation({ mutationFn: () => resyncCalendar(60), onSuccess: async (result) => { setFeedback(`Calendar resync completed: ${result.created} created, ${result.updated} updated, ${result.removed} removed, ${result.failed} failed, ${result.skipped} skipped.`); await invalidateSyncQueries(); }, onError: (error) => setFeedback(calendarSyncErrorMessage(error)) });
  const retryMutation = useMutation({ mutationFn: (itemId: string) => retryCalendarSyncItem(itemId), onSuccess: async () => { setFeedback("Calendar entry retry completed."); await invalidateSyncQueries(); }, onError: (error) => setFeedback(calendarSyncErrorMessage(error)) });

  const calendars = calendarsQuery.data ?? [];
  const selectedCalendar = useMemo(() => calendars.find((calendar) => calendar.id === calendarId), [calendarId, calendars]);
  const itemTotalPages = itemsQuery.data ? Math.max(1, Math.ceil(itemsQuery.data.total / itemsQuery.data.page_size)) : 1;
  const inviteTotalPages = invitesQuery.data ? Math.max(1, Math.ceil(invitesQuery.data.total / invitesQuery.data.page_size)) : 1;

  if (!canManage) return null;
  if (statusQuery.isPending) return <CalendarSyncShell><StateMessage title="Loading Calendar Sync" /></CalendarSyncShell>;
  if (statusQuery.isError || !status) return <CalendarSyncShell><StateMessage title={calendarSyncErrorMessage(statusQuery.error)} error onRetry={() => void statusQuery.refetch()} /></CalendarSyncShell>;

  return <CalendarSyncShell>
    {callbackMessage ? <Notice tone="info">{callbackMessage}</Notice> : null}
    {feedback ? <Notice tone="success">{feedback}</Notice> : null}
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7f9d94]">Calendar Sync</p><h2 className="mt-1 text-xl font-bold text-[#06201c]">External calendar connection</h2><p className="mt-1 text-sm text-[#52736a]">Backend-managed synchronization for approved Enterprise appointments and sessions.</p></div>
        <StatusBadge status={status} />
      </div>
      {status.connected ? <ConnectedSummary status={status} /> : <ProviderChoices status={status} pending={connectMutation.isPending} onConnect={(provider) => { setFeedback(null); connectMutation.mutate(provider); }} />}
      {status.connected && status.status !== "connected" ? <div className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1"><Notice tone="warning">{status.last_error || "Reconnect is required before Calendar Sync can continue."}</Notice></div>{status.status === "reconnect_needed" && isReconnectableCalendarProvider(status.provider) ? <button type="button" onClick={() => { const provider = status.provider; if (!isReconnectableCalendarProvider(provider)) return; setFeedback(null); connectMutation.mutate(provider); }} disabled={connectMutation.isPending} className="shrink-0 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{connectMutation.isPending ? "Connecting..." : "Reconnect calendar"}</button> : null}</div> : null}
      {status.last_error && status.status === "connected" ? <Notice tone="warning">{status.last_error}</Notice> : null}
    </section>

    {connected ? <>
      <CalendarPreferences status={status} calendars={calendars} selectedCalendar={selectedCalendar?.id ?? calendarId} changed={calendarChanged} loading={calendarsQuery.isPending || settingsMutation.isPending} error={calendarsQuery.isError ? calendarSyncErrorMessage(calendarsQuery.error) : null} onCalendarChange={(value) => { setCalendarId(value || null); setCalendarChanged(value !== (status.calendar_id ?? "")); }} onSaveCalendar={() => settingsMutation.mutate({ calendar_id: calendarId })} onInvitationChange={(value) => settingsMutation.mutate({ customer_invitations: value })} />
      <SyncManagement itemsQuery={itemsQuery} itemStatus={itemStatus} itemPage={itemPage} itemTotalPages={itemTotalPages} retryPending={retryMutation.isPending} onItemStatusChange={(value) => { setItemStatus(value); setItemPage(1); }} onItemPageChange={setItemPage} onRetry={(id) => retryMutation.mutate(id)} onResync={() => resyncMutation.mutate()} resyncPending={resyncMutation.isPending} />
      <InvitationHistory invitesQuery={invitesQuery} inviteStatus={inviteStatus} invitePage={invitePage} inviteTotalPages={inviteTotalPages} onStatusChange={(value) => { setInviteStatus(value); setInvitePage(1); }} onPageChange={setInvitePage} />
      <div className="flex flex-wrap justify-end gap-3"><button type="button" onClick={() => { if (confirmCalendarSyncDisconnect(window.confirm.bind(window))) disconnectMutation.mutate(); }} disabled={disconnectMutation.isPending} className="rounded-full border border-[#d8a7a0] px-4 py-2 text-sm font-bold text-[#8f3b2f] disabled:opacity-50">{disconnectMutation.isPending ? "Disconnecting..." : "Disconnect calendar"}</button></div>
    </> : null}
  </CalendarSyncShell>;
}

function CalendarSyncShell({ children }: { children: ReactNode }) { return <div className="mt-5 space-y-5">{children}</div>; }

function StatusBadge({ status }: { status: CalendarSyncStatus }) { const label = !status.connected ? "Disconnected" : status.status === "connected" ? "Connected" : "Reconnect needed"; return <span className={`rounded-full px-3 py-1 text-xs font-bold ${label === "Connected" ? "bg-[#e8f6ee] text-[#16825b]" : "bg-[#fff5dd] text-[#805900]"}`}>{label}</span>; }

function ConnectedSummary({ status }: { status: CalendarSyncStatus }) { return <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Provider", status.provider_label || status.provider], ["Account", status.account_email || status.account_name], ["Calendar", status.calendar_name || status.calendar_id], ["Connected", formatTimestamp(status.connected_at)], ["Synced", String(status.synced)], ["Failed", String(status.failed)], ["Missing externally", String(status.missing_externally)], ["Customer invitations", status.customer_invitations ? "Enabled" : "Disabled"]].map(([label, value]) => <div key={label} className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3"><p className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{label}</p><p className="mt-1 break-words text-sm font-semibold text-[#06201c]">{value || "Not provided"}</p></div>)}</div>; }

function ProviderChoices({ status, pending, onConnect }: { status: CalendarSyncStatus; pending: boolean; onConnect: (provider: string) => void }) { return <div className="mt-5 grid gap-3 sm:grid-cols-2">{status.providers.map((provider) => <div key={provider.provider} className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4"><p className="font-bold text-[#06201c]">{provider.label}</p><p className="mt-1 text-xs text-[#52736a]">{provider.available ? "Available for connection." : "Unavailable until platform provider setup is complete."}</p><button type="button" disabled={!provider.available || pending} onClick={() => onConnect(provider.provider)} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Opening..." : `Connect ${provider.label}`}</button></div>)}</div>; }

function isReconnectableCalendarProvider(provider: string | null): provider is "google" | "microsoft" | "outlook" { return provider === "google" || provider === "microsoft" || provider === "outlook"; }

function CalendarPreferences({ status, calendars, selectedCalendar, changed, loading, error, onCalendarChange, onSaveCalendar, onInvitationChange }: { status: CalendarSyncStatus; calendars: CalendarSyncCalendar[]; selectedCalendar: string | null; changed: boolean; loading: boolean; error: string | null; onCalendarChange: (value: string) => void; onSaveCalendar: () => void; onInvitationChange: (value: boolean) => void }) { return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm"><h2 className="text-base font-bold text-[#06201c]">Calendar preferences</h2><p className="mt-1 text-sm text-[#52736a]">Choose a writable calendar and whether the backend sends customer invitations.</p>{error ? <p role="alert" className="mt-3 text-sm text-[#8f3b2f]">{error}</p> : <div className="mt-4 grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold text-[#52736a]">Writable calendar<select value={selectedCalendar ?? ""} disabled={loading} onChange={(event) => onCalendarChange(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c]"><option value="">Primary calendar</option>{calendars.map((calendar) => <option key={calendar.id} value={calendar.id}>{calendar.name}{calendar.primary ? " (Primary)" : ""}</option>)}</select><span className="mt-1 block text-xs font-normal text-[#7f9d94]">Changing calendars may require a resync.</span></label><div><p className="text-sm font-semibold text-[#52736a]">Customer calendar invitations</p><label className="mt-2 flex items-center gap-2 text-sm text-[#06201c]"><input type="checkbox" checked={status.customer_invitations} disabled={loading} onChange={(event) => onInvitationChange(event.target.checked)} /> Enable backend-sent invitations</label><p className="mt-1 text-xs text-[#7f9d94]">The backend sends and tracks invitations; the frontend does not send email.</p></div></div>}{changed ? <button type="button" disabled={loading} onClick={onSaveCalendar} className="mt-4 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{loading ? "Saving..." : "Save calendar"}</button> : null}</section>; }

function SyncManagement({ itemsQuery, itemStatus, itemPage, itemTotalPages, retryPending, onItemStatusChange, onItemPageChange, onRetry, onResync, resyncPending }: { itemsQuery: { data?: CalendarSyncItemList; isPending: boolean; isError: boolean; error: unknown }; itemStatus: string; itemPage: number; itemTotalPages: number; retryPending: boolean; onItemStatusChange: (value: string) => void; onItemPageChange: (value: number) => void; onRetry: (id: string) => void; onResync: () => void; resyncPending: boolean }) { return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-bold text-[#06201c]">Synchronization history</h2><p className="mt-1 text-sm text-[#52736a]">Review backend synchronization attempts and retry failed or externally missing entries.</p></div><button type="button" disabled={resyncPending} onClick={onResync} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{resyncPending ? "Resyncing..." : "Resync next 60 days"}</button></div><div className="mt-4 flex flex-wrap items-end gap-3"><label className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">Status<select value={itemStatus} onChange={(event) => onItemStatusChange(event.target.value)} className="mt-1 h-10 rounded-xl border border-[#d7e5df] px-3 text-sm font-normal text-[#06201c]"><option value="">All statuses</option>{["pending", "synced", "failed", "removed", "missing_externally"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label></div>{itemsQuery.isPending ? <StateMessage title="Loading synchronization history" /> : itemsQuery.isError ? <StateMessage title={calendarSyncErrorMessage(itemsQuery.error)} error /> : itemsQuery.data?.items.length ? <><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.08em] text-[#7f9d94]"><tr>{["Resource", "Scheduled", "Provider", "Status", "Attempts", "Last error", "Updated", "Action"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead><tbody>{itemsQuery.data.items.map((item) => <tr key={item.id} className="border-t border-[#edf3f0] align-top"><td className="px-3 py-3">{item.title}<span className="mt-1 block text-xs text-[#7f9d94]">{item.resource_type} / {item.resource_id}</span></td><td className="px-3 py-3">{formatTimestamp(item.starts_at)}</td><td className="px-3 py-3">{item.provider}</td><td className="px-3 py-3">{item.status}</td><td className="px-3 py-3">{item.attempts}</td><td className="max-w-xs break-words px-3 py-3 text-[#8f3b2f]">{item.last_error || "—"}</td><td className="px-3 py-3">{formatTimestamp(item.updated_at)}</td><td className="px-3 py-3">{item.status === "failed" || item.status === "missing_externally" ? <button type="button" disabled={retryPending} onClick={() => onRetry(item.id)} className="font-bold text-[#1f6a58] underline disabled:opacity-50">Retry</button> : "—"}</td></tr>)}</tbody></table></div><Pagination page={itemPage} totalPages={itemTotalPages} onPageChange={onItemPageChange} /></> : <p className="mt-4 text-sm text-[#52736a]">No synchronization records were returned.</p>}</section>; }

function InvitationHistory({ invitesQuery, inviteStatus, invitePage, inviteTotalPages, onStatusChange, onPageChange }: { invitesQuery: { data?: CalendarSyncInviteList; isPending: boolean; isError: boolean; error: unknown }; inviteStatus: string; invitePage: number; inviteTotalPages: number; onStatusChange: (value: string) => void; onPageChange: (value: number) => void }) { return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm"><h2 className="text-base font-bold text-[#06201c]">Customer invitation history</h2><p className="mt-1 text-sm text-[#52736a]">Backend-owned invitation delivery and retry history.</p><label className="mt-4 block w-fit text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">Status<select value={inviteStatus} onChange={(event) => onStatusChange(event.target.value)} className="mt-1 h-10 rounded-xl border border-[#d7e5df] px-3 text-sm font-normal text-[#06201c]"><option value="">All statuses</option><option value="sent">Sent</option><option value="failed">Failed</option></select></label>{invitesQuery.isPending ? <StateMessage title="Loading invitation history" /> : invitesQuery.isError ? <StateMessage title={calendarSyncErrorMessage(invitesQuery.error)} error /> : invitesQuery.data?.items.length ? <><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.08em] text-[#7f9d94]"><tr>{["Recipient", "Resource", "Method", "Sequence", "Status", "Attempts", "Error", "Created"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead><tbody>{invitesQuery.data.items.map((invite) => <tr key={invite.id} className="border-t border-[#edf3f0] align-top"><td className="px-3 py-3">{invite.recipient_email}</td><td className="px-3 py-3">{invite.resource_type} / {invite.resource_id}</td><td className="px-3 py-3">{invite.method}</td><td className="px-3 py-3">{invite.sequence}</td><td className="px-3 py-3">{invite.status}</td><td className="px-3 py-3">{invite.attempts}</td><td className="max-w-xs break-words px-3 py-3 text-[#8f3b2f]">{invite.last_error || "—"}</td><td className="px-3 py-3">{formatTimestamp(invite.created_at)}</td></tr>)}</tbody></table></div><Pagination page={invitePage} totalPages={inviteTotalPages} onPageChange={onPageChange} /></> : <p className="mt-4 text-sm text-[#52736a]">No invitation records were returned.</p>}</section>; }

function Pagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (value: number) => void }) { return <div className="mt-3 flex justify-end gap-2"><button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-bold text-[#1f6a58] disabled:opacity-40">Previous</button><span className="px-2 py-1.5 text-xs text-[#52736a]">Page {page} of {totalPages}</span><button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-bold text-[#1f6a58] disabled:opacity-40">Next</button></div>; }

function StateMessage({ title, error = false, onRetry }: { title: string; error?: boolean; onRetry?: () => void }) { return <div className={`mt-4 rounded-xl border p-4 text-sm ${error ? "border-[#f3d5d1] bg-[#fff7f6] text-[#8f3b2f]" : "border-[#edf3f0] bg-[#f9fcfa] text-[#52736a]"}`} role={error ? "alert" : "status"}>{title}{onRetry ? <button type="button" onClick={onRetry} className="ml-3 font-bold underline">Retry</button> : null}</div>; }

function Notice({ children, tone }: { children: ReactNode; tone: "info" | "success" | "warning" }) { const styles = tone === "warning" ? "border-[#e8d9a8] bg-[#fffaf0] text-[#805900]" : tone === "success" ? "border-[#bce8d1] bg-[#effaf4] text-[#167550]" : "border-[#cfe4da] bg-[#f4fbf7] text-[#31594d]"; return <div role="status" className={`rounded-xl border px-4 py-3 text-sm font-medium ${styles}`}>{children}</div>; }
