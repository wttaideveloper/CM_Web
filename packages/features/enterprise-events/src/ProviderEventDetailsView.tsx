"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "next/navigation";
import React, { useEffect, useMemo, useRef } from "react";

import { useAuth } from "@ihp/auth";

import {
  EventCalendarDownloadAction,
  SessionCalendarDownloadAction,
} from "./EventCalendarDownloadActions";
import {
  displayValue,
  formatEventDate,
  formatEventScheduleDateTime,
  formatEventTime,
  formatTimeZoneLabel,
} from "./event-detail-formatters";
import { getEventStatusBadgeClass, getEventStatusLabel } from "./event-status";
import {
  getEventById,
  type Event,
  type EventSessionRecord,
} from "./events.service";
import {
  getEventSessionId,
  getProviderAssignedSessions,
  getProviderFocusedSessionId,
} from "./provider-event-access";
import { isProtectedMeetingLink } from "./event-meeting-link";

/** Renders the authenticated Provider's read-only, assignment-scoped Event view. */
export default function ProviderEventDetailsView() {
  const { eventId } = useParams<{ eventId: string }>();
  const searchParams = useSearchParams();
  const { userId } = useAuth();
  const focusedSessionRef = useRef<HTMLDivElement | null>(null);
  const requestedSessionId = searchParams.get("session_id");
  const eventQuery = useQuery({
    queryKey: ["events", "detail", eventId],
    queryFn: () => getEventById(eventId),
    enabled: Boolean(eventId),
    staleTime: 30_000,
    retry: 1,
  });

  const event = eventQuery.data;
  const assignedSessions = useMemo(
    () => getProviderAssignedSessions(event?.sessions ?? [], userId),
    [event?.sessions, userId],
  );
  const focusedSessionId = getProviderFocusedSessionId(requestedSessionId, assignedSessions);
  const hasInvalidRequestedSession = Boolean(requestedSessionId?.trim()) && !focusedSessionId;

  useEffect(() => {
    if (!focusedSessionId || !focusedSessionRef.current) return;
    focusedSessionRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusedSessionId]);

  if (eventQuery.isLoading) return <ProviderEventDetailsSkeleton />;
  if (eventQuery.isError || !event) {
    return (
      <main className="w-full rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm">
        <p role="alert" className="font-semibold text-[#b42318]">Unable to load this Event.</p>
        <button type="button" onClick={() => void eventQuery.refetch()} className="mt-3 text-sm font-semibold text-[#1f6a58] underline">Try again</button>
      </main>
    );
  }

  return (
    <main className="w-full space-y-6">
      <header className="border-b border-[#edf3f0] pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#7f9d94]">Event</p>
            <h1 className="mt-2 text-2xl font-bold text-[#06201c] sm:text-3xl">{displayValue(event.title)}</h1>
            <p className="mt-2 text-sm text-[#52736a]">{displayValue(event.delivery_mode)} · {displayValue(event.enterprise_name ?? "Tenant-owned")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${getEventStatusBadgeClass(event.status)}`}>{getEventStatusLabel(event.status)}</span>
            <EventCalendarDownloadAction eventId={event.id} />
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3" aria-label="Event schedule">
          <ScheduleCard label="Starts" value={formatEventScheduleDateTime(event.start_date, event.time_zone)} />
          <ScheduleCard label="Ends" value={formatEventScheduleDateTime(event.end_date, event.time_zone)} />
          <ScheduleCard label="Timezone" value={displayValue(event.time_zone)} />
        </div>
      </header>

      {hasInvalidRequestedSession ? <p role="status" className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-4 py-3 text-sm font-semibold text-[#52736a]">The selected session is unavailable.</p> : null}

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#06201c]">Event overview</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#183d32]">{event.description || "No description provided."}</p>
      </section>

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#06201c]">Event details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <ReadOnlyValue label="Start date" value={formatEventDate(event.start_date, event.time_zone)} />
          <ReadOnlyValue label="Start time" value={formatEventTime(event.start_date, event.time_zone)} />
          <ReadOnlyValue label="End date" value={formatEventDate(event.end_date, event.time_zone)} />
          <ReadOnlyValue label="End time" value={formatEventTime(event.end_date, event.time_zone)} />
          <ReadOnlyValue label="Timezone" value={formatTimeZoneLabel(event.time_zone)} />
          <ReadOnlyValue label="Delivery mode" value={displayValue(event.delivery_mode)} />
          <ReadOnlyValue label="Venue" value={formatVenue(event)} />
          <ReadOnlyValue label="Meeting provider" value={displayValue(event.meeting_provider)} />
        </div>
        <ProviderMeetingLink label="Meeting link" value={event.meeting_link} />
      </section>

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="provider-assigned-sessions-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="provider-assigned-sessions-heading" className="text-lg font-bold text-[#06201c]">Assigned sessions</h2>
            <p className="mt-1 text-sm text-[#52736a]">Sessions assigned to your Provider account.</p>
          </div>
          <span className="rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-bold text-[#1f6a58]">{assignedSessions.length}</span>
        </div>
        {assignedSessions.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] px-4 py-6 text-sm font-semibold text-[#52736a]">No sessions are assigned to your account.</p> : (
          <div className="mt-5 space-y-4">
            {assignedSessions.map((session) => {
              const sessionId = getEventSessionId(session);
              return <ProviderSessionCard key={sessionId ?? `${session.title}-${session.session_date}`} eventId={event.id} session={session} focused={sessionId === focusedSessionId} focusedSessionRef={sessionId === focusedSessionId ? focusedSessionRef : undefined} />;
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function ProviderSessionCard({ eventId, session, focused, focusedSessionRef }: { eventId: string; session: EventSessionRecord; focused: boolean; focusedSessionRef?: React.RefObject<HTMLDivElement | null> }) {
  const sessionId = getEventSessionId(session);
  return (
    <article ref={focusedSessionRef} className={`rounded-xl border p-4 ${focused ? "border-[#1f6a58] bg-[#f4faf7] ring-2 ring-[#1f6a58]/20" : "border-[#edf3f0] bg-[#f9fcfa]"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#06201c]">{displayValue(session.title)}</h3>
          {focused ? <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-[#1f6a58]">Selected session</p> : null}
        </div>
        {sessionId ? <SessionCalendarDownloadAction eventId={eventId} sessionId={sessionId} /> : null}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <ReadOnlyValue label="Date" value={session.session_date ? formatEventDate(session.session_date, "UTC") : "Not provided"} />
        <ReadOnlyValue label="Time" value={formatSessionTime(session)} />
        <ReadOnlyValue label="Location" value={displayValue(session.location)} />
        <ReadOnlyValue label="Speaker" value={displayValue(session.speaker)} />
      </div>
      {session.description ? <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#183d32]">{session.description}</p> : null}
      <ProviderMeetingLink label="Session meeting link" value={session.meeting_link} />
    </article>
  );
}

function ProviderMeetingLink({ label, value }: { label: string; value: string | null | undefined }) {
  const normalizedValue = typeof value === "string" ? value.trim() : "";
  const href = normalizedValue && !isProtectedMeetingLink(normalizedValue) && isHttpUrl(normalizedValue) ? normalizedValue : null;
  return <div className="mt-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p>{href ? <a href={href} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm font-semibold text-[#1f6a58] underline">{href}</a> : <p className="mt-1 text-sm font-semibold text-[#06201c]">{isProtectedMeetingLink(normalizedValue) ? "Protected meeting link" : displayValue(value)}</p>}</div>;
}

function ScheduleCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-[#e8f6ee] px-3 py-2 text-[#1f6a58]"><p className="text-[10px] font-bold uppercase tracking-[0.12em]">{label}</p><p className="mt-1 break-words text-sm font-bold leading-5 [overflow-wrap:anywhere]">{value}</p></div>;
}

function ReadOnlyValue({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p><p className="mt-1 break-words text-sm font-semibold text-[#06201c]">{value}</p></div>;
}

function formatVenue(event: Event): string {
  return [event.venue?.name, event.venue?.address, event.venue?.city].filter((value): value is string => Boolean(value?.trim())).join(", ") || displayValue(event.location_id);
}

function formatSessionTime(session: EventSessionRecord): string {
  return [session.start_time, session.end_time].filter((value): value is string => Boolean(value?.trim())).join(" – ") || "Not provided";
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function ProviderEventDetailsSkeleton() {
  return <div role="status" aria-label="Loading Provider Event details" className="space-y-4"><div className="h-10 w-2/5 animate-pulse rounded bg-[#edf3f0]" /><div className="h-40 animate-pulse rounded-2xl bg-[#edf3f0]" /><div className="h-56 animate-pulse rounded-2xl bg-[#edf3f0]" /></div>;
}
