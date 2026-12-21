"use client";

import React from "react";
import { ConfirmationDialog } from "@ihp/ui";
import type { EventMeetingUpdate, MeetingProvider, MeetingProviderStatus, MeetingProvidersResponse, SessionMeeting } from "@ihp/enterprise-settings";
import { isProtectedMeetingLink } from "./event-meeting-link";
import type { EventSessionRecord } from "./events.service";

export type SessionMeetingDraftValue = { provider: MeetingProvider | null; autoGenerate: boolean; manualLink: string };
/** Copy used when a session relies on its parent's meeting resource. */
export const NO_SEPARATE_EVENT_SESSION_MEETING_MESSAGE = "No separate meeting — attendees use the Event's meeting, if available.";
export type SessionMeetingControlProps = {
  sessionLabel: string;
  value: SessionMeetingDraftValue;
  providers?: MeetingProvidersResponse;
  providersLoading?: boolean;
  providersError?: boolean;
  persistedMeeting?: SessionMeeting;
  eventProvider?: MeetingProvider | null;
  disabled?: boolean;
  readOnly?: boolean;
  saving?: boolean;
  onSave?: (value: SessionMeetingDraftValue) => void;
  onGenerate?: () => void;
  onDeleteGenerated?: () => void;
  generationLabel?: string;
  eventStatus?: string;
  showSummary?: boolean;
};

export function sessionMeetingValue(meeting?: SessionMeeting | null): SessionMeetingDraftValue {
  return { provider: meeting?.provider ?? null, autoGenerate: meeting?.auto_generate ?? false, manualLink: meeting?.manual_link ?? "" };
}

export function buildSessionMeetingUpdate(value: SessionMeetingDraftValue, initial: SessionMeetingDraftValue, clearManualLink = false): EventMeetingUpdate {
  const update: EventMeetingUpdate = {};
  if (value.provider !== initial.provider) update.provider = value.provider;
  if (value.autoGenerate !== initial.autoGenerate) update.auto_generate = value.autoGenerate;
  if (clearManualLink) update.manual_link = null;
  else if (!value.autoGenerate && value.manualLink !== initial.manualLink) update.manual_link = value.manualLink;
  return update;
}

export function sessionMeetingSummary(value: SessionMeetingDraftValue, meeting?: SessionMeeting | null, providerItems?: MeetingProvidersResponse["items"]): string {
  const provider = value.provider ? providerItems?.find((item) => item.provider === value.provider)?.label ?? value.provider.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Enterprise default";
  if (meeting?.link_source === "manual" || Boolean(meeting?.manual_link && !meeting.auto_generate)) return "Manual link in use";
  if (meeting?.status === "failed") return "Generation failed";
  if (meeting?.link_source === "generated" && meeting.status === "created") return value.autoGenerate ? "Meeting generated" : "Generated meeting retained; automatic generation off";
  if (meeting?.auto_generate || value.autoGenerate) return `Automatic · ${provider}`;
  if (meeting?.status === "none" && meeting.provider == null && !meeting.auto_generate && !meeting.manual_link) return NO_SEPARATE_EVENT_SESSION_MEETING_MESSAGE;
  if (value.manualLink.trim()) return "Manual link in use";
  return NO_SEPARATE_EVENT_SESSION_MEETING_MESSAGE;
}

/** Creates a conservative identity for matching newly persisted sessions without relying on array order. */
export function sessionIdentityFingerprint(session: { session_date?: string | null; title?: string | null; start_time?: string | null; end_time?: string | null; speaker?: string | null }): string {
  return [session.session_date ?? "", session.title ?? "", session.start_time ?? "", session.end_time ?? "", session.speaker ?? ""].map((value) => value.trim().toLowerCase()).join("\u001f");
}

/** Resolves a session ID only when the backend result provides one unambiguous match. */
export function resolvePersistedSessionId(draft: { id?: string; session_date?: string | null; title?: string | null; start_time?: string | null; end_time?: string | null; speaker?: string | null }, persisted: readonly EventSessionRecord[]): string {
  if (draft.id) {
    if (persisted.some((session) => session.id === draft.id)) return draft.id;
    throw new Error("A configured session meeting could not be matched to its persisted session ID.");
  }
  const matches = persisted.filter((session) => sessionIdentityFingerprint(session) === sessionIdentityFingerprint(draft));
  if (matches.length !== 1) throw new Error("A configured session meeting could not be matched unambiguously after saving sessions. No meeting setting was guessed.");
  const resolvedId = matches[0]?.id;
  if (typeof resolvedId !== "string" || !resolvedId) throw new Error("A configured session meeting did not receive a persisted session ID. No meeting setting was guessed.");
  return resolvedId;
}

function isConnected(item: MeetingProviderStatus): boolean { return item.status === "connected" && item.platform_enabled && item.configured; }
function providerText(provider: MeetingProvider | null, providers?: MeetingProvidersResponse): string { return provider ? providers?.items.find((item) => item.provider === provider)?.label ?? provider.replaceAll("_", " ") : "Enterprise default"; }
function displayStatus(value: string): string { return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function safeUrl(value: string | null | undefined): string | null {
  if (!value || isProtectedMeetingLink(value)) return null;
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:" ? value : null; } catch { return null; }
}

/** Renders a compact per-session meeting summary and configuration modal. */
export default function EventSessionMeetingControl({ sessionLabel, value, providers, providersLoading = false, providersError = false, persistedMeeting, eventProvider, disabled = false, readOnly = false, saving = false, onSave, onGenerate, onDeleteGenerated, generationLabel = "Generate now", eventStatus = "draft", showSummary = true }: SessionMeetingControlProps) {
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(value);
  const [selectedMode, setSelectedMode] = React.useState<"none" | "manual" | "automatic">(value.manualLink.trim() ? "manual" : value.autoGenerate ? "automatic" : "none");
  const [confirmation, setConfirmation] = React.useState<"clear-manual" | "leave-automatic" | "delete-generated" | null>(null);
  const protectedLink = isProtectedMeetingLink(value.manualLink) || isProtectedMeetingLink(persistedMeeting?.manual_link) || isProtectedMeetingLink(persistedMeeting?.meeting_link);
  const generatedReady = persistedMeeting?.link_source === "generated" && persistedMeeting.status === "created";
  const displayedLink = persistedMeeting?.manual_link || value.manualLink || persistedMeeting?.meeting_link;
  const url = safeUrl(displayedLink);
  const connectedProviders = providers?.items.filter(isConnected) ?? [];
  const unavailable = draft.provider && !connectedProviders.some((item) => item.provider === draft.provider) ? providers?.items.find((item) => item.provider === draft.provider) : undefined;
  const eventProviderLabel = eventProvider ? providerText(eventProvider, providers) : null;
  const eventProviderConnected = Boolean(eventProvider && connectedProviders.some((item) => item.provider === eventProvider));
  const openEditor = () => { setDraft(value); setSelectedMode(value.manualLink.trim() ? "manual" : value.autoGenerate ? "automatic" : "none"); setOpen(true); };
  const mode = selectedMode;
  const manualUrlIsValid = !draft.manualLink.trim() || Boolean(safeUrl(draft.manualLink.trim()));
  const changeMode = (nextMode: "none" | "manual" | "automatic") => {
    if (nextMode === mode) return;
    if (nextMode === "automatic" && draft.manualLink.trim()) { pendingMode.current = nextMode; setConfirmation("clear-manual"); return; }
    if (nextMode !== "automatic" && mode === "automatic" && generatedReady) { pendingMode.current = nextMode; setConfirmation("leave-automatic"); return; }
    if (nextMode === "none" && draft.manualLink.trim()) { pendingMode.current = nextMode; setConfirmation("clear-manual"); return; }
    pendingMode.current = null;
    setSelectedMode(nextMode);
    setDraft((current) => ({ ...current, autoGenerate: nextMode === "automatic", manualLink: nextMode === "manual" ? current.manualLink : "" }));
  };
  const confirmChange = () => {
    if (confirmation === "delete-generated") { onDeleteGenerated?.(); setOpen(false); }
    else if (confirmation === "clear-manual") {
      const nextMode = pendingMode.current ?? "none";
      setSelectedMode(nextMode);
      setDraft((current) => ({ ...current, autoGenerate: nextMode === "automatic", manualLink: "" }));
    } else if (confirmation === "leave-automatic") {
      const nextMode = pendingMode.current ?? "none";
      setSelectedMode(nextMode);
      setDraft((current) => ({ ...current, autoGenerate: false, manualLink: nextMode === "manual" ? current.manualLink : "" }));
    }
    pendingMode.current = null;
    setConfirmation(null);
  };
  const pendingMode = React.useRef<"none" | "manual" | "automatic" | null>(null);
  const requestMode = (nextMode: "none" | "manual" | "automatic") => changeMode(nextMode);
  const save = () => { onSave?.(draft); setOpen(false); };
  const summary = sessionMeetingSummary(value, persistedMeeting, providers?.items);

  return <div className="flex min-w-36 flex-col gap-1 text-xs">
    {showSummary ? <span className="font-semibold text-[#52736a]">{summary}</span> : null}
    <button type="button" disabled={disabled || readOnly} onClick={openEditor} className="self-start font-semibold text-[#1f6a58] underline disabled:opacity-50">Configure meeting</button>
    {open ? <div className="fixed inset-0 z-[80] flex items-end bg-[#06201c]/35 p-3 sm:items-center sm:justify-center sm:p-5" role="presentation">
      <div role="dialog" aria-modal="true" aria-label={`${sessionLabel} meeting configuration`} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-[#06201c]">Configure session meeting</h2><p className="mt-1 text-sm text-[#52736a]">Configure how attendees join this session.</p></div><button type="button" onClick={() => setOpen(false)} className="rounded-full border border-[#d7e5df] px-3 py-1 text-sm font-semibold">Close</button></div>
        {providersLoading ? <p role="status" className="mt-4 text-sm text-[#52736a]">Loading connected providers...</p> : null}
        {providersError ? <p role="status" className="mt-4 text-sm text-[#735c1e]">Connected provider choices could not be refreshed. Existing settings are preserved.</p> : null}
        {mode === "automatic" ? <p className="mt-3 text-xs text-[#52736a]">{eventStatus === "draft" ? "Automatic generation is scheduled for Event publication. Saving settings does not generate a meeting." : eventStatus === "published" ? "Saving settings does not generate a meeting. Use Generate now after saving when this session is eligible." : "Saving settings does not generate a meeting."}</p> : null}
        <label className="mt-4 block text-sm font-semibold text-[#06201c]">Session meeting mode<select aria-label="Session meeting mode" value={mode} disabled={protectedLink || saving || readOnly} onChange={(event) => requestMode(event.target.value as "none" | "manual" | "automatic")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal"><option value="none">No separate meeting</option><option value="manual">Manual meeting link</option><option value="automatic">Automatically generate meeting</option></select></label>
        {generatedReady && !value.autoGenerate ? <p role="status" className="mt-2 text-xs font-semibold text-[#735c1e]">Automatic generation off — existing meeting retained until explicitly deleted.</p> : null}
        {mode === "none" ? <p className="mt-2 text-xs text-[#52736a]">{generatedReady ? "The existing session meeting remains available until you explicitly delete it." : NO_SEPARATE_EVENT_SESSION_MEETING_MESSAGE}</p> : null}
        {mode === "manual" ? <p className="mt-2 text-xs text-[#52736a]">This session uses its configured manual link.</p> : null}
        {mode === "automatic" ? <p className="mt-2 text-xs text-[#52736a]">This session uses its own generated meeting when available.</p> : null}
        {protectedLink ? <p className="mt-2 text-xs font-semibold text-[#735c1e]">The existing protected link is preserved and cannot be changed here.</p> : null}
        {mode === "automatic" ? <label className="mt-4 block text-sm font-semibold text-[#06201c]">Meeting provider<select className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal" value={draft.provider ?? ""} disabled={saving || readOnly} onChange={(event) => setDraft({ ...draft, provider: event.target.value ? event.target.value as MeetingProvider : null })}><option value="">Enterprise default</option>{eventProviderConnected ? <option value={eventProvider ?? ""}>{`Event provider (${eventProviderLabel})`}</option> : null}{unavailable ? <option value={unavailable.provider} disabled>{unavailable.label} (unavailable)</option> : null}{connectedProviders.map((item) => <option key={item.provider} value={item.provider}>{item.label}</option>)}</select><span className="mt-1 block text-xs font-normal text-[#52736a]">The selected provider is saved explicitly for this session.</span>{providers?.items.find((item) => item.provider === draft.provider)?.status ? <span className="mt-1 block text-xs text-[#52736a]">Connection: {displayStatus(providers.items.find((item) => item.provider === draft.provider)?.status ?? "unknown")}</span> : null}</label> : null}
        {mode === "manual" ? <label className="mt-4 block text-sm font-semibold text-[#06201c]">Manual meeting link<input type="url" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal" value={protectedLink ? "" : draft.manualLink} disabled={protectedLink || saving} placeholder="https://..." aria-invalid={!manualUrlIsValid} onChange={(event) => setDraft({ ...draft, manualLink: event.target.value })} /><span className="mt-1 block text-xs font-normal text-[#52736a]">A manual link does not require a connected provider.</span>{!manualUrlIsValid ? <span role="alert" className="mt-1 block text-xs font-semibold text-[#b42318]">Enter a valid HTTP or HTTPS meeting link.</span> : null}</label> : null}
        {persistedMeeting?.status === "failed" && persistedMeeting.last_error ? <p role="alert" className="mt-3 rounded-xl bg-[#fff8f7] p-3 text-sm text-[#8f241b]">{persistedMeeting.last_error}</p> : null}
        <div className="mt-3 rounded-xl bg-[#f9fcfa] p-3 text-sm">
          {isProtectedMeetingLink(displayedLink) ? <p className="font-semibold text-[#735c1e]">Protected meeting link</p> : url ? <><a href={url} target="_blank" rel="noreferrer" className="break-all font-semibold text-[#1f6a58] underline">{url}</a><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => { void navigator.clipboard?.writeText(url); }} className="rounded-full border border-[#1f6a58] px-3 py-1 font-semibold text-[#1f6a58]">Copy link</button><a href={url} target="_blank" rel="noreferrer" className="rounded-full bg-[#1f6a58] px-3 py-1 font-semibold text-white">Open link</a></div></> : <p className="text-[#52736a]">No meeting link is ready.</p>}
          {mode === "automatic" && onGenerate ? <button type="button" onClick={() => { onGenerate(); setOpen(false); }} disabled={saving || readOnly} className="mt-2 rounded-full border border-[#1f6a58] px-3 py-1 font-semibold text-[#1f6a58]">{generationLabel}</button> : null}
          {generatedReady && onDeleteGenerated ? <button type="button" onClick={() => setConfirmation("delete-generated")} disabled={saving || readOnly} className="ml-2 mt-2 rounded-full border border-[#b42318] px-3 py-1 font-semibold text-[#b42318]">Delete generated meeting</button> : null}
        </div>
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold">Cancel</button>{!readOnly ? <button type="button" disabled={saving || (mode === "manual" && (!draft.manualLink.trim() || !manualUrlIsValid))} onClick={save} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving..." : "Save settings"}</button> : null}</div>
      </div>
    </div> : null}
    <ConfirmationDialog layer="nested" open={confirmation !== null} title={confirmation === "delete-generated" ? "Delete generated meeting?" : confirmation === "leave-automatic" ? "Change automatic meeting mode?" : "Change session meeting?"} description={confirmation === "delete-generated" ? "This removes the generated provider meeting. Any manual link remains unchanged." : confirmation === "leave-automatic" ? "The existing generated meeting will be kept. This only changes the saved automatic generation setting." : pendingMode.current === "automatic" ? "The existing manual link will be cleared before automatic generation is enabled." : "The existing manual meeting link will be removed from this session."} confirmLabel={confirmation === "delete-generated" ? "Delete generated meeting" : "Continue"} destructive={confirmation === "delete-generated" || confirmation === "clear-manual"} onConfirm={confirmChange} onCancel={() => { pendingMode.current = null; setConfirmation(null); }} />
  </div>;
}
