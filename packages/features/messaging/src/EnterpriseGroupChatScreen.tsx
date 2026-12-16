"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@ihp/auth";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import CreateTrainingGroupWizard from "./CreateTrainingGroupWizard";
import CreateGroupChoice, { EventGroupCreationBlocked } from "./CreateGroupChoice";
import EventGroupWizard from "./EventGroupWizard";
import GroupChatInvitationTabs from "./GroupChatInvitationTabs";
import GroupChatMySubmittedReports from "./GroupChatMySubmittedReports";
import GroupChatProviderVerificationPanel, { canManageGroupChatProviderVerification } from "./GroupChatProviderVerificationPanel";
import GroupChatWorkspace from "./GroupChatWorkspace";
import EnterpriseGroupAuditTrailScreen from "./EnterpriseGroupAuditTrailScreen";
import EnterpriseGroupOriginalMessageReviewScreen from "./EnterpriseGroupOriginalMessageReviewScreen";
import type { GroupChatNavigationState } from "./enterprise-messaging-navigation";
import { GroupAvatarDisplay } from "./GroupChatAvatar";
import { useGroupChatNotificationSync } from "./GroupChatNotificationSync";
const notoSansFontUrl = new URL("../../../../node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2", import.meta.url).toString();
const notoSansDevanagariFontUrl = new URL("../../../../node_modules/@fontsource/noto-sans/files/noto-sans-devanagari-400-normal.woff2", import.meta.url).toString();
import { createGroupChatDataRequest, downloadGroupChatDataRequest, listGroupChatContextOptions, listGroupChatGroups, listMyGroupChatConsents, listMyGroupChatDataRequests, retryGroupChatDataRequest } from "./group-chat/group-chat.service";
import { generateGroupChatDataExportPdf, parseGroupChatDataExport } from "./group-chat-data-export";
import { canDownloadGroupChatDataRequest, canRetryGroupChatDataRequest, canSubmitGroupChatDataRequest, getGroupChatConsentRecordKey, getGroupChatConsentStatusLabel, getGroupChatDataRequestExpiry, getGroupChatDataRequestStatusLabel, getGroupChatEmergencyNoticeDisplay, getGroupChatPersonalPreferenceIndicators, hasPendingGroupChatDataRequests, mergeGroupChatDataRequestsForDisplay, normalizeGroupChatConsentNotice, orderGroupChatSummariesByPersonalPin, GROUP_CHAT_CONSENT_NOTICE_COPY } from "./group-chat-models";
import { canReuseGroupChatListPlaceholder, getGroupChatListContextLabel, groupChatContextOptionsQueryKey, groupChatGroupListQueryKey, resolveGroupChatListEmptyState, scheduleGroupChatSearch } from "./group-chat-list-search";
import { canCreateEventGroup, getGroupChatContextOptionLabel, getGroupChatMembershipStatusLabel } from "./group-chat-models";
import type { GroupChatConsentRecord, GroupChatContextOptionsResponse, GroupChatContextType, GroupChatDataRequest, GroupChatListResponse, GroupChatMyReportStatus, GroupChatSummary } from "./group-chat/group-chat.types";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import { getGroupDataRequestSelectPresentation } from "./group-chat-data-request-selector";
import { cleanupGroupChatDataRequestNoteTextarea, formatGroupChatDataRequestNoteCounter, GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH } from "./group-chat-models";

type PreviewState = "home" | "create" | "create-choice" | "training-create" | "event-create";
type GroupMode = "groups" | "invitations" | "verification" | "submitted-reports";
type Query<T> = UseQueryResult<T, Error>;
const PAGE_SIZE = 10;

function ConversationIcon() {
  return <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f6ee] text-[#1f6a58] motion-safe:animate-pulse"><svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v5a3.5 3.5 0 0 1-3.5 3.5H11l-4.5 4v-4.6A3.5 3.5 0 0 1 5 11.5v-5Z" /><path d="M9 8.75h6M9 11.75h3" /></svg></span>;
}

function EmptyGroupSelection() {
  return <div className="flex h-full min-h-[18rem] flex-col items-center justify-center rounded-2xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] p-6 text-center"><ConversationIcon /><h2 className="mt-4 text-base font-bold text-[#16332b]">Select a group to get started</h2><p className="mt-1 max-w-sm text-sm text-[#52736a]">Choose a group from the list to view its details and conversations.</p></div>;
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return <div className="flex items-center justify-between text-xs text-[#52736a]"><span>Page {page} of {totalPages}</span><span className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-40">Next</button></span></div>;
}

function PersonalPreferenceIndicators({ indicators }: { indicators: readonly ("muted" | "pinned")[] }) {
  if (indicators.length === 0) return null;
  return <span className="flex shrink-0 items-center gap-1" aria-label="Personal group preferences">
    {indicators.includes("pinned") ? <span role="img" aria-label="Pinned by you" title="Pinned by you" className="text-[#52736a]"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 17 5 5" /><path d="M9 3h6l1 5 3 3-5 1-2 7-2-7-5-1 3-3 1-5Z" /></svg></span> : null}
    {indicators.includes("muted") ? <span role="img" aria-label="Muted by you" title="Muted by you" className="text-[#52736a]"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /><path d="m4 4 16 16" /></svg></span> : null}
  </span>;
}

function GroupListItem({ group, selected, onSelect }: { group: GroupChatSummary; selected: boolean; onSelect: () => void }) {
  const indicators = getGroupChatPersonalPreferenceIndicators(group);
  const contextLabel = getGroupChatListContextLabel(group);
  const membershipLabel = getGroupChatMembershipStatusLabel(group);
  const statusLabel = membershipLabel ?? (group.status || "Active");
  const baseClass = "flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2";
  return <button type="button" aria-pressed={selected} onClick={onSelect} className={`${baseClass} ${selected ? "bg-[#e8f6ee]" : "hover:bg-[#f4faf7]"}`}>
    <GroupAvatarDisplay name={group.name} url={group.avatar_url} size="small" />
    <span className="min-w-0 flex-1">
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-bold text-[#16332b]">{group.name}</span>
        <span className="flex shrink-0 items-center gap-1">
          <PersonalPreferenceIndicators indicators={indicators} />
          {group.unread_count > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1f6a58] px-1.5 text-[10px] font-bold text-white">{group.unread_count}</span> : null}
        </span>
      </span>
      <span className="mt-0.5 block truncate text-xs text-[#52736a]">{group.last_message_preview || group.last_message || group.description || "No messages yet"}</span>
      <span className="mt-1 block text-[11px] text-[#7f9d94]">{contextLabel} <span aria-hidden="true">&middot;</span> {group.member_count ?? <>&mdash;</>} members <span aria-hidden="true">&middot;</span> {statusLabel}</span>
    </span>
  </button>;
}

function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#7a271a]" role="alert"><p>{message}</p><button type="button" onClick={onRetry} className="mt-2 font-semibold underline">Try again</button></div>;
}

function ConsentNotice({ notice }: { notice: Record<string, unknown> }) {
  const normalized = normalizeGroupChatConsentNotice(notice);
  const emergencyDisplay = getGroupChatEmergencyNoticeDisplay(normalized);
  const hasKnownFields = Boolean(normalized.name || normalized.kind || normalized.purpose || normalized.invited_at || normalized.description || normalized.member_count !== null || normalized.provider_names.length || normalized.invited_by_name || normalized.visibility_notice || normalized.what_members_can_see || emergencyDisplay.text || emergencyDisplay.number || normalized.requires_guardian_consent !== null);
  if (!hasKnownFields) return <p className="mt-3 text-xs text-[#52736a]">No display-safe notice fields are available.</p>;
  return <div className="mt-3 rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-3"><h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#52736a]">Consent notice snapshot</h4><dl className="mt-3 grid gap-3 text-xs text-[#16332b] sm:grid-cols-2">
    {normalized.name ? <div><dt className="font-semibold text-[#52736a]">Name</dt><dd>{normalized.name}</dd></div> : null}
    {normalized.kind ? <div><dt className="font-semibold text-[#52736a]">Type</dt><dd>{normalized.kind}</dd></div> : null}
    {normalized.purpose ? <div className="sm:col-span-2"><dt className="font-semibold text-[#52736a]">Purpose</dt><dd>{normalized.purpose}</dd></div> : null}
    {normalized.invited_at ? <div><dt className="font-semibold text-[#52736a]">Invited</dt><dd>{formatGroupChatManagementTimestamp(normalized.invited_at)}</dd></div> : null}
    {normalized.description ? <div className="sm:col-span-2"><dt className="font-semibold text-[#52736a]">Description</dt><dd>{normalized.description}</dd></div> : null}
    {normalized.member_count !== null ? <div><dt className="font-semibold text-[#52736a]">Members at consent</dt><dd>{normalized.member_count}</dd></div> : null}
    {normalized.provider_names.length > 0 ? <div><dt className="font-semibold text-[#52736a]">Providers</dt><dd>{normalized.provider_names.join(", ")}</dd></div> : null}
    {normalized.invited_by_name ? <div><dt className="font-semibold text-[#52736a]">Invited by</dt><dd>{normalized.invited_by_name}</dd></div> : null}
    {normalized.visibility_notice ? <div className="space-y-1 sm:col-span-2"><dt className="font-semibold text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.visibility.label}</dt><dd className="break-words">{normalized.visibility_notice}</dd><dd className="break-words text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.visibility.description}</dd></div> : null}
    {normalized.what_members_can_see ? <div className="space-y-1 sm:col-span-2"><dt className="font-semibold text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.whatMembersCanSee.label}</dt><dd className="whitespace-pre-wrap break-words">{normalized.what_members_can_see}</dd><dd className="break-words text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.whatMembersCanSee.description}</dd></div> : null}
    {emergencyDisplay.text || emergencyDisplay.number ? <div className="space-y-1 sm:col-span-2"><dt className="font-semibold text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.emergency.label}</dt><dd className="whitespace-pre-wrap break-words">{emergencyDisplay.text ? <span>{emergencyDisplay.text}</span> : null}{emergencyDisplay.text && emergencyDisplay.number ? <span> </span> : null}{emergencyDisplay.number ? <span>{emergencyDisplay.number}</span> : null}</dd><dd className="break-words text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.emergency.description}</dd></div> : null}
    {normalized.requires_guardian_consent !== null ? <div className="space-y-1"><dt className="font-semibold text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.guardian.label}</dt><dd>{normalized.requires_guardian_consent ? "Required" : "Not required"}</dd><dd className="break-words text-[#52736a]">{GROUP_CHAT_CONSENT_NOTICE_COPY.guardian.description}</dd></div> : null}
  </dl></div>;
}

function ConsentRecord({ record }: { record: GroupChatConsentRecord }) {
  const withdrawn = Boolean(record.withdrawn_at);
  const statusLabel = getGroupChatConsentStatusLabel(record);
  return <article className="rounded-xl border border-[#e1ebe6] bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-bold text-[#16332b]">{record.group_name || "Group name unavailable"}</h3><p className="mt-1 text-xs text-[#52736a]">Granted {formatGroupChatManagementTimestamp(record.granted_at)}</p>{withdrawn ? <p className="mt-1 text-xs text-[#7a271a]">Withdrawn {formatGroupChatManagementTimestamp(record.withdrawn_at)}</p> : null}</div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${withdrawn ? "bg-[#fff3d6] text-[#8b5e00]" : "bg-[#e8f6ee] text-[#1f6a58]"}`}>{statusLabel}</span></div>{record.is_minor === true ? <p className="mt-3 text-xs text-[#52736a]">Minor consent</p> : null}{record.guardian_name || record.guardian_relationship ? <dl className="mt-3 grid gap-2 text-xs text-[#52736a] sm:grid-cols-2">{record.guardian_name ? <div><dt className="font-semibold">Guardian name</dt><dd>{record.guardian_name}</dd></div> : null}{record.guardian_relationship ? <div><dt className="font-semibold">Guardian relationship</dt><dd>{record.guardian_relationship}</dd></div> : null}</dl> : null}<ConsentNotice notice={record.notice} /></article>;
}

function MyGroupConsents({ userScope, onBack }: { userScope: string; onBack: () => void }) {
  const query = useQuery({ queryKey: ["group-chat", "consents", userScope], queryFn: ({ signal }) => listMyGroupChatConsents(signal), enabled: Boolean(userScope), retry: false, staleTime: 15000 });
  if (query.isPending) return <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]" aria-live="polite">Loading consent records...</p>;
  if (query.isError) return <Retry message={query.error.message} onRetry={() => void query.refetch()} />;
  const records = query.data?.items ?? [];
  return <div className="space-y-4"><div><button type="button" onClick={onBack} className="text-sm font-semibold text-[#1f6a58] hover:underline">← Back to groups</button><p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Messages / Groups</p><h1 className="mt-1 text-2xl font-bold text-[#06201c]">My Group Consents</h1><p className="mt-1 text-sm text-[#52736a]">Review your personal Group Chat consent history.</p></div>{records.length === 0 ? <p className="rounded-xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] p-6 text-sm text-[#52736a]">No Group Chat consent records are available.</p> : <div className="space-y-3">{records.map((record, index) => <ConsentRecord key={getGroupChatConsentRecordKey(record, index)} record={record} />)}</div>}</div>;
}

function DataRequestRecord({ request, onDownload, onDownloadPdf, onRetry, downloadPending, pdfPending, retryPending }: { request: GroupChatDataRequest; onDownload: () => void; onDownloadPdf: () => void; onRetry: () => void; downloadPending: boolean; pdfPending: boolean; retryPending: boolean }) {
  const expiry = getGroupChatDataRequestExpiry(request);
  const downloadable = canDownloadGroupChatDataRequest(request);
  const expired = request.status === "completed" && Boolean(expiry) && !downloadable;
  return <article className="rounded-xl border border-[#e1ebe6] bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-bold text-[#16332b]">{request.request_type}</h3><p className="mt-1 text-xs text-[#52736a]">Created {formatGroupChatManagementTimestamp(request.created_at)}</p>{request.completed_at ? <p className="mt-1 text-xs text-[#52736a]">Completed {formatGroupChatManagementTimestamp(request.completed_at)}</p> : null}{expiry ? <p className="mt-1 text-xs text-[#52736a]">{expired ? "Expired" : "Expires"} {formatGroupChatManagementTimestamp(expiry)}</p> : null}</div><span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-semibold text-[#1f6a58]">{getGroupChatDataRequestStatusLabel(request.status)}</span></div>{request.note ? <p className="mt-3 whitespace-pre-wrap text-sm text-[#16332b]">{request.note}</p> : null}{request.error_code ? <p className="mt-3 text-sm text-[#7a271a]">Export failed ({request.error_code}).</p> : null}<div className="mt-3 flex flex-wrap items-center gap-2">{downloadable ? <><button type="button" onClick={onDownload} disabled={downloadPending} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" aria-label={`Download ${request.request_type} export`}>{downloadPending ? "Preparing download..." : "Download JSON"}</button><button type="button" onClick={onDownloadPdf} disabled={pdfPending} className="rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50" aria-label={`Download ${request.request_type} as PDF`}>{pdfPending ? "Preparing PDF..." : "Download PDF"}</button></> : null}{expired ? <span className="text-xs text-[#7f5b00]">This export is no longer available. Request a new export.</span> : null}{canRetryGroupChatDataRequest(request, retryPending) ? <button type="button" onClick={onRetry} disabled={retryPending} className="rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50">{retryPending ? "Retrying..." : "Retry export"}</button> : null}</div></article>;
}

function MyGroupDataRequests({ userScope, groups, groupsLoading, groupsError, onBack }: { userScope: string; groups: GroupChatSummary[]; groupsLoading: boolean; groupsError: boolean; onBack: () => void }) {
  const queryClient = useQueryClient();
  const [conversationId, setConversationId] = useState("");
  const [note, setNote] = useState("");
  const [createdRequestState, setCreatedRequest] = useState<GroupChatDataRequest | null>(null);
  const [downloadPendingId, setDownloadPendingId] = useState<string | null>(null);
  const [pdfPendingId, setPdfPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  useEffect(() => {
    const selector = Array.from(document.querySelectorAll<HTMLSelectElement>("select")).find((candidate) => candidate.options[0]?.textContent === "All Groups" && candidate.options.length === groups.length + 1);
    if (!selector) return;
    const presentation = getGroupDataRequestSelectPresentation(selector.options.length);
    selector.size = presentation.size;
    selector.style.height = presentation.scrollable ? "min(30rem, calc(100dvh - 1rem))" : "";
    selector.style.maxHeight = presentation.scrollable ? "calc(100dvh - 1rem)" : "";
    selector.style.overflowY = presentation.scrollable ? "auto" : "";
    return () => {
      selector.size = 0;
      selector.style.height = "";
      selector.style.maxHeight = "";
      selector.style.overflowY = "";
    };
  }, [groups.length]);
  useEffect(() => {
    const textarea = document.querySelector<HTMLTextAreaElement>("textarea");
    if (!textarea) return;
    const counterId = "group-chat-data-request-note-count";
    const counter = document.createElement("span");
    counter.id = counterId;
    counter.className = "mt-1 block text-xs font-normal text-[#7f9d94]";
    counter.setAttribute("aria-live", "polite");
    textarea.maxLength = GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH;
    textarea.setAttribute("aria-describedby", counterId);
    textarea.insertAdjacentElement("afterend", counter);
    const updateCounter = () => { counter.textContent = formatGroupChatDataRequestNoteCounter(textarea.value); };
    textarea.addEventListener("input", updateCounter);
    updateCounter();
    return () => {
      textarea.removeEventListener("input", updateCounter);
      cleanupGroupChatDataRequestNoteTextarea(textarea);
      counter.remove();
    };
  }, [note]);
  const query = useQuery({ queryKey: ["group-chat", "data-requests", userScope], queryFn: ({ signal }) => listMyGroupChatDataRequests(signal), enabled: Boolean(userScope), retry: false, staleTime: 15000, refetchInterval: (currentQuery) => hasPendingGroupChatDataRequests(currentQuery.state.data ?? []) ? 30000 : false, refetchIntervalInBackground: false });
  const createMutation = useMutation({
    mutationFn: () => createGroupChatDataRequest({ conversation_id: conversationId || null, note: note.trim() || null }),
    retry: false,
    onSuccess: async (request) => {
      setCreatedRequest(request);
      setNote("");
      await queryClient.invalidateQueries({ queryKey: ["group-chat", "data-requests", userScope] });
    },
  });
  const retryMutation = useMutation({
    mutationFn: (requestId: string) => retryGroupChatDataRequest(requestId),
    retry: false,
    onSuccess: async (request) => {
      setCreatedRequest(request);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["group-chat", "data-requests", userScope] });
    },
    onError: (error: Error) => setActionError(error.message),
  });
  const handleDownload = async (request: GroupChatDataRequest) => {
    if (downloadPendingId || !canDownloadGroupChatDataRequest(request)) return;
    setDownloadPendingId(request.id);
    setActionError(null);
    try {
      const result = await downloadGroupChatDataRequest(request.id);
      const objectUrl = URL.createObjectURL(result.blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = result.fileName;
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : "Unable to download the data export.");
    } finally {
      setDownloadPendingId(null);
    }
  };
  const handleDownloadPdf = async (request: GroupChatDataRequest) => {
    if (pdfPendingId || !canDownloadGroupChatDataRequest(request)) return;
    setPdfPendingId(request.id);
    setActionError(null);
    try {
      const result = await downloadGroupChatDataRequest(request.id);
      const parsed = parseGroupChatDataExport(JSON.parse(await result.blob.text()) as unknown);
      if (!parsed) throw new Error("The downloaded data export has an invalid format or version.");
      const pdfBlob = await generateGroupChatDataExportPdf(parsed, { fontUrl: notoSansFontUrl, fallbackFontUrl: notoSansDevanagariFontUrl });
      const objectUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `group-data-${request.id}.pdf`;
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : "Unable to generate the data export PDF.");
    } finally {
      setPdfPendingId(null);
    }
  };
  if (query.isPending) return <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]" aria-live="polite">Loading data requests...</p>;
  if (query.isError) return <Retry message={query.error.message} onRetry={() => void query.refetch()} />;
  const requests = mergeGroupChatDataRequestsForDisplay(query.data ?? [], createdRequestState);
  return <div className="space-y-4"><div><button type="button" onClick={onBack} className="text-sm font-semibold text-[#1f6a58] hover:underline">← Back to groups</button><p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Messages / Groups</p><h1 className="mt-1 text-2xl font-bold text-[#06201c]">My Data Requests</h1><p className="mt-1 text-sm text-[#52736a]">Review data requests associated with your Group Chats.</p></div><form onSubmit={(event) => { event.preventDefault(); if (canSubmitGroupChatDataRequest(createMutation.isPending)) createMutation.mutate(); }} className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4"><h2 className="text-base font-bold text-[#16332b]">Request a Copy of My Data</h2><p className="mt-1 text-sm text-[#52736a]">This submits a request to the backend; it does not immediately produce a downloadable file.</p><p className="mt-1 text-sm text-[#52736a]">You may optionally narrow the request to one of your authorized Groups.</p><label className="mt-3 block text-sm font-semibold text-[#16332b]">Group<select value={conversationId} onChange={(event) => setConversationId(event.target.value)} disabled={createMutation.isPending || groupsLoading} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal"><option value="">All Groups</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>{groupsError ? <p className="mt-2 text-xs text-[#8b5e00]">Your authorized Group list is unavailable; you can still request data for all Groups.</p> : null}<label className="mt-3 block text-sm font-semibold text-[#16332b]">Note<span className="font-normal text-[#52736a]"> (optional)</span><textarea value={note} onChange={(event) => setNote(event.target.value)} disabled={createMutation.isPending} rows={3} className="mt-1 w-full rounded-xl border border-[#d7e5df] bg-white px-3 py-2 font-normal" /></label>{createMutation.error ? <p className="mt-3 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#7a271a]" role="alert">{createMutation.error.message}</p> : null}{actionError ? <p className="mt-3 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#7a271a]" role="alert">{actionError}</p> : null}{createMutation.isSuccess ? <p className="mt-3 rounded-lg border border-[#c7e8d4] bg-[#e8f6ee] p-3 text-sm text-[#1f6a58]" role="status">Data request submitted successfully.</p> : null}<button type="submit" disabled={createMutation.isPending} className="mt-3 rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{createMutation.isPending ? "Submitting..." : "Request a Copy of My Data"}</button></form>{requests.length === 0 ? <p className="rounded-xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] p-6 text-sm text-[#52736a]">No Group Chat data requests are available.</p> : <div className="space-y-3">{requests.map((request) => <DataRequestRecord key={request.id} request={request} onDownload={() => void handleDownload(request)} onDownloadPdf={() => void handleDownloadPdf(request)} onRetry={() => retryMutation.mutate(request.id)} downloadPending={downloadPendingId === request.id} pdfPending={pdfPendingId === request.id} retryPending={retryMutation.isPending && retryMutation.variables === request.id} />)}</div>}</div>;
}

const CONSENTS_SELECTION = "__group-chat-consents__";
const DATA_REQUESTS_SELECTION = "__group-chat-data-requests__";
const SUBMITTED_REPORTS_SELECTION = "__group-chat-submitted-reports__";

export function GroupChatContextFilters({ contextOptionsQuery, contextType, contextId, hasActiveFilters, onContextType, onContextId, onClearFilters }: { contextOptionsQuery: Query<GroupChatContextOptionsResponse>; contextType: GroupContextFilter; contextId: string; hasActiveFilters: boolean; onContextType: (value: GroupContextFilter) => void; onContextId: (value: string) => void; onClearFilters: () => void }) {
  const { t } = useTranslation("groupChatSpeech");
  const [expanded, setExpanded] = useState(false);
  const contextOptions = contextOptionsQuery.data?.items.filter((option) => option.context_type === contextType) ?? [];
  const selectedOption = contextOptions.find((option) => option.context_id === contextId);
  const contextLabel = contextType === "training" ? t("contextFilters.training") : contextType === "event" ? t("contextFilters.event") : "";
  const activeSummary = contextType ? contextId ? t("contextFilters.summarySpecific", { contextType: contextLabel, contextName: selectedOption ? getGroupChatContextOptionLabel(selectedOption) : contextId }) : contextLabel : "";
  return <div className="mt-3 overflow-hidden rounded-xl border border-[#d7e5df] bg-[#f9fcfa]"><button type="button" aria-expanded={expanded} aria-controls="group-chat-context-filters-panel" onClick={() => setExpanded((current) => !current)} className="flex min-h-10 w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-bold text-[#16332b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1f6a58]"><span className="min-w-0">{t("contextFilters.label")}</span>{activeSummary ? <span className="min-w-0 flex-1 truncate text-right text-[11px] font-semibold text-[#52736a]" title={activeSummary} aria-label={activeSummary}>{activeSummary}</span> : null}<svg aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg></button>{expanded ? <div id="group-chat-context-filters-panel" className="border-t border-[#d7e5df] px-2.5 pb-2.5 pt-2"><div className="grid gap-2"><label className="text-xs font-semibold text-[#16332b]">{t("contextFilters.contextType")}<select value={contextType} onChange={(event) => onContextType(event.target.value as GroupContextFilter)} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-xs font-normal focus:border-[#1f6a58]"><option value="">{t("contextFilters.allContexts")}</option><option value="training">{t("contextFilters.training")}</option><option value="event">{t("contextFilters.event")}</option></select></label><label className="text-xs font-semibold text-[#16332b]">{t("contextFilters.contextItem")}<select value={contextId} onChange={(event) => onContextId(event.target.value)} disabled={!contextType || contextOptionsQuery.isPending || contextOptionsQuery.isError} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-xs font-normal disabled:cursor-not-allowed disabled:bg-[#f4faf7]"><option value="">{contextType === "training" ? t("contextFilters.allTrainings") : contextType === "event" ? t("contextFilters.allEvents") : t("contextFilters.selectTypeFirst")}</option>{contextOptions.map((option) => <option key={`${option.context_type}:${option.context_id}`} value={option.context_id}>{getGroupChatContextOptionLabel(option)} ({option.group_count})</option>)}</select></label></div>{contextOptionsQuery.isPending ? <p className="mt-2 text-xs text-[#7f9d94]" role="status" aria-live="polite">{t("contextFilters.loading")}</p> : null}{contextOptionsQuery.isError ? <div className="mt-2 text-xs text-[#7a271a]" role="alert"><span>{t("contextFilters.error")}</span><button type="button" onClick={() => void contextOptionsQuery.refetch()} className="ml-2 font-semibold underline">{t("contextFilters.retry")}</button></div> : null}{contextOptionsQuery.isSuccess && contextType && contextOptions.length === 0 ? <p className="mt-2 text-xs text-[#52736a]">{contextType === "training" ? t("contextFilters.emptyTraining") : t("contextFilters.emptyEvent")}</p> : null}<button type="button" onClick={onClearFilters} disabled={!hasActiveFilters} className="mt-2 rounded-lg border border-[#d7e5df] px-2.5 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-40">{t("contextFilters.clear")}</button></div> : null}</div>;
}

type GroupContextFilter = GroupChatContextType | "";
type GroupListProps = {
  query: Query<GroupChatListResponse>;
  contextOptionsQuery: Query<GroupChatContextOptionsResponse>;
  search: string;
  appliedSearch: string;
  page: number;
  selectedGroupId: string;
  contextType: GroupContextFilter;
  contextId: string;
  onSearch: (value: string) => void;
  onPage: (page: number) => void;
  onSelect: (id: string) => void;
  onContextType: (value: GroupContextFilter) => void;
  onContextId: (value: string) => void;
  onClearFilters: () => void;
};

function GroupList({ query, contextOptionsQuery, search, appliedSearch, page, selectedGroupId, contextType, contextId, onSearch, onPage, onSelect, onContextType, onContextId, onClearFilters }: GroupListProps) {
  const { t } = useTranslation("groupChatSpeech");
  const groups = orderGroupChatSummariesByPersonalPin(query.data?.items ?? []);
  const waitingForSearch = search.trim() !== appliedSearch;
  const hasActiveFilters = Boolean(search.trim() || contextType || contextId || page > 1);
  const emptyState = waitingForSearch ? "none" : resolveGroupChatListEmptyState({ search: appliedSearch, isPending: query.isPending, isFetching: query.isFetching, isPlaceholderData: query.isPlaceholderData, hasError: query.isError, hasItems: groups.length > 0 });
  return <><GroupChatContextFilters contextOptionsQuery={contextOptionsQuery} contextType={contextType} contextId={contextId} hasActiveFilters={hasActiveFilters} onContextType={onContextType} onContextId={onContextId} onClearFilters={onClearFilters} /><label className="sr-only" htmlFor="group-search">{t("groupSearch.label")}</label><input id="group-search" value={search} onChange={(event) => { onSearch(event.target.value); if (selectedGroupId) onSelect(""); }} placeholder={t("groupSearch.label")} className="mt-2 h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm outline-none focus:border-[#1f6a58]" /><div className="mt-2 grid gap-2"><button type="button" onClick={() => onSelect(CONSENTS_SELECTION)} className="w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-left text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">My Group Consents</button><button type="button" onClick={() => onSelect(DATA_REQUESTS_SELECTION)} className="w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-left text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">My Data Requests</button><button type="button" onClick={() => onSelect(SUBMITTED_REPORTS_SELECTION)} className="w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-left text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">My Submitted Reports</button></div>
    {waitingForSearch ? <p className="mt-2 text-xs text-[#7f9d94]" role="status" aria-live="polite">{t("groupSearch.searching")}</p> : query.isFetching && query.isPlaceholderData ? <p className="mt-2 text-xs text-[#7f9d94]" role="status" aria-live="polite">{query.data?.pagination.page === page ? t("groupSearch.searching") : t("groupSearch.loading")}</p> : null}
    {query.isError ? <div className="mt-3"><Retry message={query.error.message} onRetry={() => void query.refetch()} />{query.data ? <p className="mt-2 text-xs text-[#7f9d94]">{t("groupSearch.previousResults")}</p> : null}</div> : null}
    {emptyState === "loading" ? <p className="mt-3 text-sm text-[#52736a]" aria-live="polite">{t("groupSearch.loading")}</p> : null}
    {!query.isPending && query.data ? <div className="mt-3 space-y-1">{emptyState === "no-matches" || emptyState === "no-groups" ? <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">{emptyState === "no-matches" ? t("groupSearch.noMatches") : contextType || contextId ? t("contextFilters.noGroups") : t("groupSearch.noGroups")}</p> : groups.map((group) => <GroupListItem key={group.id} group={group} selected={group.id === selectedGroupId} onSelect={() => onSelect(group.id)} />)}</div> : null}
    {query.data ? <div className="mt-4"><Pagination page={query.data.pagination.page ?? page} totalPages={query.data.pagination.total_pages ?? 1} onChange={onPage} /></div> : null}
  </>;
}

export type EnterpriseGroupChatMode = GroupMode;
type EnterpriseGroupChatScreenProps = { initialGroupId?: string; initialMode?: EnterpriseGroupChatMode; initialInvitationId?: string; initialInvitationTab?: "received" | "sent"; initialSentStatus?: string; initialSentGroupId?: string; initialSentRecipientId?: string; initialSubmittedReportStatus?: GroupChatMyReportStatus | ""; initialSubmittedReportPage?: number; initialSubmittedReportId?: string; initialSearch?: string; initialPage?: number; initialContextType?: GroupContextFilter; initialContextId?: string; onNavigate?: (state: GroupChatNavigationState) => void };

/** Renders the authenticated Group Chat list, invitations, and admin registry controls. */
export default function EnterpriseGroupChatScreen({ initialGroupId = "", initialMode = "groups", initialInvitationId, initialInvitationTab = "received", initialSentStatus = "", initialSentGroupId = "", initialSentRecipientId = "", initialSubmittedReportStatus = "", initialSubmittedReportPage = 1, initialSubmittedReportId = "", initialSearch = "", initialPage = 1, initialContextType = "", initialContextId = "", onNavigate }: EnterpriseGroupChatScreenProps) {
  const { roles, user } = useAuth();
  const userScope = user?.userId ?? user?.id ?? "";
  const tenantScope = user?.membership?.tenantSlug ?? user?.membership?.tenantName ?? "";
  const canManageVerification = canManageGroupChatProviderVerification(roles);
  const canCreateEventGroupForRole = canCreateEventGroup(roles);
  const [view, setView] = useState<PreviewState>("home");
  const [mode, setMode] = useState<GroupMode>(initialMode);
  const [selectedGroupId, setSelectedGroupId] = useState(initialMode === "groups" ? initialGroupId : "");
  const [groupLayoutMode, setGroupLayoutMode] = useState<"conversation" | "management">("conversation");
  const [groupRemovalNotice, setGroupRemovalNotice] = useState<string | null>(null);
  const [auditGroupId, setAuditGroupId] = useState<string | null>(null);
  const [auditAction, setAuditAction] = useState("");
  const [secureReview, setSecureReview] = useState<{ groupId: string; messageId?: string } | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [contextType, setContextType] = useState<GroupContextFilter>(initialContextType);
  const [contextId, setContextId] = useState(initialContextType ? initialContextId : "");
  const [submittedReportStatus, setSubmittedReportStatus] = useState<GroupChatMyReportStatus | "">(initialSubmittedReportStatus);
  const [submittedReportPage, setSubmittedReportPage] = useState(Math.max(1, initialSubmittedReportPage));
  const [selectedSubmittedReportId, setSelectedSubmittedReportId] = useState(initialSubmittedReportId);
  const previousNavigationState = useRef({ mode, selectedGroupId, appliedSearch: initialSearch, page: Math.max(1, initialPage), contextType: initialContextType, contextId: initialContextType ? initialContextId : "", submittedReportStatus: initialSubmittedReportStatus, submittedReportPage: Math.max(1, initialSubmittedReportPage), selectedSubmittedReportId: initialSubmittedReportId });
  useEffect(() => {
    return scheduleGroupChatSearch(search, setAppliedSearch);
  }, [search]);
  useEffect(() => {
    setGroupLayoutMode("conversation");
  }, [selectedGroupId]);
  useEffect(() => {
    if (mode === "groups") return;
    setSearch("");
    setAppliedSearch("");
    setPage(1);
    setContextType("");
    setContextId("");
  }, [mode]);
  useGroupChatNotificationSync({ userScope, tenantScope, selectedGroupId });
  const contextOptionsQuery = useQuery({ queryKey: groupChatContextOptionsQueryKey(userScope, tenantScope, "all", false), queryFn: ({ signal }) => listGroupChatContextOptions({ membership: "all", archived: false, signal }), enabled: Boolean(userScope) && mode === "groups", staleTime: 30000, retry: false });
  const groupsQuery = useQuery({ queryKey: groupChatGroupListQueryKey(userScope, tenantScope, appliedSearch, page, "all", contextType, contextId), queryFn: ({ signal }) => listGroupChatGroups({ q: appliedSearch, membership: "all", contextType: contextType || undefined, contextId: contextId || undefined, page, pageSize: PAGE_SIZE, signal }), enabled: Boolean(userScope), staleTime: 15000, retry: false, placeholderData: (previousData, previousQuery) => canReuseGroupChatListPlaceholder(previousQuery?.queryKey, userScope, tenantScope, contextType, contextId) ? previousData : undefined });
  useEffect(() => {
    if (!contextType || !contextOptionsQuery.isSuccess || !contextId) return;
    const isKnownContext = contextOptionsQuery.data.items.some((option) => option.context_type === contextType && option.context_id === contextId);
    if (!isKnownContext) {
      setContextId("");
      setPage(1);
      setSelectedGroupId("");
    }
  }, [contextId, contextOptionsQuery.data, contextOptionsQuery.isSuccess, contextType]);
  const handleGroupRemoved = useCallback((notice: string) => setGroupRemovalNotice((current) => current === notice ? current : notice), []);
  const navigateGroupChat = useCallback((state: GroupChatNavigationState) => onNavigate?.(state), [onNavigate]);
  const selectGroupChatMode = useCallback((nextMode: GroupMode) => {
    const nextGroupId = nextMode === "groups" && selectedGroupId !== CONSENTS_SELECTION && selectedGroupId !== DATA_REQUESTS_SELECTION && selectedGroupId !== SUBMITTED_REPORTS_SELECTION ? selectedGroupId : "";
    setMode(nextMode);
    setGroupLayoutMode("conversation");
    setSelectedGroupId(nextGroupId);
    if (nextMode !== "submitted-reports") setSelectedSubmittedReportId("");
    if (nextMode !== "groups") {
      setSearch("");
      setAppliedSearch("");
      setPage(1);
      setContextType("");
      setContextId("");
    }
  }, [selectedGroupId]);
  const openSubmittedReports = useCallback((reportId?: string) => {
    setMode("submitted-reports");
    setGroupLayoutMode("conversation");
    setSelectedGroupId("");
    setSubmittedReportStatus("");
    setSubmittedReportPage(1);
    setSelectedSubmittedReportId(reportId?.trim() ?? "");
  }, []);
  useEffect(() => {
    if (selectedGroupId === SUBMITTED_REPORTS_SELECTION) openSubmittedReports();
  }, [openSubmittedReports, selectedGroupId]);
  const changeContextType = useCallback((nextContextType: GroupContextFilter) => {
    setContextType(nextContextType);
    setContextId("");
    setPage(1);
    setSelectedGroupId("");
  }, []);
  const changeContextId = useCallback((nextContextId: string) => {
    setContextId(nextContextId);
    setPage(1);
    setSelectedGroupId("");
  }, []);
  const clearGroupFilters = useCallback(() => {
    setSearch("");
    setAppliedSearch("");
    setPage(1);
    setContextType("");
    setContextId("");
    setSelectedGroupId("");
  }, []);
  const selectGroup = useCallback((id: string) => {
    if (id === SUBMITTED_REPORTS_SELECTION) {
      openSubmittedReports();
      return;
    }
    setGroupRemovalNotice(null);
    setGroupLayoutMode("conversation");
    setSelectedGroupId(id);
  }, [openSubmittedReports]);
  const clearSelectedGroup = useCallback(() => {
    setGroupLayoutMode("conversation");
    setSelectedGroupId("");
  }, []);
  useEffect(() => {
    const previous = previousNavigationState.current;
    if (previous.mode === mode && previous.selectedGroupId === selectedGroupId && previous.appliedSearch === appliedSearch && previous.page === page && previous.contextType === contextType && previous.contextId === contextId && previous.submittedReportStatus === submittedReportStatus && previous.submittedReportPage === submittedReportPage && previous.selectedSubmittedReportId === selectedSubmittedReportId) return;
    previousNavigationState.current = { mode, selectedGroupId, appliedSearch, page, contextType, contextId, submittedReportStatus, submittedReportPage, selectedSubmittedReportId };
    const nextGroupId = mode === "groups" && selectedGroupId !== CONSENTS_SELECTION && selectedGroupId !== DATA_REQUESTS_SELECTION && selectedGroupId !== SUBMITTED_REPORTS_SELECTION ? selectedGroupId : "";
    navigateGroupChat({ mode, ...(nextGroupId ? { groupId: nextGroupId } : {}), ...(mode === "groups" && appliedSearch.trim() ? { search: appliedSearch } : {}), ...(mode === "groups" && page > 1 ? { page } : {}), ...(mode === "groups" && contextType ? { contextType, ...(contextId ? { contextId } : {}) } : {}), ...(mode === "submitted-reports" ? { submittedReportStatus, ...(submittedReportPage > 1 ? { submittedReportPage } : {}), ...(selectedSubmittedReportId ? { submittedReportId: selectedSubmittedReportId } : {}) } : {}) });
  }, [appliedSearch, contextId, contextType, mode, navigateGroupChat, page, selectedGroupId, selectedSubmittedReportId, submittedReportPage, submittedReportStatus]);
  if (secureReview) return <EnterpriseGroupOriginalMessageReviewScreen initialGroupId={secureReview.groupId} initialMessageId={secureReview.messageId} onBack={() => setSecureReview(null)} onOpenAudit={(groupId, action) => { setSecureReview(null); setAuditGroupId(groupId ?? secureReview.groupId); setAuditAction(action ?? ""); }} />;
  if (auditGroupId) return <EnterpriseGroupAuditTrailScreen initialGroupId={auditGroupId} initialAction={auditAction} onBack={() => { setAuditGroupId(null); setAuditAction(""); }} onOpenSecureReview={(groupId, messageId) => setSecureReview({ groupId, messageId })} />;
  if (view === "create-choice") return <CreateGroupChoice canCreateEventGroup={canCreateEventGroupForRole} onClose={() => setView("home")} onSelectTraining={() => setView("training-create")} onSelectEvent={() => setView("event-create")} />;
  if (view === "create") return <CreateGroupChoice canCreateEventGroup={canCreateEventGroupForRole} onClose={() => setView("home")} onSelectTraining={() => setView("training-create")} onSelectEvent={() => setView("event-create")} />;
  if (view === "training-create") return <CreateTrainingGroupWizard onClose={() => setView("home")} onBackToGroupTypes={() => setView("create-choice")} onCreated={(groupId) => { selectGroup(groupId); setView("home"); }} />;
  if (view === "event-create") return canCreateEventGroupForRole ? <EventGroupWizard onClose={() => setView("home")} onBackToGroupTypes={() => setView("create-choice")} onCreated={(groupId) => { selectGroup(groupId); setView("home"); }} /> : <EventGroupCreationBlocked onClose={() => setView("create-choice")} />;
  if (selectedGroupId === CONSENTS_SELECTION) return <MyGroupConsents userScope={userScope} onBack={clearSelectedGroup} />;
  if (selectedGroupId === DATA_REQUESTS_SELECTION) return <MyGroupDataRequests key={userScope} userScope={userScope} groups={groupsQuery.data?.items ?? []} groupsLoading={groupsQuery.isPending} groupsError={groupsQuery.isError} onBack={clearSelectedGroup} />;
  if (selectedGroupId === SUBMITTED_REPORTS_SELECTION) return <GroupChatMySubmittedReports userScope={userScope} tenantScope={tenantScope} status={submittedReportStatus} page={submittedReportPage} selectedReportId="" onStatusChange={setSubmittedReportStatus} onPageChange={setSubmittedReportPage} onSelectReport={setSelectedSubmittedReportId} onBackToGroups={() => selectGroupChatMode("groups")} />;
  if (selectedGroupId) return <div className={groupLayoutMode === "management" ? "flex flex-col gap-3" : "flex min-h-0 flex-col gap-1 overflow-hidden"}>
    {groupRemovalNotice ? <div className="flex items-center justify-between gap-3 rounded-xl border border-[#b7dfc7] bg-[#e8f6ee] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]" role="status"><span>{groupRemovalNotice}</span><button type="button" onClick={() => setGroupRemovalNotice(null)} className="text-xs underline">Dismiss</button></div> : null}
    <div className="flex shrink-0 items-center justify-between gap-1">
      <h1 className="text-sm font-bold text-[#06201c]">Groups</h1>
      <button type="button" onClick={() => setView("create-choice")} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#195646]">+ Create group</button>
    </div>
    <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-[#e1ebe6] pb-1" role="tablist" aria-label="Group Chat views">
      <button type="button" role="tab" aria-selected={mode === "groups"} onClick={() => selectGroupChatMode("groups")} className={`rounded-full px-2 py-1 text-xs font-semibold ${mode === "groups" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>My Groups</button>
      <button type="button" role="tab" aria-selected={mode === "invitations"} onClick={() => selectGroupChatMode("invitations")} className={`rounded-full px-2 py-1 text-xs font-semibold ${mode === "invitations" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Invitations</button><button type="button" role="tab" aria-selected={mode === "submitted-reports"} onClick={() => selectGroupChatMode("submitted-reports")} className={`rounded-full px-2 py-1 text-xs font-semibold ${mode === "submitted-reports" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>My Submitted Reports</button>
      {canManageVerification ? <button type="button" role="tab" aria-selected={mode === "verification"} onClick={() => selectGroupChatMode("verification")} className={`rounded-full px-2 py-1 text-xs font-semibold ${mode === "verification" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Provider Verification</button> : null}
    </div>
    <div className={groupLayoutMode === "management" ? "grid items-start gap-3 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]" : "grid min-h-0 h-[calc(100dvh-15rem)] gap-3 overflow-hidden lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]"}>
      <aside className={groupLayoutMode === "management" ? "hidden rounded-2xl border border-[#e1ebe6] bg-white p-2.5 shadow-sm lg:block" : "hidden min-h-0 flex-col overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white p-2.5 shadow-sm lg:flex"} aria-label="Group conversations"><div className="flex shrink-0 items-center justify-between gap-2 px-1"><h2 className="text-base font-bold text-[#16332b]">Your groups</h2><span className="text-xs text-[#7f9d94]">{groupsQuery.data?.pagination.total ?? ""}</span></div><div className={groupLayoutMode === "management" ? "" : "min-h-0 flex-1 overflow-y-auto"}><GroupList query={groupsQuery} contextOptionsQuery={contextOptionsQuery} search={search} appliedSearch={appliedSearch} page={page} selectedGroupId={selectedGroupId} contextType={contextType} contextId={contextId} onSearch={(value) => { setSearch(value); setPage(1); }} onPage={setPage} onSelect={selectGroup} onContextType={changeContextType} onContextId={changeContextId} onClearFilters={clearGroupFilters} /></div></aside>
      <main className={groupLayoutMode === "management" ? "min-w-0" : "flex min-h-0 min-w-0 flex-col overflow-hidden"}><div className="mb-1 lg:hidden"><button type="button" onClick={clearSelectedGroup} className="text-sm font-semibold text-[#1f6a58] hover:underline">← Back to groups</button></div><div className={groupLayoutMode === "management" ? "group-chat-workspace-host" : "group-chat-workspace-host h-full min-h-0 flex-1"}><GroupChatWorkspace groupId={selectedGroupId} enterpriseAdminAuthorized={canManageVerification} onClose={clearSelectedGroup} onGroupRemoved={handleGroupRemoved} onLayoutModeChange={setGroupLayoutMode} onOpenAudit={() => { setAuditAction(""); setAuditGroupId(selectedGroupId); }} onOpenSecureReview={(groupId) => setSecureReview({ groupId })} onOpenSubmittedReports={openSubmittedReports} /></div></main>
    </div>
  </div>;
  if (mode === "submitted-reports") return <GroupChatMySubmittedReports userScope={userScope} tenantScope={tenantScope} status={submittedReportStatus} page={submittedReportPage} selectedReportId={selectedSubmittedReportId} onStatusChange={setSubmittedReportStatus} onPageChange={setSubmittedReportPage} onSelectReport={setSelectedSubmittedReportId} onBackToGroups={() => selectGroupChatMode("groups")} />;
  return <div className="flex min-h-0 flex-col gap-2 overflow-hidden [@media(max-height:800px)]:gap-1">{groupRemovalNotice ? <div className="flex items-center justify-between gap-3 rounded-xl border border-[#b7dfc7] bg-[#e8f6ee] px-3 py-2 text-sm font-semibold text-[#1f6a58]" role="status"><span>{groupRemovalNotice}</span><button type="button" onClick={() => setGroupRemovalNotice(null)} className="text-xs underline">Dismiss</button></div> : null}<div className="flex shrink-0 flex-wrap items-end justify-between gap-2 [@media(max-height:800px)]:gap-1"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Messages / Groups</p><h1 className="mt-1 text-xl font-bold text-[#06201c] [@media(max-height:800px)]:mt-0">{mode === "groups" ? "Groups" : mode === "invitations" ? "Invitations" : "Provider Verification"}</h1><p className="mt-0.5 text-sm text-[#52736a] [@media(max-height:800px)]:hidden">{mode === "groups" ? "Manage Group membership and invitations." : mode === "invitations" ? "Review invitations received by your account." : "Manage the separate Group Chat Provider registry."}</p></div>{mode === "groups" ? <button type="button" onClick={() => setView("create")} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#195646]">+ Create group</button> : null}</div><div className="flex shrink-0 flex-wrap gap-1.5 border-b border-[#e1ebe6] pb-2 [@media(max-height:800px)]:pb-1" role="tablist" aria-label="Group Chat views"><button type="button" role="tab" aria-selected={mode === "groups"} onClick={() => setMode("groups")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${mode === "groups" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>My Groups</button><button type="button" role="tab" aria-selected={mode === "invitations"} onClick={() => { setMode("invitations"); setSelectedGroupId(""); }} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${mode === "invitations" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Invitations</button>{canManageVerification ? <button type="button" role="tab" aria-selected={mode === "verification"} onClick={() => { setMode("verification"); setSelectedGroupId(""); }} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${mode === "verification" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Provider Verification</button> : null}</div>{mode === "invitations" ? <GroupChatInvitationTabs initialInvitationId={initialInvitationId} initialGroupId={initialGroupId} onAccepted={(groupId) => { setMode("groups"); setSelectedGroupId(groupId); }} /> : mode === "verification" ? <GroupChatProviderVerificationPanel /> : <div className="grid min-h-0 h-[calc(100dvh-13rem)] gap-3 overflow-hidden [@media(min-width:1024px)_and_(max-height:800px)]:h-[calc(100dvh-16rem)] lg:h-[calc(100dvh-18rem)] lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]"><aside className={`min-h-0 flex-col overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white p-2.5 shadow-sm ${selectedGroupId ? "hidden lg:flex" : "flex"}`} aria-label="Group conversations"><div className="flex shrink-0 items-center justify-between gap-2 px-1"><h2 className="text-base font-bold text-[#16332b]">Your groups</h2><span className="text-xs text-[#7f9d94]">{groupsQuery.data?.pagination.total ?? ""}</span></div><div className="min-h-0 flex-1 overflow-y-auto"><GroupList query={groupsQuery} contextOptionsQuery={contextOptionsQuery} search={search} appliedSearch={appliedSearch} page={page} selectedGroupId={selectedGroupId} contextType={contextType} contextId={contextId} onSearch={(value) => { setSearch(value); setPage(1); }} onPage={setPage} onSelect={(id) => { setGroupRemovalNotice(null); setSelectedGroupId(id); }} onContextType={changeContextType} onContextId={changeContextId} onClearFilters={clearGroupFilters} /></div></aside><main className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${selectedGroupId ? "flex" : "hidden lg:flex"}`}><div className="mb-2 shrink-0 lg:hidden"><button type="button" onClick={() => setSelectedGroupId("")} className="text-sm font-semibold text-[#1f6a58] hover:underline">← Back to groups</button></div>{selectedGroupId ? <div className="group-chat-workspace-host h-full min-h-0 flex-1"><GroupChatWorkspace groupId={selectedGroupId} enterpriseAdminAuthorized={canManageVerification} onClose={() => setSelectedGroupId("")} onGroupRemoved={handleGroupRemoved} onOpenAudit={() => { setAuditAction(""); setAuditGroupId(selectedGroupId); }} onOpenSecureReview={(groupId) => setSecureReview({ groupId })} /></div> : <EmptyGroupSelection />}</main></div>}</div>;
}
