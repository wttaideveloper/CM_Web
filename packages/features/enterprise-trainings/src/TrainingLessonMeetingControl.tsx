"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ConfirmationDialog } from "@ihp/ui";
import {
  deleteGeneratedTrainingSessionMeeting,
  generateTrainingSessionMeeting,
  getMeetingProviders,
  getTrainingSessionMeeting,
  meetingIntegrationErrorMessage,
  meetingIntegrationQueryKeys,
  updateTrainingSessionMeeting,
  type EventMeetingUpdate,
  type MeetingProvider,
  type SessionMeeting,
} from "@ihp/enterprise-settings";

function isProtectedLink(value: string | null | undefined): boolean {
  return value?.trim().toLowerCase() === "protected";
}

function safeMeetingUrl(value: string | null | undefined): string | null {
  if (!value || isProtectedLink(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function meetingError(error: unknown): string {
  return meetingIntegrationErrorMessage(error) || "The lesson meeting could not be updated. Please try again.";
}

/** Restricts meeting controls to Live lessons that already have persisted IDs. */
export function isPersistedTrainingLiveLesson(lessonType: string, lessonId: string | null | undefined): boolean {
  return lessonType.trim().toLowerCase() === "live" && Boolean(lessonId?.trim());
}

/** Displays and manages the meeting resource attached to one persisted Training Live lesson. */
export default function TrainingLessonMeetingControl({ trainingId, lessonId, lessonTitle, canManage }: { trainingId: string; lessonId: string; lessonTitle: string; canManage: boolean }) {
  const queryClient = useQueryClient();
  const meetingKey = meetingIntegrationQueryKeys.trainingSession(trainingId, lessonId);
  const meetingQuery = useQuery({ queryKey: meetingKey, queryFn: async ({ signal }) => {
    const result = await getTrainingSessionMeeting(trainingId, lessonId, signal);
    if ((result.kind !== "training_lesson" && result.kind !== "training_session") || result.resource_id !== trainingId || result.session_id !== lessonId) {
      throw new Error("The meeting response did not match this Training lesson.");
    }
    return result;
  }, enabled: Boolean(trainingId && lessonId), retry: false, staleTime: 15_000 });
  const providersQuery = useQuery({ queryKey: meetingIntegrationQueryKeys.providers, queryFn: ({ signal }) => getMeetingProviders(signal), enabled: canManage, retry: false, staleTime: 15_000 });
  const meeting = meetingQuery.data;
  const [provider, setProvider] = useState<MeetingProvider | null>(null);
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pendingProviderChange, setPendingProviderChange] = useState<EventMeetingUpdate | null>(null);

  useEffect(() => {
    if (!meeting) return;
    setProvider(meeting.provider ?? null);
    setAutoGenerate(meeting.auto_generate);
    setManualLink(isProtectedLink(meeting.manual_link) ? "" : meeting.manual_link ?? "");
    setFeedback(null);
  }, [meeting]);

  const invalidateMeeting = async (result: SessionMeeting) => {
    queryClient.setQueryData(meetingKey, result);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: meetingKey }),
      queryClient.invalidateQueries({ queryKey: meetingIntegrationQueryKeys.trainingSessions(trainingId) }),
    ]);
  };
  const updateMutation = useMutation({ mutationFn: (update: EventMeetingUpdate) => updateTrainingSessionMeeting(trainingId, lessonId, update), onSuccess: async (result) => { await invalidateMeeting(result); setFeedback("Lesson meeting settings saved."); }, onError: (error) => setFeedback(meetingError(error)) });
  const generateMutation = useMutation({ mutationFn: () => generateTrainingSessionMeeting(trainingId, lessonId), onSuccess: async (result) => { await invalidateMeeting(result); setFeedback(result.status === "failed" ? "Meeting generation failed. Review the provider connection and retry." : "Lesson meeting generation completed."); }, onError: (error) => setFeedback(meetingError(error)) });
  const deleteMutation = useMutation({ mutationFn: () => deleteGeneratedTrainingSessionMeeting(trainingId, lessonId), onSuccess: async (result) => { await invalidateMeeting(result); setFeedback("Generated lesson meeting deleted."); }, onError: (error) => setFeedback(meetingError(error)) });

  if (meetingQuery.isPending) return <p role="status" className="mt-2 text-xs text-[#52736a]">Loading lesson meeting…</p>;
  if (meetingQuery.isError || !meeting) return <div role="alert" className="mt-2 text-xs text-[#b42318]">{meetingError(meetingQuery.error)} <button type="button" onClick={() => void meetingQuery.refetch()} className="font-bold underline">Retry</button></div>;

  const hasManualLink = Boolean(meeting.manual_link || meeting.link_source === "manual");
  const protectedLink = isProtectedLink(meeting.manual_link) || isProtectedLink(meeting.meeting_link);
  const generatedReady = meeting.link_source === "generated" && meeting.status === "created";
  const displayLink = safeMeetingUrl(meeting.manual_link || meeting.meeting_link);
  const providerItems = providersQuery.data?.items ?? [];
  const connectedProviders = providerItems.filter((item) => item.status === "connected" && item.platform_enabled && item.configured);
  const currentProviderUnavailable = Boolean(provider && !connectedProviders.some((item) => item.provider === provider));
  const pending = updateMutation.isPending || generateMutation.isPending || deleteMutation.isPending;
  const hasChanges = provider !== (meeting.provider ?? null) || autoGenerate !== meeting.auto_generate || (!protectedLink && !autoGenerate && manualLink !== (meeting.manual_link ?? ""));
  const canGenerate = canManage && autoGenerate && !hasManualLink && !generatedReady && meeting.connection_status === "connected" && !hasChanges && !pending;
  const save = () => {
    const update: EventMeetingUpdate = {};
    if (provider !== (meeting.provider ?? null)) update.provider = provider;
    if (autoGenerate !== meeting.auto_generate) update.auto_generate = autoGenerate;
    if (!protectedLink && !autoGenerate && manualLink !== (meeting.manual_link ?? "")) update.manual_link = manualLink;
    if (update.manual_link === "" && meeting.manual_link && !window.confirm(`Clear the existing manual meeting link for ${lessonTitle}?`)) return;
    if (!Object.keys(update).length) return;
    if (generatedReady && update.provider !== undefined && update.provider !== (meeting.provider ?? null)) {
      setPendingProviderChange(update);
      return;
    }
    updateMutation.mutate(update);
  };
  const providerLabel = meeting.provider_label ?? (meeting.provider ? meeting.provider.replaceAll("_", " ") : "Enterprise default");

  return <div className="mt-2 rounded-xl border border-[#e7efeb] bg-[#fbfdfb] px-3 py-2">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs"><span className="font-semibold text-[#52736a]">Meeting: {providerLabel}</span><span className="rounded-full bg-white px-2 py-1 font-bold capitalize text-[#1f6a58]">{meeting.status}</span><span className="text-[#52736a]">Connection: {meeting.connection_status.replaceAll("_", " ")}</span><button type="button" aria-expanded={expanded} aria-controls={expanded ? `training-lesson-meeting-${lessonId}` : undefined} onClick={() => setExpanded((current) => !current)} className="font-bold text-[#1f6a58] underline">{expanded ? "Hide meeting settings" : "Configure meeting"}</button></div>
    {expanded ? <div id={`training-lesson-meeting-${lessonId}`} className="mt-3 space-y-3 border-t border-[#e7efeb] pt-3">
      {protectedLink ? <p className="text-xs font-semibold text-[#735c1e]">Protected meeting link</p> : displayLink ? <a href={displayLink} target="_blank" rel="noreferrer" className="block break-all text-xs font-semibold text-[#1f6a58] underline">Open meeting link</a> : <p className="text-xs text-[#52736a]">No meeting link is ready.</p>}
      {!canManage ? <p className="text-xs text-[#52736a]">Meeting settings are read-only.</p> : <>
        {providersQuery.isError ? <p role="status" className="text-xs text-[#735c1e]">Connected providers could not be refreshed. Existing settings are preserved.</p> : null}
        <label className="block text-xs font-semibold text-[#52736a]">Meeting provider<select aria-label={`Meeting provider for ${lessonTitle}`} value={provider ?? ""} disabled={pending} onChange={(event) => setProvider((event.target.value || null) as MeetingProvider | null)} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-xs"><option value="">Enterprise default</option>{currentProviderUnavailable ? <option value={provider ?? ""} disabled>{meeting.provider_label ?? provider} (unavailable)</option> : null}{connectedProviders.map((item) => <option key={item.provider} value={item.provider}>{item.label}</option>)}</select></label>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#284940]"><input type="checkbox" checked={autoGenerate} disabled={protectedLink || pending} onChange={(event) => setAutoGenerate(event.target.checked)} />Automatic generation</label>
        {autoGenerate ? <p className="text-xs text-[#52736a]">Saving settings does not generate a meeting. Use Generate now when this lesson is eligible.</p> : <label className="block text-xs font-semibold text-[#52736a]">Manual meeting link<input type="url" value={manualLink} disabled={protectedLink || pending} onChange={(event) => setManualLink(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-xs" placeholder="https://..." /></label>}
        {hasManualLink ? <p className="text-xs text-[#735c1e]">The manual meeting link is active and takes priority over generated links.</p> : generatedReady && !autoGenerate ? <p className="text-xs text-[#735c1e]">Automatic generation is off; the existing generated meeting remains until explicitly deleted.</p> : null}
        {meeting.status === "failed" && meeting.last_error ? <p role="alert" className="text-xs text-[#b42318]">{meeting.last_error}</p> : null}
        {feedback ? <p role="status" className="text-xs text-[#52736a]">{feedback}</p> : null}
        <div className="flex flex-wrap gap-2">{hasChanges ? <button type="button" disabled={pending || (manualLink.trim() !== "" && !safeMeetingUrl(manualLink.trim()))} onClick={save} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">Save settings</button> : null}{canGenerate ? <button type="button" disabled={pending} onClick={() => generateMutation.mutate()} className="rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-bold text-[#1f6a58]">{meeting.status === "failed" ? "Retry generation" : "Generate now"}</button> : null}{canManage && generatedReady ? <button type="button" disabled={pending} onClick={() => { if (window.confirm(`Delete the generated meeting for ${lessonTitle}?`)) deleteMutation.mutate(); }} className="rounded-full border border-[#b42318] px-3 py-1.5 text-xs font-bold text-[#b42318]">Delete generated meeting</button> : null}</div>
      </>}
    </div> : null}
    <ConfirmationDialog layer="nested" open={pendingProviderChange !== null} title="Replace generated meeting?" description="Changing the provider will replace this generated meeting and change its meeting link. Continue?" confirmLabel="Change provider" onConfirm={() => { if (pendingProviderChange) updateMutation.mutate(pendingProviderChange); setPendingProviderChange(null); }} onCancel={() => { setPendingProviderChange(null); setProvider(meeting.provider ?? null); setAutoGenerate(meeting.auto_generate); setManualLink(isProtectedLink(meeting.manual_link) ? "" : meeting.manual_link ?? ""); }} />
  </div>;
}
