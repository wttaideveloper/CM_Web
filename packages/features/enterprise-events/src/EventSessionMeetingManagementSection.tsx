"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  deleteGeneratedEventSessionMeeting,
  generateEventSessionMeeting,
  getEventMeeting,
  getEventSessionMeetings,
  getMeetingProviders,
  meetingIntegrationErrorMessage,
  meetingIntegrationQueryKeys,
  updateEventSessionMeeting,
  type EventMeetingUpdate,
  type MeetingProvider,
  type SessionMeeting,
} from "@ihp/enterprise-settings";
import EventSessionMeetingControl, { buildSessionMeetingUpdate, sessionMeetingSummary, sessionMeetingValue, type SessionMeetingDraftValue } from "./EventSessionMeetingControl";
import { isProtectedMeetingLink } from "./event-meeting-link";
import type { Event, EventSessionRecord } from "./events.service";

type Props = { event: Event };

function isVirtual(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === "online" || normalized === "hybrid";
}

function display(value: string | null | undefined): string {
  return value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Not provided";
}

function timestamp(value: string | null | undefined): string {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function safeUrl(value: string | null | undefined): string | null {
  if (!value || isProtectedMeetingLink(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

function dialIn(value: Record<string, unknown> | null | undefined): string[] {
  if (!value) return [];
  return Object.entries(value).flatMap(([key, raw]) => {
    const label = display(key);
    if (Array.isArray(raw)) {
      const items = raw.filter((item): item is string | number => typeof item === "string" || typeof item === "number");
      return items.length ? [`${label}: ${items.join(", ")}`] : [];
    }
    return typeof raw === "string" || typeof raw === "number" ? [`${label}: ${raw}`] : [];
  });
}

function sessionFor(event: Event, id: string): EventSessionRecord | undefined {
  return event.sessions.find((session) => session.id === id);
}

function sessionLabel(session: EventSessionRecord | undefined, meeting: SessionMeeting): string {
  return session?.title ?? meeting.title ?? "Event session";
}

function sessionTime(session: EventSessionRecord | undefined): string {
  if (!session) return "Schedule not provided";
  return [session.session_date, session.start_time && session.end_time ? `${session.start_time}–${session.end_time}` : session.start_time ?? session.end_time].filter(Boolean).join(" · ") || "Schedule not provided";
}

function getError(error: unknown): string {
  return meetingIntegrationErrorMessage(error) || "The session meeting settings could not be updated. Please try again.";
}

export function sessionMeetingEffectiveValue(meeting?: SessionMeeting | null): SessionMeetingDraftValue {
  // The backend intentionally allows automatic generation and a manual link together; the manual link is effective.
  const value = sessionMeetingValue(meeting);
  if (meeting?.link_source === "manual" && meeting.manual_link) return { ...value, manualLink: meeting.manual_link };
  return value;
}

function mergeMeeting(items: readonly SessionMeeting[], result: SessionMeeting): SessionMeeting[] {
  const index = items.findIndex((item) => item.session_id === result.session_id);
  if (index < 0) return [...items, result];
  return items.map((item, current) => current === index ? result : item);
}

/** Renders independently managed meeting resources for persisted Event Sessions. */
export default function EventSessionMeetingManagementSection({ event }: Props) {
  const eligible = isVirtual(event.delivery_mode) && event.modules?.online_meeting !== false;
  const queryClient = useQueryClient();
  const sessionsQuery = useQuery({
    queryKey: meetingIntegrationQueryKeys.eventSessions(event.id),
    queryFn: ({ signal }) => getEventSessionMeetings(event.id, signal),
    enabled: eligible && Boolean(event.id),
    retry: false,
    staleTime: 15_000,
  });
  const eventMeetingQuery = useQuery({
    queryKey: meetingIntegrationQueryKeys.event(event.id),
    queryFn: ({ signal }) => getEventMeeting(event.id, signal),
    enabled: eligible && Boolean(event.id),
    retry: false,
    staleTime: 15_000,
  });
  const providersQuery = useQuery({
    queryKey: meetingIntegrationQueryKeys.providers,
    queryFn: ({ signal }) => getMeetingProviders(signal),
    enabled: eligible && Boolean(event.id),
    retry: false,
    staleTime: 15_000,
  });
  const [drafts, setDrafts] = useState<Record<string, SessionMeetingDraftValue>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [expandedSessions, setExpandedSessions] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!sessionsQuery.data) return;
    const next = Object.fromEntries(sessionsQuery.data.items.filter((item) => item.session_id).map((item) => [item.session_id, sessionMeetingEffectiveValue(item)]));
    setDrafts(next);
    setFeedback(null);
  }, [sessionsQuery.data]);

  const meetings = useMemo(() => sessionsQuery.data?.items ?? [], [sessionsQuery.data?.items]);
  const persistedSessions = useMemo(() => event.sessions.filter((session): session is Extract<EventSessionRecord, { id: string }> => typeof session.id === "string" && Boolean(session.id)), [event.sessions]);
  const meetingsBySession = useMemo(() => new Map(meetings.filter((meeting): meeting is SessionMeeting & { session_id: string } => typeof meeting.session_id === "string" && Boolean(meeting.session_id)).map((meeting) => [meeting.session_id, meeting])), [meetings]);
  const malformed = meetings.some((meeting) => !meeting.session_id || !sessionFor(event, meeting.session_id)) || persistedSessions.length !== event.sessions.length;
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: meetingIntegrationQueryKeys.eventSessions(event.id) }),
      queryClient.invalidateQueries({ queryKey: ["events", "detail", event.id] }),
      queryClient.invalidateQueries({ queryKey: ["events", "list"] }),
    ]);
  };
  const updateMutation = useMutation({
    mutationFn: ({ sessionId, update }: { sessionId: string; update: EventMeetingUpdate }) => updateEventSessionMeeting(event.id, sessionId, update),
    onSuccess: async (result) => {
      queryClient.setQueryData(meetingIntegrationQueryKeys.eventSessions(event.id), (current: { items: SessionMeeting[] } | undefined) => current ? { items: mergeMeeting(current.items, result) } : { items: [result] });
      setFeedback("Session meeting settings saved.");
      await invalidate();
    },
    onError: (error) => setFeedback(getError(error)),
  });
  const generateMutation = useMutation({
    mutationFn: (sessionId: string) => generateEventSessionMeeting(event.id, sessionId),
    onSuccess: async (result) => {
      queryClient.setQueryData(meetingIntegrationQueryKeys.eventSessions(event.id), (current: { items: SessionMeeting[] } | undefined) => current ? { items: mergeMeeting(current.items, result) } : { items: [result] });
      setFeedback(result.status === "failed" ? "Session meeting generation failed. Review the guidance and retry when ready." : "Session meeting generation request completed.");
      await invalidate();
    },
    onError: (error) => setFeedback(getError(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: (sessionId: string) => deleteGeneratedEventSessionMeeting(event.id, sessionId),
    onSuccess: async (result) => {
      queryClient.setQueryData(meetingIntegrationQueryKeys.eventSessions(event.id), (current: { items: SessionMeeting[] } | undefined) => current ? { items: mergeMeeting(current.items, result) } : { items: [result] });
      setFeedback("Generated session meeting deleted. Manual links were not changed.");
      await invalidate();
    },
    onError: (error) => setFeedback(getError(error)),
  });

  if (!isVirtual(event.delivery_mode)) return null;
  if (event.modules?.online_meeting === false) return <MeetingShell><h2 className="text-lg font-bold text-[#06201c]">Session meetings</h2><p className="mt-2 text-sm text-[#52736a]">Online Meeting is disabled for this Event, so session meeting settings were not requested.</p></MeetingShell>;
  if (sessionsQuery.isPending) return <MeetingShell><p role="status" className="text-sm text-[#52736a]">Loading session meeting settings...</p></MeetingShell>;
  if (sessionsQuery.isError || !sessionsQuery.data) return <MeetingShell><div role="alert" className="text-sm text-[#b42318]">{getError(sessionsQuery.error)}<button type="button" onClick={() => void sessionsQuery.refetch()} className="ml-3 font-bold underline">Retry</button></div></MeetingShell>;
  if (malformed) return <MeetingShell><div role="alert" className="text-sm text-[#b42318]">Session meeting settings did not include a session ID. No session meeting writes are enabled until the response can be matched safely.</div></MeetingShell>;

  const eventProvider = eventMeetingQuery.data?.provider ?? null;
  return <MeetingShell>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Event sessions</p><h2 className="mt-1 text-lg font-bold text-[#06201c]">Session meeting management</h2><p className="mt-1 text-sm text-[#52736a]">Configure a separate meeting for each session when needed. Saving settings does not generate a meeting.</p></div></div>
    {feedback ? <p role="status" className="mt-4 rounded-xl border border-[#cfe4da] bg-[#f4fbf7] px-4 py-3 text-sm font-semibold text-[#31594d]">{feedback}</p> : null}
    {providersQuery.isError ? <p role="status" className="mt-4 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-3 text-sm text-[#735c1e]">Connected provider choices could not be refreshed. Existing session settings are preserved.</p> : null}
    <div className="mt-4 space-y-4">{persistedSessions.map((session) => {
      const sessionId = session.id;
      const meeting = meetingsBySession.get(sessionId);
      const displayMeeting: SessionMeeting = meeting ?? { kind: "event_session", resource_id: event.id, session_id: sessionId, title: session.title, virtual: true, provider: null, provider_label: null, auto_generate: false, connection_status: "not_connected", manual_link: null, meeting_link: null, status: "none", link_source: "none", passcode: null, dial_in: null, last_error: null, attempts: 0, needs_attention: false, generated_at: null };
      const value = drafts[sessionId] ?? sessionMeetingEffectiveValue(meeting);
      const initial = sessionMeetingValue(displayMeeting);
      const update = buildSessionMeetingUpdate(value, initial);
      const manualActive = Boolean(displayMeeting.manual_link || displayMeeting.link_source === "manual");
      const generatedReady = displayMeeting.link_source === "generated" && displayMeeting.status === "created";
      const summary = sessionMeetingSummary(value, displayMeeting, providersQuery.data?.items);
      const providerSummary = displayMeeting.provider_label ?? (displayMeeting.provider ? display(displayMeeting.provider) : "Enterprise default");
      const canGenerate = value.autoGenerate && !manualActive && !generatedReady && displayMeeting.connection_status === "connected" && !Object.keys(update).length && !updateMutation.isPending && !generateMutation.isPending && !deleteMutation.isPending;
      const url = safeUrl(displayMeeting.manual_link || displayMeeting.meeting_link);
      const expanded = expandedSessions[sessionId] ?? false;
      const panelId = `event-session-meeting-${sessionId}`;
      return <article key={sessionId} className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-48 flex-1"><h3 className="font-bold text-[#06201c]">{sessionLabel(session, displayMeeting)}</h3><p className="mt-1 text-sm text-[#52736a]">{sessionTime(session)}{session?.speaker ? ` · ${session.speaker}` : ""}</p><p className="mt-1 text-xs font-semibold text-[#52736a]">{manualActive ? summary : `${providerSummary} · ${summary}`}</p></div>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#1f6a58]">{display(displayMeeting.status)}</span>
          <EventSessionMeetingControl sessionLabel={sessionLabel(session, displayMeeting)} value={value} persistedMeeting={meeting} providers={providersQuery.data} providersLoading={providersQuery.isLoading} providersError={providersQuery.isError} eventProvider={eventProvider} eventStatus={event.status} saving={updateMutation.isPending || generateMutation.isPending || deleteMutation.isPending} showSummary={false} onSave={(next) => { setDrafts((current) => ({ ...current, [sessionId]: next })); const nextUpdate = buildSessionMeetingUpdate(next, initial, next.autoGenerate && Boolean(value.manualLink.trim()) && !next.manualLink); if (Object.keys(nextUpdate).length) updateMutation.mutate({ sessionId, update: nextUpdate }); }} onGenerate={canGenerate ? () => generateMutation.mutate(sessionId) : undefined} onDeleteGenerated={generatedReady ? () => deleteMutation.mutate(sessionId) : undefined} generationLabel={displayMeeting.status === "failed" ? "Retry generation" : "Generate now"} />
          <button type="button" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined} onClick={() => setExpandedSessions((current) => ({ ...current, [sessionId]: !expanded }))} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#d7e5df] px-3 text-xs font-bold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">{expanded ? "Hide details" : "Show details"}<span aria-hidden="true" className="text-base leading-none">{expanded ? "⌃" : "⌄"}</span></button>
        </div>
        {expanded ? <div id={panelId} className="mt-4 border-t border-[#e1ebe6] pt-3">
          {isProtectedMeetingLink(displayMeeting.manual_link) || isProtectedMeetingLink(displayMeeting.meeting_link) ? <p className="text-sm font-semibold text-[#735c1e]">Protected meeting link</p> : url ? <div><a href={url} target="_blank" rel="noreferrer" className="break-all font-semibold text-[#1f6a58] underline">{url}</a><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={async () => { if (!navigator.clipboard) return; await navigator.clipboard.writeText(url); setCopyFeedback("Meeting link copied."); }} className="rounded-full border border-[#1f6a58] px-3 py-1 text-xs font-bold text-[#1f6a58]">Copy link</button><a href={url} target="_blank" rel="noreferrer" className="rounded-full bg-[#1f6a58] px-3 py-1 text-xs font-bold text-white">Open link</a>{copyFeedback ? <span role="status" className="self-center text-xs text-[#52736a]">{copyFeedback}</span> : null}</div></div> : <p className="text-sm text-[#52736a]">No meeting link is ready.</p>}
          {!manualActive && (displayMeeting.passcode || displayMeeting.generated_at || (displayMeeting.attempts ?? 0) > 0 || dialIn(displayMeeting.dial_in).length) ? <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-[#52736a]">Meeting details</summary><div className="mt-2 flex flex-wrap gap-3">{displayMeeting.passcode ? <Metric label="Passcode" value={displayMeeting.passcode} /> : null}{displayMeeting.generated_at ? <Metric label="Generated" value={timestamp(displayMeeting.generated_at)} /> : null}{(displayMeeting.attempts ?? 0) > 0 ? <Metric label="Attempts" value={String(displayMeeting.attempts)} /> : null}{dialIn(displayMeeting.dial_in).map((item) => <Metric key={item} label="Dial-in" value={item} />)}</div></details> : null}
          {!manualActive && displayMeeting.status === "failed" ? <div role="alert" className="mt-3 rounded-xl border border-[#f0d5d1] bg-[#fff8f7] p-3 text-sm text-[#8f241b]"><p className="font-bold">Session meeting generation failed.</p>{displayMeeting.last_error ? <p className="mt-1 whitespace-pre-wrap">{displayMeeting.last_error}</p> : null}{(displayMeeting.attempts ?? 0) > 0 ? <p className="mt-1">Attempts: {displayMeeting.attempts}</p> : null}</div> : null}
        </div> : null}
      </article>;
    })}</div>
  </MeetingShell>;
}

function MeetingShell({ children }: { children: React.ReactNode }) { return <section className="mt-6 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">{children}</section>; }
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-white px-3 py-2"><p className="text-xs font-semibold text-[#7f9d94]">{label}</p><p className="mt-1 break-words text-sm font-semibold text-[#06201c]">{value}</p></div>; }
