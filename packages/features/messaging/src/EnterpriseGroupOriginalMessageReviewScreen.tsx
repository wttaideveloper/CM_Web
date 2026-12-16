"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@ihp/auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { GroupChatApiError, getGroupChat, getGroupChatOriginalMessage, listGroupChatComplianceGroups, listGroupChatMembers } from "./group-chat/group-chat.service";
import { canAccessGroupChatComplianceReports, canSubmitGroupChatOriginalMessageReview, isValidGroupChatUuid } from "./group-chat-models";
import type { GroupChatDetails, GroupChatMember, GroupChatOriginalMessage } from "./group-chat/group-chat.types";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import { buildSecureMessageReviewHistory, normalizeSecureMessageReviewVersions, type SecureMessageReviewVersion } from "./secure-message-review-history";

type Props = { initialGroupId?: string; initialMessageId?: string; initialReportId?: string; onBack?: () => void; onOpenAudit?: (groupId?: string, action?: string) => void };

async function listAllSecureReviewMembers(groupId: string, signal: AbortSignal): Promise<GroupChatMember[]> {
  const members: GroupChatMember[] = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const response = await listGroupChatMembers(groupId, { page, pageSize: 100, signal });
    members.push(...response.items);
    totalPages = response.pagination.total_pages;
    page += 1;
  }
  return members;
}

function errorMessage(error: unknown): string {
  if (error instanceof GroupChatApiError && error.status === 401) return "Your session is no longer authorized to retrieve secure messages.";
  if (error instanceof GroupChatApiError && error.status === 403) return "The backend denied secure original-message access for this Group.";
  if (error instanceof GroupChatApiError && error.status === 404) return "The Group or secure message was not found or is no longer available.";
  if (error instanceof Error) return error.message;
  return "Unable to retrieve the secure original message.";
}

function displayContent(value: string | null, emptyLabel: string): string {
  return value === null ? emptyLabel : value || "(Empty message)";
}

function historyContent(value: string | null | undefined, unavailableLabel: string): string {
  if (value === undefined) return unavailableLabel;
  return displayContent(value, "No content recorded.");
}

function editorLabel(version: SecureMessageReviewVersion): string {
  return version.editorName || "Unknown editor";
}

function VersionContent({ version }: { version: SecureMessageReviewVersion }) {
  const hasBeforeAfter = version.previousContent !== undefined || version.updatedContent !== undefined;
  if (hasBeforeAfter) {
    return <div className="mt-3 grid gap-3 sm:grid-cols-2"><div className="rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-3"><h5 className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Before</h5><p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#16332b]">{historyContent(version.previousContent, "Previous content unavailable.")}</p></div><div className="rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-3"><h5 className="text-xs font-bold uppercase tracking-wide text-[#52736a]">After</h5><p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#16332b]">{historyContent(version.updatedContent, "Updated content unavailable.")}</p></div></div>;
  }
  if (version.contentSnapshot !== undefined) return <div className="mt-3 rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-3"><h5 className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Content snapshot</h5><p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#16332b]">{historyContent(version.contentSnapshot, "Historical content unavailable.")}</p></div>;
  return <p className="mt-3 text-xs text-[#52736a]">Historical content unavailable; only edit metadata was returned.</p>;
}

function VersionCard({ version }: { version: SecureMessageReviewVersion }) {
  return <article className="rounded-lg border border-[#e1ebe6] bg-white p-3"><div className="flex flex-wrap items-start justify-between gap-3"><h4 className="text-sm font-bold text-[#16332b]">{version.versionNumber === null ? "Historical edit" : `Version ${version.versionNumber}`}</h4><span className="rounded-full bg-[#f4faf7] px-2 py-1 text-xs font-semibold text-[#52736a]">Edit</span></div><dl className="mt-3 grid gap-2 text-xs text-[#16332b] sm:grid-cols-2"><div><dt className="font-semibold text-[#52736a]">Edited by</dt><dd>{editorLabel(version)}</dd></div><div><dt className="font-semibold text-[#52736a]">Edited at</dt><dd>{formatGroupChatManagementTimestamp(version.editedAt, { missingLabel: "Timestamp unavailable" })}</dd></div>{version.editorId ? <div className="sm:col-span-2"><dt className="font-semibold text-[#52736a]">Editor ID</dt><dd className="break-all">{version.editorId}</dd></div> : null}</dl><VersionContent version={version} />{version.metadata.length > 0 ? <dl className="mt-3 grid gap-2 border-t border-[#edf3f0] pt-3 text-xs text-[#16332b] sm:grid-cols-2">{version.metadata.map(([key, value]) => <div key={key}><dt className="font-semibold text-[#52736a]">{key.replace(/[_-]+/g, " ")}</dt><dd className="break-words">{value === null ? "Not recorded" : String(value)}</dd></div>)}</dl> : null}</article>;
}

function MessageHistory({ result, members }: { result: GroupChatOriginalMessage; members: readonly GroupChatMember[] }) {
  const versions = normalizeSecureMessageReviewVersions(result.versions, members);
  const history = buildSecureMessageReviewHistory(result, versions);
  const lastUpdatedContent = [...versions].reverse().find((version) => version.updatedContent !== undefined)?.updatedContent;
  const currentContentAlreadyShown = lastUpdatedContent !== undefined && lastUpdatedContent === result.current_content;
  return <div><h3 className="text-sm font-bold text-[#16332b]">Message history</h3><p className="mt-1 text-xs text-[#52736a]">Chronological history is limited to content and metadata explicitly returned by the backend.</p><div className="mt-3 space-y-2">{history.map((entry) => entry.kind === "original" ? <article key="original" className="rounded-lg border border-[#e1ebe6] bg-white p-3"><h4 className="text-sm font-bold text-[#16332b]">Original message</h4><p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#16332b]">{displayContent(entry.content, "No original text is available.")}</p><p className="mt-2 text-xs text-[#52736a]">Created at {formatGroupChatManagementTimestamp(entry.createdAt, { missingLabel: "Timestamp unavailable" })}</p></article> : entry.kind === "edit" ? <VersionCard key={`edit-${entry.version.sourceIndex}`} version={entry.version} /> : <article key="current" className="rounded-lg border border-[#e1ebe6] bg-white p-3"><h4 className="text-sm font-bold text-[#16332b]">Current message</h4>{currentContentAlreadyShown ? <p className="mt-2 text-sm text-[#52736a]">Same content as the latest recorded edit.</p> : <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#16332b]">{displayContent(entry.content, "No current text is available.")}</p>}</article>)}</div>{versions.length === 0 && history.length === 2 ? <p className="mt-3 text-xs text-[#52736a]">No historical edit metadata was returned.</p> : null}</div>;
}

/** Renders the authorized secure-review result and its backend-provided history. */
export function ReviewResult({ result, members = [] }: { result: GroupChatOriginalMessage; members?: readonly GroupChatMember[] }) {
  return <section className="space-y-3 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4" aria-live="polite">
    <div><h2 className="text-base font-bold text-[#16332b]">Secure original message</h2><p className="mt-1 text-xs text-[#52736a]">Message ID: <span className="break-all">{result.message_id}</span></p></div>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Status</dt><dd className="mt-1 text-[#16332b]">{result.status}</dd></div>
      <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Original timestamp</dt><dd className="mt-1 text-[#16332b]">{formatGroupChatManagementTimestamp(result.created_at)}</dd></div>
    </dl>
    <MessageHistory result={result} members={members} />
    {result.hidden_by || result.hidden_at || result.hidden_reason ? <div className="rounded-lg border border-[#f1d8ad] bg-[#fffaf0] p-3"><h3 className="text-sm font-bold text-[#8b5e00]">Hidden-message record</h3>{result.hidden_by ? <p className="mt-2 text-sm text-[#8b5e00]">Hiding actor ID: <span className="break-all">{result.hidden_by}</span></p> : null}{result.hidden_at ? <p className="mt-1 text-sm text-[#8b5e00]">Hidden at: {formatGroupChatManagementTimestamp(result.hidden_at)}</p> : null}{result.hidden_reason ? <p className="mt-1 whitespace-pre-wrap text-sm text-[#8b5e00]">Reason: {result.hidden_reason}</p> : null}</div> : null}
  </section>;
}

function RestrictedMessage({ details, canAccessCompliance }: { details: GroupChatDetails; canAccessCompliance: boolean }) {
  const isOwner = details.my_role?.trim().toLowerCase() === "owner";
  if (canAccessCompliance || isOwner) return null;
  return <section className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-5" role="alert"><h2 className="text-base font-bold text-[#7a271a]">Secure review unavailable</h2><p className="mt-2 text-sm text-[#7a271a]">This review is restricted to authorized Compliance users and Group Owners. The backend remains authoritative.</p></section>;
}

export function SecureMessageReviewHelp({ expanded, onToggle, onOpenAudit, groupId }: { expanded: boolean; onToggle: () => void; onOpenAudit?: (groupId?: string, action?: string) => void; groupId: string }) {
  return <aside className="mb-4 rounded-lg border border-[#e1ebe6] bg-white p-3">
    <h2 className="text-sm font-bold text-[#16332b]">
      <button type="button" aria-expanded={expanded} aria-controls="secure-message-review-help" onClick={onToggle} className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-[#16332b]">
        <span>How to find a message</span>
        <svg aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </h2>
    {expanded ? <div id="secure-message-review-help">
      <p className="mt-2 text-sm text-[#52736a]">Looking for a hidden message? Open Group Audit Trail and select “Message hidden” in the Action filter. Find the relevant event and click “Review Original Message”.</p>
      <p className="mt-2 text-sm text-[#52736a]">The group and message reference will be filled in automatically.</p>
      <p className="mt-2 text-sm text-[#52736a]">If you already know the message ID, you can enter it directly below.</p>
      {onOpenAudit ? <button type="button" onClick={() => onOpenAudit(groupId, "message_hidden")} className="mt-3 rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]">Open Group Audit Trail</button> : null}
    </div> : null}
  </aside>;
}

/** Provides an explicit, non-prefetching secure-original review workflow. */
export default function EnterpriseGroupOriginalMessageReviewScreen({ initialGroupId, initialMessageId, initialReportId, onBack, onOpenAudit }: Props) {
  const { roles, user } = useAuth();
  const userScope = user?.userId ?? user?.id ?? "";
  const accessScope = [userScope, roles?.tenantSlug ?? "", roles?.tenantRole ?? "", ...(roles?.tenantRbacRoles ?? [])].join("|");
  const ownerEntry = Boolean(initialGroupId?.trim());
  const canAccessCompliance = canAccessGroupChatComplianceReports(roles);
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId?.trim() ?? "");
  const [messageId, setMessageId] = useState(initialMessageId?.trim() ?? "");
  const [helpExpanded, setHelpExpanded] = useState(false);
  const groupsQuery = useQuery({ queryKey: ["group-chat", "compliance-groups", accessScope], queryFn: ({ signal }) => listGroupChatComplianceGroups(signal), enabled: Boolean(userScope) && canAccessCompliance && !ownerEntry, retry: false, staleTime: 15000 });
  const detailsQuery = useQuery({ queryKey: ["group-chat", "group", selectedGroupId, accessScope], queryFn: ({ signal }) => getGroupChat(selectedGroupId, signal), enabled: Boolean(userScope) && isValidGroupChatUuid(selectedGroupId), retry: false, staleTime: 15000 });
  const memberRosterQuery = useQuery({ queryKey: ["group-chat", "secure-review-members", selectedGroupId, accessScope], queryFn: ({ signal }) => listAllSecureReviewMembers(selectedGroupId, signal), enabled: Boolean(userScope) && isValidGroupChatUuid(selectedGroupId) && detailsQuery.data?.permissions.can_view_members === true, retry: false, staleTime: 15000 });
  const retrieval = useMutation({ mutationFn: ({ groupId, messageId: requestedMessageId }: { groupId: string; messageId: string; reportId: string }) => getGroupChatOriginalMessage(groupId, requestedMessageId), retry: false });

  useEffect(() => {
    setSelectedGroupId(initialGroupId?.trim() ?? "");
    setMessageId(initialMessageId?.trim() ?? "");
    setHelpExpanded(false);
    retrieval.reset();
  }, [accessScope, initialGroupId, initialMessageId, initialReportId]);

  const details = detailsQuery.data;
  const ownerAuthorized = details?.my_role?.trim().toLowerCase() === "owner";
  const entryAuthorized = canAccessCompliance || ownerAuthorized;
  const normalizedReportId = isValidGroupChatUuid(initialReportId?.trim() ?? "") ? initialReportId!.trim() : "";
  const selectGroup = (groupId: string) => { setSelectedGroupId(groupId); setMessageId(""); retrieval.reset(); };
  const handleBack = () => { retrieval.reset(); onBack?.(); };
  const retrieve = () => {
    const normalizedMessageId = messageId.trim();
    if (!canSubmitGroupChatOriginalMessageReview(selectedGroupId, normalizedMessageId, entryAuthorized, retrieval.isPending)) return;
    retrieval.mutate({ groupId: selectedGroupId, messageId: normalizedMessageId, reportId: normalizedReportId });
  };
  const retrievedTargetMatches = Boolean(
    retrieval.data
    && retrieval.variables?.groupId === selectedGroupId
    && retrieval.variables?.messageId === messageId.trim()
    && retrieval.variables?.reportId === normalizedReportId,
  );

  if (!canAccessCompliance && !ownerEntry) return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-6"><h1 className="text-xl font-bold text-[#06201c]">Secure Message Review</h1><p className="mt-2 text-sm text-[#52736a]">Secure original-message review is available only from an authorized Compliance or Group Owner entry point.</p></section>;
  if (!ownerEntry && groupsQuery.isPending) return <p className="rounded-xl bg-[#f9fcfa] p-5 text-sm text-[#52736a]" aria-live="polite">Loading authorized Compliance Groups...</p>;
  if (!ownerEntry && groupsQuery.isError) return <section className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-5" role="alert"><p className="text-sm text-[#7a271a]">{errorMessage(groupsQuery.error)}</p><button type="button" onClick={() => void groupsQuery.refetch()} className="mt-3 text-sm font-semibold text-[#1f6a58] underline">Try again</button></section>;
  return <section className="space-y-4">
    <header>{onBack ? <button type="button" onClick={handleBack} className="text-sm font-semibold text-[#1f6a58] hover:underline">{normalizedReportId ? "Back to Compliance Report" : "Back"}</button> : null}<p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Messages / Compliance</p><h1 className="mt-1 text-2xl font-bold text-[#06201c]">Secure Message Review</h1><p className="mt-1 text-sm text-[#52736a]">Retrieving a secure original message is audited. No retrieval happens until you explicitly select the button below.</p></header>
    {!ownerEntry ? <label className="block text-sm font-semibold text-[#16332b]">Authorized Group<select value={selectedGroupId} onChange={(event) => selectGroup(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal"><option value="">Select a Group</option>{groupsQuery.data?.items.map((group) => <option key={group.id} value={group.id}>{group.name.trim() || "Untitled Group"}</option>)}</select></label> : <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 text-sm text-[#52736a]">Reviewing the selected Group Owner entry point.</p>}
    {selectedGroupId && detailsQuery.isPending ? <p className="text-sm text-[#52736a]" aria-live="polite">Loading Group authorization...</p> : null}
    {selectedGroupId && detailsQuery.isError ? <section className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-5" role="alert"><p className="text-sm text-[#7a271a]">{errorMessage(detailsQuery.error)}</p></section> : null}
    {details && !detailsQuery.isError ? <><RestrictedMessage details={details} canAccessCompliance={canAccessCompliance} />{entryAuthorized ? <section className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4"><SecureMessageReviewHelp expanded={helpExpanded} onToggle={() => setHelpExpanded((current) => !current)} onOpenAudit={onOpenAudit} groupId={selectedGroupId} /><label className="block text-sm font-semibold text-[#16332b]">Message UUID<input value={messageId} onChange={(event) => { setMessageId(event.target.value); retrieval.reset(); }} placeholder="Enter the message UUID from Technical references" disabled={retrieval.isPending} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal" /></label><button type="button" onClick={retrieve} disabled={!canSubmitGroupChatOriginalMessageReview(selectedGroupId, messageId.trim(), entryAuthorized, retrieval.isPending)} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{retrieval.isPending ? "Retrieving..." : "Retrieve Original Message"}</button>{retrieval.error ? <p className="mt-3 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#7a271a]" role="alert">{errorMessage(retrieval.error)}</p> : null}</section> : null}{retrievedTargetMatches ? <ReviewResult result={retrieval.data!} members={memberRosterQuery.data ?? (details.owner ? [details.owner] : [])} /> : null}</> : null}
  </section>;
}
