"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ConfirmationDialog } from "@ihp/ui";

import {
  deleteGeneratedEventMeeting,
  generateEventMeeting,
  getEventMeeting,
  getMeetingProviders,
  meetingIntegrationErrorMessage,
  meetingIntegrationQueryKeys,
  updateEventMeeting,
  type EventMeeting,
  type EventMeetingUpdate,
  type MeetingProvider,
  type MeetingProviderStatus,
} from "@ihp/enterprise-settings";

import { isProtectedMeetingLink } from "./event-meeting-link";
import type { Event } from "./events.service";

type EventMeetingManagementSectionProps = { event: Event };

function isVirtualDeliveryMode(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === "online" || normalized === "hybrid";
}

function isConnectedEligibleProvider(provider: MeetingProviderStatus): boolean {
  return provider.status === "connected" && provider.platform_enabled && provider.configured;
}

function providerLabel(provider: MeetingProvider, meeting: EventMeeting | undefined, providers: readonly MeetingProviderStatus[]): string {
  return providers.find((item) => item.provider === provider)?.label
    ?? (meeting?.provider === provider ? meeting.provider_label : null)
    ?? provider.replaceAll("_", " ");
}

function displayProvider(meeting: EventMeeting): string {
  return meeting.provider ? meeting.provider_label ?? meeting.provider.replaceAll("_", " ") : "Enterprise default";
}

function displayStatus(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatMeetingTimestamp(value: string | null | undefined): string {
  if (!value) return "Not provided";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function validMeetingUrl(value: string | null | undefined): string | null {
  if (!value || isProtectedMeetingLink(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}

function formatDialIn(value: Record<string, unknown> | null | undefined): string[] {
  if (!value) return [];
  return Object.entries(value).flatMap(([key, rawValue]) => {
    const label = key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    if (Array.isArray(rawValue)) {
      const values = rawValue.filter((item): item is string | number => typeof item === "string" || typeof item === "number");
      return values.length > 0 ? [`${label}: ${values.join(", ")}`] : [];
    }
    return typeof rawValue === "string" || typeof rawValue === "number" ? [`${label}: ${rawValue}`] : [];
  });
}

function getMeetingError(error: unknown): string {
  const message = meetingIntegrationErrorMessage(error);
  return message || "The Event meeting settings could not be updated. Please try again.";
}

function meetingSettingsChanged(meeting: EventMeeting, provider: MeetingProvider | null, autoGenerate: boolean, manualLink: string, clearManualLink: boolean): boolean {
  return provider !== meeting.provider
    || autoGenerate !== meeting.auto_generate
    || clearManualLink
    || (!autoGenerate && manualLink !== (meeting.manual_link ?? ""));
}

/** Renders whole-Event meeting settings and explicit meeting lifecycle actions. */
export default function EventMeetingManagementSection({ event }: EventMeetingManagementSectionProps) {
  const queryClient = useQueryClient();
  const virtualEvent = isVirtualDeliveryMode(event.delivery_mode);
  const onlineMeetingEnabled = event.modules?.online_meeting !== false;
  const eligible = virtualEvent && onlineMeetingEnabled;
  const meetingQuery = useQuery({
    queryKey: meetingIntegrationQueryKeys.event(event.id),
    queryFn: ({ signal }) => getEventMeeting(event.id, signal),
    enabled: eligible && Boolean(event.id),
    staleTime: 15_000,
    retry: 1,
  });
  const providersQuery = useQuery({
    queryKey: meetingIntegrationQueryKeys.providers,
    queryFn: ({ signal }) => getMeetingProviders(signal),
    enabled: eligible && Boolean(event.id),
    staleTime: 15_000,
    retry: 1,
  });
  const [provider, setProvider] = useState<MeetingProvider | null>(null);
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const [clearManualLink, setClearManualLink] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<"clear-manual" | "delete-generated" | null>(null);
  const meeting = meetingQuery.data;

  useEffect(() => {
    if (!meeting) return;
    setProvider(meeting.provider ?? null);
    setAutoGenerate(meeting.auto_generate);
    setManualLink(isProtectedMeetingLink(meeting.manual_link) ? "" : meeting.manual_link ?? "");
    setClearManualLink(false);
    setFeedback(null);
  }, [meeting]);

  const connectedProviders = useMemo(
    () => providersQuery.data?.items.filter(isConnectedEligibleProvider) ?? [],
    [providersQuery.data?.items],
  );
  const providerOptions = useMemo(() => {
    const options = [...connectedProviders];
    if (meeting?.provider && !options.some((item) => item.provider === meeting.provider)) {
      options.push({
        provider: meeting.provider,
        label: meeting.provider_label ?? displayProvider(meeting),
        platform_enabled: false,
        configured: false,
        can_connect: false,
        status: meeting.connection_status,
        account_email: null,
        account_name: null,
        connected_at: null,
        is_default: false,
      });
    }
    return options;
  }, [connectedProviders, meeting]);
  const manualLinkProtected = isProtectedMeetingLink(meeting?.manual_link) || (meeting?.link_source === "manual" && isProtectedMeetingLink(meeting?.meeting_link));
  const manualLinkActive = meeting?.link_source === "manual" || Boolean(meeting?.manual_link);
  const hasChanges = Boolean(meeting && meetingSettingsChanged(meeting, provider, autoGenerate, manualLink, clearManualLink));

  const invalidateMeetingQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: meetingIntegrationQueryKeys.event(event.id) }),
      queryClient.invalidateQueries({ queryKey: ["events", "detail", event.id] }),
      queryClient.invalidateQueries({ queryKey: ["events", "list"] }),
    ]);
  };
  const applyMeetingResult = async (result: EventMeeting, message: string) => {
    queryClient.setQueryData(meetingIntegrationQueryKeys.event(event.id), result);
    setFeedback(message);
    await invalidateMeetingQueries();
  };
  const refreshAfterPublication = async () => {
    await Promise.all([
      meetingQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: meetingIntegrationQueryKeys.eventSessions(event.id) }),
      queryClient.invalidateQueries({ queryKey: ["events", "detail", event.id] }),
      queryClient.invalidateQueries({ queryKey: ["calendar"] }),
      queryClient.invalidateQueries({ queryKey: ["unified-calendar"] }),
    ]);
  };
  const saveMutation = useMutation({
    mutationFn: (update: EventMeetingUpdate) => updateEventMeeting(event.id, update),
    onSuccess: (result) => applyMeetingResult(result, "Event meeting settings saved."),
    onError: (error) => setFeedback(getMeetingError(error)),
  });
  const generateMutation = useMutation({
    mutationFn: () => generateEventMeeting(event.id),
    onSuccess: (result) => applyMeetingResult(result, result.status === "failed" ? "Meeting generation failed. Review the guidance below and retry when ready." : "Meeting generation request completed."),
    onError: (error) => setFeedback(getMeetingError(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteGeneratedEventMeeting(event.id),
    onSuccess: (result) => applyMeetingResult(result, "Generated meeting deleted. Manual links were not changed."),
    onError: (error) => setFeedback(getMeetingError(error)),
  });

  if (!virtualEvent) return null;
  if (!onlineMeetingEnabled) {
    return <section className="rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-5"><h2 className="text-lg font-bold text-[#06201c]">Event meeting</h2><p className="mt-2 text-sm text-[#52736a]">Online Meeting is disabled for this Event, so no meeting settings were requested.</p></section>;
  }
  if (meetingQuery.isPending) return <MeetingShell><p role="status" className="text-sm text-[#52736a]">Loading Event meeting settings...</p></MeetingShell>;
  if (meetingQuery.isError || !meeting) return <MeetingShell><div role="alert" className="text-sm text-[#b42318]">{getMeetingError(meetingQuery.error)}<button type="button" onClick={() => void meetingQuery.refetch()} className="ml-3 font-bold underline">Retry</button></div></MeetingShell>;

  const displayedLink = meeting.link_source === "manual" ? meeting.manual_link ?? meeting.meeting_link : meeting.meeting_link ?? meeting.manual_link;
  const safeLink = validMeetingUrl(displayedLink);
  const generatedMeetingReady = meeting.link_source === "generated" && meeting.status === "created";
  const canGenerate = autoGenerate && !hasChanges && meeting.connection_status === "connected" && !manualLinkActive && !manualLinkProtected && !generatedMeetingReady && !generateMutation.isPending && !saveMutation.isPending && !deleteMutation.isPending;
  const canDeleteGenerated = generatedMeetingReady && !hasChanges && !deleteMutation.isPending && !saveMutation.isPending && !generateMutation.isPending;
  const generationActionLabel = meeting.status === "failed" ? "Retry generation" : "Generate now";
  const save = () => {
    if (!meeting || saveMutation.isPending || !hasChanges) return;
    const update: EventMeetingUpdate = {};
    if (provider !== meeting.provider) update.provider = provider;
    if (autoGenerate !== meeting.auto_generate) update.auto_generate = autoGenerate;
    if (clearManualLink) update.manual_link = null;
    else if (!autoGenerate && manualLink !== (meeting.manual_link ?? "")) update.manual_link = manualLink;
    if (Object.keys(update).length > 0) saveMutation.mutate(update);
  };
  const copyLink = async () => {
    if (!safeLink || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(safeLink);
      setCopyFeedback("Meeting link copied.");
    } catch {
      setCopyFeedback("The meeting link could not be copied.");
    }
  };
  const onAutomaticChange = (checked: boolean) => {
    if (checked && manualLinkActive && !clearManualLink) {
      setConfirmation("clear-manual");
      return;
    }
    if (!checked && clearManualLink) {
      setClearManualLink(false);
      setManualLink(meeting.manual_link ?? "");
    }
    setAutoGenerate(checked);
  };
  const deleteGenerated = () => {
    if (canDeleteGenerated) setConfirmation("delete-generated");
  };

  return <MeetingShell>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Whole-Event meeting</p><h2 className="mt-1 text-lg font-bold text-[#06201c]">Meeting</h2></div>
      <span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-bold capitalize text-[#1f6a58]">{displayStatus(meeting.status)}</span>
    </div>
    {autoGenerate && !generatedMeetingReady && meeting.status !== "failed" && event.status !== "published" ? <p role="status" className="mt-3 rounded-xl bg-[#f4faf7] px-4 py-3 text-sm font-semibold text-[#31594d]">Automatic generation scheduled. Your meeting link will be generated automatically when you publish this Event. No manual action is required.</p> : null}
    {autoGenerate && !generatedMeetingReady && meeting.status !== "failed" && event.status === "published" ? <p role="status" className="mt-3 rounded-xl bg-[#f4faf7] px-4 py-3 text-sm text-[#31594d]">This Event is published and no generated meeting is ready. When eligible, use {canGenerate ? <button type="button" disabled={generateMutation.isPending} onClick={() => generateMutation.mutate()} className="font-bold underline">{generateMutation.isPending ? "Generating…" : "Generate now"}</button> : <strong>Generate now</strong>} to request generation. <button type="button" onClick={() => void refreshAfterPublication()} className="font-bold underline">Refresh meeting status</button></p> : null}
    {generatedMeetingReady ? <p role="status" className="mt-3 rounded-xl bg-[#f4faf7] px-4 py-3 text-sm font-semibold text-[#31594d]">Meeting generated successfully.</p> : null}
    {feedback ? <p role="status" className="mt-4 rounded-xl border border-[#cfe4da] bg-[#f4fbf7] px-4 py-3 text-sm font-semibold text-[#31594d]">{feedback}</p> : null}
    {providersQuery.isError ? <p role="status" className="mt-4 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-3 text-sm text-[#735c1e]">Connected provider choices could not be refreshed. Existing Event settings are preserved.</p> : null}
    <p className="mt-3 text-sm text-[#52736a]">{manualLinkActive ? "Manual link in use" : `${displayProvider(meeting)} · ${autoGenerate ? "Automatic generation" : "No separate link configured"} · ${displayStatus(meeting.connection_status)}`}</p>
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <label className="text-sm font-semibold text-[#52736a]">Meeting provider<select aria-label="Event meeting provider" value={provider ?? ""} disabled={saveMutation.isPending} onChange={(change) => setProvider((change.target.value || null) as MeetingProvider | null)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c]">
        <option value="">Enterprise default</option>
        {providerOptions.map((item) => <option key={item.provider} value={item.provider} disabled={!isConnectedEligibleProvider(item)}>{providerLabel(item.provider, meeting, providerOptions)}{!isConnectedEligibleProvider(item) ? " (unavailable)" : ""}</option>)}
      </select></label>
      <div><p className="text-sm font-semibold text-[#52736a]">Automatic meeting generation</p><label className="mt-2 flex items-center gap-2 text-sm text-[#06201c]"><input type="checkbox" checked={autoGenerate} disabled={manualLinkProtected || saveMutation.isPending} onChange={(change) => onAutomaticChange(change.target.checked)} /> {event.status === "published" ? (autoGenerate ? "Automatic meeting generation is enabled" : "Enable automatic meeting generation") : "Generate automatically when the Event is published"}</label>{manualLinkProtected ? <p className="mt-1 text-xs font-semibold text-[#735c1e]">The existing protected manual link is preserved and cannot be cleared from this view.</p> : null}</div>
    </div>
    {!autoGenerate ? <label className="mt-4 block text-sm font-semibold text-[#52736a]">Manual meeting URL<input aria-label="Manual meeting URL" type="url" value={manualLink} disabled={manualLinkProtected || saveMutation.isPending} onChange={(change) => setManualLink(change.target.value)} placeholder="https://" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] disabled:cursor-not-allowed disabled:bg-[#f1f4f3]" />{manualLinkProtected ? <span className="mt-1 block text-xs text-[#735c1e]">Protected meeting link</span> : <span className="mt-1 block text-xs font-normal text-[#7f9d94]">Manual links take priority over generated links.</span>}</label> : null}
    {manualLinkActive && !manualLinkProtected ? <p className="mt-3 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-3 text-sm text-[#735c1e]">A manual link is active. Clear it explicitly before automatic generation can be used.</p> : null}
    {manualLinkActive && !manualLinkProtected ? <p className="mt-2 text-sm text-[#31594d]">The manually provided meeting link is currently being used and takes precedence.</p> : null}
    {meeting.connection_status !== "connected" && autoGenerate && !manualLinkActive ? <p className="mt-3 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-3 text-sm text-[#735c1e]">This provider needs attention before an automatic meeting can be generated. Reconnect it in <a href="/admin/settings" className="font-bold underline">Meeting Integrations</a>.</p> : null}
    <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4"><p className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Meeting link</p>{isProtectedMeetingLink(displayedLink) ? <p className="mt-1 text-sm font-semibold text-[#735c1e]">Protected meeting link</p> : safeLink ? <><a href={safeLink} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm font-semibold text-[#1f6a58] underline">{safeLink}</a><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void copyLink()} className="rounded-full border border-[#1f6a58] px-3 py-2 text-xs font-bold text-[#1f6a58]">Copy link</button><a href={safeLink} target="_blank" rel="noreferrer" className="rounded-full bg-[#1f6a58] px-3 py-2 text-xs font-bold text-white">Open link</a></div>{copyFeedback ? <p role="status" className="mt-2 text-xs text-[#52736a]">{copyFeedback}</p> : null}</> : <p className="mt-1 text-sm text-[#52736a]">{autoGenerate ? "The link will appear after the meeting is generated." : "No meeting link is configured."}</p>}</div>
    {meeting.passcode || meeting.generated_at || meeting.attempts !== undefined || formatDialIn(meeting.dial_in).length ? <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-[#52736a]">Meeting details</summary><div className="mt-2 flex flex-wrap gap-4">{meeting.passcode ? <MeetingValue label="Passcode" value={meeting.passcode} /> : null}{meeting.generated_at ? <MeetingValue label="Generated" value={formatMeetingTimestamp(meeting.generated_at)} /> : null}{meeting.attempts !== undefined ? <MeetingValue label="Attempts" value={String(meeting.attempts)} /> : null}{formatDialIn(meeting.dial_in).map((value) => <MeetingValue key={value} label="Dial-in" value={value} />)}</div></details> : null}
    {meeting.status === "failed" ? <div role="alert" className="mt-4 rounded-xl border border-[#f0d5d1] bg-[#fff8f7] p-4 text-sm text-[#8f241b]"><p className="font-bold">Meeting generation failed.</p>{meeting.last_error ? <p className="mt-1 whitespace-pre-wrap">{meeting.last_error}</p> : null}{meeting.attempts !== undefined ? <p className="mt-1">Attempts: {meeting.attempts}</p> : null}<p className="mt-1">Check the provider connection and retry when the Event is eligible.</p></div> : null}
    <div className="mt-5 flex flex-wrap items-center gap-2"><button type="button" disabled={!hasChanges || saveMutation.isPending} onClick={save} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{saveMutation.isPending ? "Saving..." : "Save meeting settings"}</button>{canGenerate ? <details className="relative"><summary className="cursor-pointer list-none rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#52736a]">Advanced</summary><button type="button" disabled={generateMutation.isPending} onClick={() => generateMutation.mutate()} className="absolute right-0 z-10 mt-1 whitespace-nowrap rounded-xl border border-[#d7e5df] bg-white px-3 py-2 text-xs font-bold text-[#52736a]">{generateMutation.isPending ? "Generating..." : generationActionLabel}</button></details> : null}{canDeleteGenerated ? <button type="button" disabled={deleteMutation.isPending} onClick={deleteGenerated} className="rounded-full border border-[#b42318] px-4 py-2 text-sm font-bold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-50">{deleteMutation.isPending ? "Deleting..." : "Delete generated meeting"}</button> : null}</div>
    <ConfirmationDialog open={confirmation !== null} title={confirmation === "delete-generated" ? "Delete generated meeting?" : "Switch to automatic generation?"} description={confirmation === "delete-generated" ? "This removes the provider meeting and generated link. Any manual link remains unchanged." : "The current manual link will be cleared before automatic generation is enabled."} confirmLabel={confirmation === "delete-generated" ? "Delete generated meeting" : "Clear link and continue"} destructive onConfirm={() => { if (confirmation === "delete-generated") deleteMutation.mutate(); else { setClearManualLink(true); setManualLink(""); setAutoGenerate(true); } setConfirmation(null); }} onCancel={() => setConfirmation(null)} />
  </MeetingShell>;
}

function MeetingShell({ children }: { children: React.ReactNode }) {
  return <section className="mt-6 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">{children}</section>;
}

function MeetingValue({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-[#f9fcfa] px-3 py-2"><p className="text-xs font-semibold text-[#7f9d94]">{label}</p><p className="mt-1 break-words text-sm font-semibold text-[#06201c]">{value}</p></div>;
}
