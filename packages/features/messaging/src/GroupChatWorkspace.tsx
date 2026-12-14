"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@ihp/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { changeGroupMemberRole, closeGroupChat, createGroupChatReport, downloadGroupChatAttachment, getGroupChat, getGroupChatGrievanceOfficer, inviteEnrolledLearners, inviteGroupMembers, leaveGroupChat, listGroupChatFiles, listGroupChatLearners, listGroupChatMembers, listGroupChatProviders, listTrainingGroupChats, muteGroupMemberPosting, removeGroupMember, reopenGroupChat, searchGroupChatMessages, transferGroupOwnership, unmuteGroupMemberPosting, updateGroupDetails, updateGroupPreferences, updateGroupSettings, uploadGroupAvatar, withdrawGroupChatConsent } from "./group-chat/group-chat.service";
import { listEventGroupGroups } from "./group-chat/event-group.service";
import { GroupOwnershipTransferGuidance } from "./GroupOwnershipTransferGuidance";
import { buildGroupChatReportPayload, buildGroupChatRemovalNotice, buildReopenGroupPayload, canChangeGroupChatHistoryVisibility, canCloseGroupChat, canEditGroupChat, canReadGroupChatPrivateHistory, canReopenGroupChat, canUpdateGroupChatSettings, countGroupChatCharacters, formatGroupChatDetailsUpdateMessage, formatGroupChatInvitationFeedback, formatGroupChatSharedFileSize, formatGroupChatHistoryLocalDateTime, getGroupChatDetailsChangedFields, getGroupChatHistoryVisibilityValidationError, getGroupChatLeaveAction, getGroupChatMemberOwnershipAction, getGroupChatMemberPostingAction, getGroupChatMemberRemovalAction, getGroupChatMemberRoleActions, getGroupChatMembershipStatusLabel, getGroupChatReopenReasonError, getGroupChatSafeMessagePreview, getGroupChatSearchViewState, GROUP_CHAT_DESCRIPTION_MAX_LENGTH, GROUP_CHAT_HISTORY_REASON_MAX_LENGTH, GROUP_CHAT_NAME_MAX_LENGTH, GROUP_CHAT_REPORT_REASONS, hasDuplicateGroupChatName, hasDuplicateGroupChatNameAcrossPages, isGroupChatConsentWithdrawnWithoutHistory, isGroupChatProviderUnavailableInCurrentGroup, isGroupChatReadOnly, isPrivacySafeGroupChatHistoryVisibilityChange, isSupportedGroupAvatarFile, parseGroupChatHistoryLocalDateTime, resolveGroupChatOwnerDisplay, shouldShowGroupChatLegalHoldNotice, shouldTreatGroupChatMembershipDenialAsRemoval, splitGroupChatMembers, validateGroupChatDetails, type GroupChatMemberAction, type GroupChatMemberRoleAction, type GroupChatOwnerResolution } from "./group-chat-models";
import { GroupChatApiError } from "./group-chat/group-chat.service";
import type { GroupChatDetails, GroupChatHistoryVisibility, GroupChatLearner, GroupChatListResponse, GroupChatMember, GroupChatPermissions, GroupChatProvider, GroupChatSharedFile, GroupChatSummary } from "./group-chat/group-chat.types";
import { isGroupChatCurrentUserRemoval, type GroupChatLifecycleEvent, type GroupChatMembershipEvent } from "./group-chat/group-chat-socket";
import type { GroupChatNormalizedReadEvent } from "./group-chat/group-chat-socket-controller";
import { GroupAvatarDisplay, GroupAvatarPicker, useGroupAvatarPreview } from "./GroupChatAvatar";
import GroupChatMessages from "./GroupChatMessages";
import { useGroupChatRealtimeSubscription } from "./GroupChatRealtimeSubscription";
import { groupChatReadStatusQueryKey } from "./group-chat/group-chat-read-state";
import { groupChatMembershipRemovalRefreshQueryKey, groupChatPostingRefreshQueryKey } from "./group-chat/group-chat-notification";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import EventGroupInvitePanel from "./EventGroupInvitePanel";
import { canManageEventGroupInvitations, getGroupWorkspaceContextLabel, isEventGroupWorkspaceContext } from "./event-group-wizard-models";
import { eventGroupQueryKeys } from "./group-chat/event-group.queries";
import { groupChatMyReportsQueryKeyPrefix } from "./group-chat-my-reports";

type GroupChatLayoutMode = "conversation" | "management";
type Props = { groupId: string; enterpriseAdminAuthorized: boolean; onClose?: () => void; onGroupRemoved?: (groupName: string) => void; onOpenAudit?: () => void; onOpenSecureReview?: (groupId: string) => void; onOpenSubmittedReports?: (reportId?: string) => void; onLayoutModeChange?: (mode: GroupChatLayoutMode) => void };
const groupKey = (groupId: string, userScope?: string) => userScope ? ["group-chat", "group", groupId, userScope] : ["group-chat", "group", groupId];
const currentMemberKey = (groupId: string, userScope: string) => ["group-chat", "current-member", groupId, userScope] as const;
const memberKey = (groupId: string, search: string) => ["group-chat", "members", groupId, search];
const inviteMemberKey = (groupId: string) => ["group-chat", "invite-members", groupId];
const groupsKey = ["group-chat", "groups"];
const GROUP_NAME_VALIDATION_PAGE_SIZE = 100;

/** Returns the Group Details content to its top without changing surrounding page or sidebar scroll. */
export function scrollGroupDetailsToTop(target: Pick<HTMLElement, "scrollIntoView"> | null): void {
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function initials(name: string): string {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#7a271a]" role="alert"><p>{message}</p><button type="button" onClick={onRetry} className="mt-2 font-semibold underline">Try again</button></div>;
}

async function listAllGroupChatMembers(groupId: string, signal: AbortSignal): Promise<GroupChatMember[]> {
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

function LegacyMemberRow({ member, actions, menuOpen, pendingAction, reason, disabled, onToggleMenu, onSelectAction, onReasonChange, onConfirm, onCancel }: { member: GroupChatMember; actions: readonly GroupChatMemberAction[]; menuOpen: boolean; pendingAction: GroupChatMemberAction | null; reason: string; disabled: boolean; onToggleMenu: () => void; onSelectAction: (action: GroupChatMemberAction) => void; onReasonChange: (reason: string) => void; onConfirm: () => void; onCancel: () => void }) {
  const actionNeedsReason = pendingAction === "remove-admin" || pendingAction === "remove-member" || pendingAction === "cancel-invitation";
  const reasonRequired = pendingAction === "remove-admin";
  const prompt = pendingAction === "make-admin" ? "Make this Provider a Group Admin?" : pendingAction === "remove-admin" ? "Remove this Admin role?" : pendingAction === "remove-member" ? `Remove ${member.name} from this Group Chat?` : pendingAction === "cancel-invitation" ? `Cancel ${member.name}'s invitation?` : pendingAction === "mute-posting" ? `Mute posting for ${member.name}?` : pendingAction === "unmute-posting" ? `Unmute posting for ${member.name}?` : `Transfer Group ownership to ${member.name}?`;
  const explanation = pendingAction === "remove-member" ? "Removing this member ends their access to the group." : pendingAction === "cancel-invitation" ? "The pending invitation will no longer grant access to the group." : pendingAction === "mute-posting" ? "This member can continue reading group messages but cannot send new messages while muted." : pendingAction === "unmute-posting" ? "This member will be able to send new messages again." : pendingAction === "transfer-ownership" ? "The selected Provider will become Group Owner. You will lose ownership privileges, and the backend will assign your new role based on available Admin positions." : null;
  return <div className="relative flex items-center gap-3 rounded-xl border border-[#e1ebe6] p-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f6ee] text-xs font-bold text-[#1f6a58]">{initials(member.name)}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#16332b]">{member.name}</span><span className="mt-0.5 block text-xs capitalize text-[#52736a]">{member.member_kind || "Member"} · {member.membership_status}</span></span><span className="shrink-0 rounded-full bg-[#f4faf7] px-2 py-1 text-[11px] font-semibold text-[#52736a]">{member.role}</span>{actions.length > 0 ? <div className="relative shrink-0"><button type="button" aria-label={`Actions for ${member.name}`} aria-expanded={menuOpen} aria-haspopup="menu" disabled={disabled} onClick={onToggleMenu} className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-bold text-[#52736a] hover:bg-[#e8f6ee] disabled:opacity-50">⋯</button>{menuOpen ? <div role="menu" className="absolute right-0 top-9 z-20 w-72 rounded-xl border border-[#d7e5df] bg-white p-3 text-sm shadow-lg">{pendingAction ? <div><p className="font-semibold text-[#16332b]">{prompt}</p>{explanation ? <p className="mt-1 text-xs text-[#52736a]">{explanation}</p> : null}{actionNeedsReason ? <label className="mt-2 block text-xs font-semibold text-[#52736a]">Reason {reasonRequired ? "(required)" : "(optional)"}<input value={reason} onChange={(event) => onReasonChange(event.target.value)} disabled={disabled} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2 text-sm font-normal" /></label> : null}<div className="mt-3 flex gap-2"><button type="button" disabled={disabled || (reasonRequired && !reason.trim())} onClick={onConfirm} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{disabled ? "Saving..." : "Confirm"}</button><button type="button" disabled={disabled} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#16332b]">Cancel</button></div></div> : actions.map((action) => <button key={action} type="button" role="menuitem" onClick={() => onSelectAction(action)} className="block w-full rounded-lg px-3 py-2 text-left text-[#16332b] hover:bg-[#e8f6ee]">{action === "make-admin" ? "Make Group Admin" : action === "remove-admin" ? "Remove Admin Role" : action === "remove-member" ? "Remove from Group" : action === "cancel-invitation" ? "Cancel Invitation" : action === "transfer-ownership" ? "Transfer Ownership" : action === "mute-posting" ? "Mute Posting" : "Unmute Posting"}</button>)}</div> : null}</div> : null}</div>;
}

function MemberRow({ member, actions, menuOpen, pendingAction, reason, disabled, onToggleMenu, onSelectAction, onReasonChange, onConfirm, onCancel }: { member: GroupChatMember; actions: readonly GroupChatMemberAction[]; menuOpen: boolean; pendingAction: GroupChatMemberAction | null; reason: string; disabled: boolean; onToggleMenu: () => void; onSelectAction: (action: GroupChatMemberAction) => void; onReasonChange: (reason: string) => void; onConfirm: () => void; onCancel: () => void }) {
  if (actions.length === 0 && member.posting_muted !== true) {
    return <LegacyMemberRow member={member} actions={actions} menuOpen={menuOpen} pendingAction={pendingAction} reason={reason} disabled={disabled} onToggleMenu={onToggleMenu} onSelectAction={onSelectAction} onReasonChange={onReasonChange} onConfirm={onConfirm} onCancel={onCancel} />;
  }

  const actionNeedsReason = pendingAction === "remove-admin" || pendingAction === "remove-member" || pendingAction === "cancel-invitation";
  const reasonRequired = pendingAction === "remove-admin";
  const actionLabel = (action: GroupChatMemberAction): string => action === "make-admin" ? "Make Group Admin" : action === "remove-admin" ? "Remove Admin Role" : action === "remove-member" ? "Remove from Group" : action === "cancel-invitation" ? "Cancel Invitation" : action === "transfer-ownership" ? "Transfer Ownership" : action === "mute-posting" ? "Mute Posting" : "Unmute Posting";
  const prompt = pendingAction === "make-admin" ? "Make this Provider a Group Admin?" : pendingAction === "remove-admin" ? "Remove this Admin role?" : pendingAction === "remove-member" ? `Remove ${member.name} from this Group Chat?` : pendingAction === "cancel-invitation" ? `Cancel ${member.name}'s invitation?` : pendingAction === "mute-posting" ? `Mute posting for ${member.name}?` : pendingAction === "unmute-posting" ? `Unmute posting for ${member.name}?` : `Transfer Group ownership to ${member.name}?`;
  const explanation = pendingAction === "remove-member" ? "Removing this member ends their access to the group." : pendingAction === "cancel-invitation" ? "The pending invitation will no longer grant access to the group." : pendingAction === "mute-posting" ? "This member can continue reading group messages but cannot send new messages while muted." : pendingAction === "unmute-posting" ? "This member will be able to send new messages again." : pendingAction === "transfer-ownership" ? "The selected Provider will become Group Owner. You will lose ownership privileges, and the backend will assign your new role based on available Admin positions." : null;
  return (
    <div className="relative flex items-center gap-3 rounded-xl border border-[#e1ebe6] p-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f6ee] text-xs font-bold text-[#1f6a58]">{initials(member.name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#16332b]">{member.name}</span>
        <span className="mt-0.5 block text-xs capitalize text-[#52736a]">{member.member_kind || "Member"} · {member.membership_status}</span>
        {member.posting_muted === true ? <span className="mt-1 inline-block rounded-full bg-[#fff3d6] px-2 py-0.5 text-[11px] font-semibold text-[#8b5e00]">Posting muted</span> : null}
      </span>
      <span className="shrink-0 rounded-full bg-[#f4faf7] px-2 py-1 text-[11px] font-semibold text-[#52736a]">{member.role}</span>
      {actions.length > 0 ? <div className="relative shrink-0">
        <button type="button" aria-label={`Actions for ${member.name}`} aria-expanded={menuOpen} aria-haspopup="menu" disabled={disabled} onClick={onToggleMenu} className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold tracking-widest text-[#52736a] hover:bg-[#e8f6ee] disabled:opacity-50">...</button>
        {menuOpen ? <div role="menu" className="absolute right-0 top-9 z-20 w-72 rounded-xl border border-[#d7e5df] bg-white p-3 text-sm shadow-lg">
          {pendingAction ? <div>
            <p className="font-semibold text-[#16332b]">{prompt}</p>
            {explanation ? <p className="mt-1 text-xs text-[#52736a]">{explanation}</p> : null}
            {actionNeedsReason ? <label className="mt-2 block text-xs font-semibold text-[#52736a]">Reason {reasonRequired ? "(required)" : "(optional)"}<input value={reason} onChange={(event) => onReasonChange(event.target.value)} disabled={disabled} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2 text-sm font-normal" /></label> : null}
            <div className="mt-3 flex gap-2"><button type="button" disabled={disabled || (reasonRequired && !reason.trim())} onClick={onConfirm} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{disabled ? "Saving..." : "Confirm"}</button><button type="button" disabled={disabled} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#16332b]">Cancel</button></div>
          </div> : actions.map((action) => <button key={action} type="button" role="menuitem" onClick={() => onSelectAction(action)} className="block w-full rounded-lg px-3 py-2 text-left text-[#16332b] hover:bg-[#e8f6ee]">{actionLabel(action)}</button>)}
        </div> : null}
      </div> : null}
    </div>
  );
}

function GroupChatReportForm({ groupId, messageId, title, userScope, tenantScope, onOpenSubmittedReports }: { groupId: string; messageId: string | null; title: string; userScope: string; tenantScope: string; onOpenSubmittedReports?: (reportId?: string) => void }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => {
      const payload = buildGroupChatReportPayload(messageId, reason, details);
      if (!payload) throw new GroupChatApiError(422, "A non-empty report reason is required.");
      return createGroupChatReport(groupId, payload);
    },
    retry: false,
    onSuccess: (report) => { setOpen(false); setReason(""); setDetails(""); setSubmittedReportId(report.id); setFeedback("Report submitted. It has not been resolved yet."); void queryClient.invalidateQueries({ queryKey: groupChatMyReportsQueryKeyPrefix(userScope, tenantScope) }); },
    onError: (error: Error) => setFeedback(error.message),
  });
  useEffect(() => {
    setOpen(false);
    setReason("");
    setDetails("");
    setFeedback(null);
    setSubmittedReportId(null);
    mutation.reset();
  }, [groupId, messageId]);
  return <section className="rounded-xl border border-[#e1ebe6] p-3">
    <h4 className="text-sm font-bold text-[#16332b]">{title}</h4>
    <p className="mt-1 text-xs text-[#52736a]">Reports are sent to your clinic's Compliance team and the platform's Super Admin team for review.</p>
    {feedback ? <p className="mt-3 rounded-lg border border-[#b7dfc7] bg-[#e8f6ee] p-2 text-xs font-semibold text-[#1f6a58]" role="status">{feedback}</p> : null}
    {submittedReportId && onOpenSubmittedReports ? <button type="button" onClick={() => onOpenSubmittedReports(submittedReportId)} className="mt-2 text-xs font-semibold text-[#1f6a58] underline">View my submitted reports</button> : null}
    {open ? <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
      <label className="block text-xs font-semibold text-[#16332b]">Reason<select required value={reason} onChange={(event) => { setReason(event.target.value); setFeedback(null); }} disabled={mutation.isPending} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-sm font-normal"><option value="">Select a reason</option>{GROUP_CHAT_REPORT_REASONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="block text-xs font-semibold text-[#16332b]">Details<span className="font-normal text-[#52736a]"> (optional)</span><textarea value={details} onChange={(event) => setDetails(event.target.value)} disabled={mutation.isPending} rows={3} className="mt-1 w-full rounded-lg border border-[#d7e5df] p-2 text-sm font-normal" /></label>
      {mutation.error ? <p className="text-xs text-[#7a271a]" role="alert">{mutation.error.message}</p> : null}
      <div className="flex gap-2"><button type="submit" disabled={mutation.isPending || !reason.trim()} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{mutation.isPending ? "Submitting..." : "Submit report"}</button><button type="button" disabled={mutation.isPending} onClick={() => { setOpen(false); setFeedback(null); }} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#16332b]">Cancel</button></div>
    </form> : <button type="button" onClick={() => { setOpen(true); setFeedback(null); }} className="mt-3 rounded-full border border-[#7a271a] px-3 py-1.5 text-xs font-semibold text-[#7a271a]">{messageId ? "Report message" : "Report Group"}</button>}
  </section>;
}

function GrievanceOfficer({ userScope }: { userScope: string }) {
  const query = useQuery({ queryKey: ["group-chat", "grievance-officer", userScope], queryFn: ({ signal }) => getGroupChatGrievanceOfficer(signal), enabled: Boolean(userScope), retry: false });
  if (query.isPending) return <section className="rounded-xl border border-[#e1ebe6] p-3"><h4 className="text-sm font-bold text-[#16332b]">Grievance Officer</h4><p className="mt-2 text-xs text-[#52736a]" aria-live="polite">Loading Grievance Officer details...</p></section>;
  if (query.isError) return <section className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3"><h4 className="text-sm font-bold text-[#16332b]">Grievance Officer</h4><p className="mt-2 text-xs text-[#7a271a]" role="alert">{query.error.message}</p><button type="button" onClick={() => void query.refetch()} className="mt-2 text-xs font-semibold underline">Try again</button></section>;
  const officer = query.data;
  if (!officer?.configured) return <section className="rounded-xl border border-[#e1ebe6] p-3"><h4 className="text-sm font-bold text-[#16332b]">Grievance Officer</h4><p className="mt-2 text-xs text-[#52736a]">Grievance officer details have not been configured.</p></section>;
  return <section className="rounded-xl border border-[#e1ebe6] p-3"><h4 className="text-sm font-bold text-[#16332b]">Grievance Officer</h4>{officer.name || officer.email || officer.phone ? <dl className="mt-2 grid gap-2 text-xs text-[#16332b] sm:grid-cols-3">{officer.name ? <div><dt className="font-semibold text-[#52736a]">Name</dt><dd>{officer.name}</dd></div> : null}{officer.email ? <div><dt className="font-semibold text-[#52736a]">Email</dt><dd className="break-words">{officer.email}</dd></div> : null}{officer.phone ? <div><dt className="font-semibold text-[#52736a]">Phone</dt><dd>{officer.phone}</dd></div> : null}</dl> : <p className="mt-2 text-xs text-[#52736a]">No contact details are available.</p>}</section>;
}

type OwnerRosterState = "loading" | "error" | "malformed" | "loaded" | "unavailable";

function GroupOwnerValue({ resolution, rosterState }: { resolution: GroupChatOwnerResolution; rosterState: OwnerRosterState }) {
  if (resolution.state === "resolved") return <span>{resolution.label}</span>;
  if (rosterState === "loading") return <span>Loading Group Owner...</span>;
  if (rosterState === "malformed") return <span>Group Owner unavailable (member data was malformed).</span>;
  if (rosterState === "error") return <span>Group Owner unavailable (members could not be loaded).</span>;
  return <span>Group Owner unavailable.</span>;
}

function GroupHistoryAccessNotice({ group }: { group: Pick<GroupChatSummary, "name" | "membership_status" | "consent_status" | "history_access"> }) {
  const membershipLabel = getGroupChatMembershipStatusLabel(group);
  if (isGroupChatConsentWithdrawnWithoutHistory(group)) {
    return <div className="flex items-start gap-3 rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-4 text-sm text-[#8b5e00]" role="status"><div><p className="font-semibold">Consent Withdrawn</p><p className="mt-1">Your consent was withdrawn, so your Group membership has ended. Historical messages and attachments are unavailable.</p></div></div>;
  }
  if (group.history_access === "none") {
    return <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-5 text-center text-sm text-[#8b5e00]" role="status"><div><p className="font-semibold">{membershipLabel ?? "History unavailable"}</p><p className="mt-1">Private Group messages and related content are unavailable for this Group.</p></div></div>;
  }
  return <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-5 text-center text-sm text-[#52736a]" role="status"><div><p className="font-semibold">{membershipLabel ?? "Read-only Group"}</p><p className="mt-1">You can view authorized historical messages, but posting and Group changes are disabled.</p></div></div>;
}

export function GroupDetailsOverview({ group, groupId, userScope, tenantScope, ownerResolution, ownerRosterState, onOpenAudit, onOpenSecureReview, onOpenSubmittedReports }: { group: GroupChatDetails; groupId: string; userScope: string; tenantScope: string; ownerResolution: GroupChatOwnerResolution; ownerRosterState: OwnerRosterState; onOpenAudit?: () => void; onOpenSecureReview?: (groupId: string) => void; onOpenSubmittedReports?: (reportId?: string) => void }) {
  const groupIsClosed = group.status?.trim().toLowerCase() === "closed";
  const membershipLabel = getGroupChatMembershipStatusLabel(group);
  const groupIsReadOnly = isGroupChatReadOnly(group);
  return <div className="space-y-3">
    {shouldShowGroupChatLegalHoldNotice(group.legal_hold) ? <div className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 text-sm text-[#52736a]" role="status">Legal hold active. This group's records are being preserved for compliance. Messaging remains available according to existing group permissions.</div> : null}
    {groupIsClosed ? <div className="rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-3 text-sm text-[#8b5e00]" role="status">This group is closed. It is read-only.</div> : null}
    {membershipLabel ? <div className="rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-3 text-sm text-[#8b5e00]" role="status"><p className="font-semibold">{membershipLabel}</p><p className="mt-1">This Group remains available as historical context. Group changes and posting are disabled.</p></div> : null}
    <section className="rounded-xl border border-[#e1ebe6] p-3">
      <h4 className="text-sm font-bold text-[#16332b]">Group overview</h4>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Status</dt><dd className="mt-1 text-[#16332b]">{membershipLabel ?? (groupIsClosed ? "Closed" : group.status || "Active")}</dd></div>
        <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Posting</dt><dd className="mt-1 text-[#16332b]">{groupIsClosed ? "Read-only" : group.permissions.can_post === true ? group.admins_only_posting === true ? "Providers and admins only" : "All members" : "Posting unavailable"}</dd></div>
        <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Member count</dt><dd className="mt-1 text-[#16332b]">{group.member_count ?? "Unavailable"}</dd></div>
        <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Created On</dt><dd className="mt-1 text-[#16332b]">{formatGroupChatManagementTimestamp(group.created_at, { missingLabel: "Date unavailable" })}</dd></div>
        <div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">Owner</dt><dd className="mt-1 text-[#16332b]"><GroupOwnerValue resolution={ownerResolution} rosterState={ownerRosterState} /></dd></div>
      </dl>
      {group.permissions.can_view_audit === true && onOpenAudit ? <button type="button" onClick={onOpenAudit} className="mt-3 rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#e8f6ee]">View Group Audit Trail</button> : null}
      {group.my_role?.trim().toLowerCase() === "owner" && onOpenSecureReview ? <button type="button" onClick={() => onOpenSecureReview(groupId)} className="mt-3 ml-2 rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#e8f6ee]">Secure Message Review</button> : null}
    </section>
    {group.visibility_notice ? <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 text-xs text-[#52736a]">{group.visibility_notice}</p> : null}
    {group.emergency_notice ? <p className="rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-3 text-xs text-[#8b5e00]">{group.emergency_notice}</p> : null}
    {group.permissions.can_report === true && !groupIsReadOnly ? <GroupChatReportForm groupId={groupId} messageId={null} title="Report Group" userScope={userScope} tenantScope={tenantScope} onOpenSubmittedReports={onOpenSubmittedReports} /> : null}
    <GrievanceOfficer userScope={userScope} />
  </div>;
}
function isLoadedGroupMessage(messageId: string): boolean {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-group-message-id]")).some((element) => element.dataset.groupMessageId === messageId);
}

function sharedFileIcon(type: GroupChatSharedFile["attachment_type"]): string {
  if (type === "image") return "▧";
  if (type === "audio") return "♫";
  if (type === "video") return "▶";
  return "▤";
}

function sharedFileError(error: unknown): string {
  if (error instanceof GroupChatApiError && error.status === 403) return "This file is unavailable or access is denied.";
  if (error instanceof GroupChatApiError && error.status === 404) return "This file is no longer available.";
  return "The file could not be opened right now.";
}

function SharedFileRow({ file }: { file: GroupChatSharedFile }) {
  const [pendingAction, setPendingAction] = useState<"open" | "download" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const category = file.attachment_type.charAt(0).toUpperCase() + file.attachment_type.slice(1);
  const openFile = async (download: boolean) => {
    if (pendingAction) return;
    setPendingAction(download ? "download" : "open");
    setError(null);
    try {
      const response = await downloadGroupChatAttachment(file.attachment_id);
      const objectUrl = window.URL.createObjectURL(response.blob);
      if (download) {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = response.fileName || file.file_name;
        anchor.rel = "noreferrer";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } else {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
      }
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
    } catch (requestError: unknown) {
      setError(sharedFileError(requestError));
    } finally {
      setPendingAction(null);
    }
  };
  return <article className="rounded-xl border border-[#e1ebe6] bg-white p-3">
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f6ee] text-lg font-bold text-[#1f6a58]" aria-hidden="true">{sharedFileIcon(file.attachment_type)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#16332b]" title={file.file_name}>{file.file_name}</p>
        <p className="mt-1 text-xs text-[#52736a]">{category} · {formatGroupChatSharedFileSize(file.file_size)} · {formatGroupChatManagementTimestamp(file.created_at)}</p>
        {error ? <p className="mt-1 text-xs text-[#8f3b2f]" role="alert">{error}</p> : null}
      </div>
      <div className="flex shrink-0 gap-1.5">
        <button type="button" disabled={pendingAction !== null} onClick={() => void openFile(false)} className="rounded-full border border-[#d7e5df] px-2.5 py-1 text-[11px] font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:opacity-50">{pendingAction === "open" ? "Opening..." : "Open"}</button>
        <button type="button" disabled={pendingAction !== null} onClick={() => void openFile(true)} className="rounded-full border border-[#d7e5df] px-2.5 py-1 text-[11px] font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:opacity-50">{pendingAction === "download" ? "Downloading..." : "Download"}</button>
      </div>
    </div>
  </article>;
}

function SharedFiles({ groupId }: { groupId: string }) {
  const query = useQuery({
    queryKey: ["group-chat", "files", groupId],
    queryFn: ({ signal }) => listGroupChatFiles(groupId, { signal }),
    refetchOnMount: "always",
    retry: false,
  });
  if (query.isPending) return <p className="text-sm text-[#52736a]">Loading shared files...</p>;
  if (query.isError) return <Retry message="Shared files could not be loaded." onRetry={() => void query.refetch()} />;
  if (!query.data?.items.length) return <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">No shared files yet.</p>;
  return <div className="space-y-2">{query.data.items.map((file) => <SharedFileRow key={`${file.attachment_id}-${file.message_id}`} file={file} />)}</div>;
}

function SearchMessages({ groupId, onNavigateToLoadedMessage }: { groupId: string; onNavigateToLoadedMessage: (messageId: string) => void }) {
  const [queryText, setQueryText] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const searchQuery = useQuery({
    queryKey: ["group-chat", "search", groupId, submittedQuery],
    queryFn: ({ signal }) => searchGroupChatMessages(groupId, submittedQuery, { signal }),
    enabled: submittedQuery.length >= 2,
    retry: false,
  });
  useEffect(() => {
    setQueryText("");
    setSubmittedQuery("");
  }, [groupId]);
  const trimmedQuery = queryText.trim();
  const queryError = trimmedQuery.length > 0 && trimmedQuery.length < 2 ? "Enter at least 2 characters to search." : null;
  const searchState = getGroupChatSearchViewState(trimmedQuery, submittedQuery, searchQuery.isFetching, searchQuery.isError, searchQuery.data?.items.length ?? null);
  return <div className="space-y-3">
    <div className="flex gap-2"><label className="sr-only" htmlFor={`group-message-search-${groupId}`}>Search messages</label><input id={`group-message-search-${groupId}`} value={queryText} onChange={(event) => setQueryText(event.target.value)} placeholder="Search messages" className="h-10 min-w-0 flex-1 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm outline-none focus:border-[#1f6a58]" /><button type="button" disabled={trimmedQuery.length < 2 || searchQuery.isFetching} onClick={() => setSubmittedQuery(trimmedQuery)} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{searchQuery.isFetching ? "Searching..." : "Search"}</button></div>
    {queryError ? <p className="text-xs text-[#b42318]" role="alert">{queryError}</p> : null}
    {searchState === "idle" ? <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">Enter at least 2 characters, then select Search.</p> : null}
    {searchState === "error" ? <div className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#7a271a]" role="alert"><p>{searchQuery.error instanceof Error ? searchQuery.error.message : "Unable to search messages."}</p><button type="button" onClick={() => void searchQuery.refetch()} className="mt-1 font-semibold underline">Try again</button></div> : null}
    {searchState === "loading" ? <p className="text-sm text-[#52736a]">Searching messages...</p> : null}
    {searchState === "empty" ? <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">No messages found.</p> : null}
    {searchQuery.data?.items.length && trimmedQuery === submittedQuery.trim() ? <div className="space-y-2">{searchQuery.data.items.map((message) => { const loaded = isLoadedGroupMessage(message.id); return <div key={message.id} className="rounded-xl border border-[#e1ebe6] bg-white p-3"><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#16332b]">{message.sender_name}</p><p className="mt-1 line-clamp-2 text-sm text-[#52736a]">{getGroupChatSafeMessagePreview(message)}</p></div><button type="button" disabled={!loaded} onClick={() => onNavigateToLoadedMessage(message.id)} className="shrink-0 rounded-full border border-[#d7e5df] px-2.5 py-1 text-[11px] font-semibold text-[#1f6a58] disabled:cursor-default disabled:opacity-50">{loaded ? "Open" : "Not loaded"}</button></div></div>; })}</div> : null}
  </div>;
}

type GroupDetailsTab = "overview" | "members" | "invite" | "search" | "files" | "settings";
function GroupDetailsPanel({ group, groupId, userScope, tenantScope, canViewMembers, canInviteMembers, privateHistoryAvailable, enterpriseAdminAuthorized, ownerResolution, ownerRosterState, onClose, onLeave, onNavigateToLoadedMessage, onOpenAudit, onOpenSecureReview, onOpenSubmittedReports }: { group: GroupChatDetails; groupId: string; userScope: string; tenantScope: string; canViewMembers: boolean; canInviteMembers: boolean; privateHistoryAvailable: boolean; enterpriseAdminAuthorized: boolean; ownerResolution: GroupChatOwnerResolution; ownerRosterState: OwnerRosterState; onClose: () => void; onLeave: () => void; onNavigateToLoadedMessage: (messageId: string) => void; onOpenAudit?: () => void; onOpenSecureReview?: (groupId: string) => void; onOpenSubmittedReports?: (reportId?: string) => void }) {
  const [tab, setTab] = useState<GroupDetailsTab>("overview");
  const groupIsClosed = group.status?.trim().toLowerCase() === "closed";
  const groupIsReadOnly = isGroupChatReadOnly(group);
  const isEventGroup = isEventGroupWorkspaceContext(group);
  const canManageEventInvitations = !groupIsReadOnly && canManageEventGroupInvitations({ ...group, can_invite: group.permissions.can_invite, enterpriseAdminAuthorized });
  const contextLabel = getGroupWorkspaceContextLabel(group);
  const tabs: readonly (readonly [GroupDetailsTab, string])[] = [["overview", "Overview"], ["members", "Members"], ...(!isEventGroup || canManageEventInvitations ? [["invite", "Invite members"] as const] : []), ["search", "Search"], ["files", "Shared Files"], ["settings", "Settings"]];
  return <section className="flex flex-col bg-white" aria-label="Group details">
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#e1ebe6] px-3 py-2.5 sm:px-4">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Group details</p>
        <h3 className="truncate text-base font-bold text-[#16332b]">{group.name}</h3>
      </div>
      <button type="button" onClick={onClose} className="shrink-0 rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]" aria-label="Back to conversation">Back to conversation</button>
    </div>
    <div className="flex shrink-0 gap-3 border-b border-[#e1ebe6] px-3 py-3 sm:px-4">
      <GroupAvatarDisplay name={group.name} url={group.avatar_url} size="medium" />
      <div className="min-w-0 flex-1">
        <h4 className="truncate text-base font-bold text-[#16332b]">{group.name}</h4>
        <p className="mt-0.5 text-xs text-[#52736a]">{group.member_count ?? "—"} members · {contextLabel}</p>
        <p className="mt-2 line-clamp-2 text-sm text-[#52736a]">{group.description || "No description provided."}</p>
        <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${groupIsClosed ? "bg-[#fff3d6] text-[#8b5e00]" : "bg-[#e8f6ee] text-[#1f6a58]"}`}>{groupIsClosed ? "Closed" : group.status || "Active"}</span>
      </div>
    </div>
    <div className="shrink-0 px-3 pt-3 sm:px-4">
      <PersonalMembershipActions key={groupId} group={group} groupId={groupId} userScope={userScope} tenantScope={tenantScope} onLeave={onLeave} />
    </div>
    <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-[#e1ebe6] px-3 py-2 sm:px-4" role="tablist" aria-label="Group management">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={tab === value ? "rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white" : "rounded-full bg-[#f4faf7] px-3 py-1.5 text-xs font-semibold text-[#52736a]"}>{label}</button>)}
    </div>
    <div className="p-3 sm:p-4">
      {tab === "overview" ? <GroupDetailsOverview group={group} groupId={groupId} userScope={userScope} tenantScope={tenantScope} ownerResolution={ownerResolution} ownerRosterState={ownerRosterState} onOpenAudit={onOpenAudit} onOpenSecureReview={onOpenSecureReview} onOpenSubmittedReports={onOpenSubmittedReports} /> : tab === "members" ? <Members groupId={groupId} ownerUserId={ownerResolution.state === "resolved" ? ownerResolution.userId : group.owner_user_id} currentUserRole={group.my_role} groupStatus={group.status} permissions={group.permissions} canViewMembers={canViewMembers} readOnly={groupIsReadOnly} /> : tab === "invite" ? (isEventGroup ? <EventGroupInvitePanel group={group} groupId={groupId} eventId={group.context_id!} canManage={canManageEventInvitations} /> : <Invite group={group} groupId={groupId} canInviteMembers={canInviteMembers && !groupIsReadOnly} />) : tab === "search" ? privateHistoryAvailable ? <SearchMessages key={groupId} groupId={groupId} onNavigateToLoadedMessage={onNavigateToLoadedMessage} /> : <GroupHistoryAccessNotice group={group} /> : tab === "files" ? privateHistoryAvailable ? <SharedFiles key={groupId} groupId={groupId} /> : <GroupHistoryAccessNotice group={group} /> : <Settings group={group} groupId={groupId} />}
    </div>
  </section>;
}
function Members({ groupId, ownerUserId, currentUserRole, groupStatus, permissions, canViewMembers, readOnly = false }: { groupId: string; ownerUserId: string | null; currentUserRole: string | null; groupStatus: string | null; permissions: GroupChatPermissions; canViewMembers: boolean; readOnly?: boolean }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [openMemberMenuId, setOpenMemberMenuId] = useState<string | null>(null);
  const [pendingMemberAction, setPendingMemberAction] = useState<{ member: GroupChatMember; action: GroupChatMemberAction } | null>(null);
  const [demotionReason, setDemotionReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const query = useQuery({ queryKey: memberKey(groupId, search), queryFn: ({ signal }) => listGroupChatMembers(groupId, { q: search, pageSize: 50, signal }), enabled: canViewMembers, staleTime: 15000, retry: false });
  const canManageRoles = permissions.can_make_admin === true || permissions.can_remove_admin === true;
  const roleRosterQuery = useQuery({ queryKey: ["group-chat", "member-role-roster", groupId], queryFn: ({ signal }) => listAllGroupChatMembers(groupId, signal), enabled: canViewMembers && canManageRoles, staleTime: 15000, retry: false });
  const refreshMembership = async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["group-chat", "group", groupId] }), queryClient.invalidateQueries({ queryKey: ["group-chat", "members", groupId] }), queryClient.invalidateQueries({ queryKey: ["group-chat", "member-role-roster", groupId] }), queryClient.invalidateQueries({ queryKey: ["group-chat", "current-member", groupId] }), queryClient.invalidateQueries({ queryKey: ["group-chat", "groups"] })]); };
  const resetMemberAction = () => { setPendingMemberAction(null); setOpenMemberMenuId(null); setDemotionReason(""); };
  const roleMutation = useMutation({ mutationFn: ({ member, action, reason }: { member: GroupChatMember; action: GroupChatMemberRoleAction; reason: string }) => changeGroupMemberRole(groupId, member.user_id ?? "", action === "make-admin" ? "admin" : "member", reason), retry: false, onSuccess: async () => { resetMemberAction(); setFeedback("Member role updated successfully."); await refreshMembership(); }, onError: (error: Error) => setFeedback(error.message) });
  const ownershipMutation = useMutation({ mutationFn: (member: GroupChatMember) => transferGroupOwnership(groupId, member.user_id ?? ""), retry: false, onSuccess: async () => { resetMemberAction(); setFeedback("Group ownership transferred successfully."); await refreshMembership(); }, onError: (error: Error) => setFeedback(error.message) });
  const removalMutation = useMutation({ mutationFn: ({ member, reason }: { member: GroupChatMember; reason: string }) => removeGroupMember(groupId, member.user_id ?? "", reason), retry: false, onSuccess: async () => { resetMemberAction(); setFeedback("Member access updated successfully."); await refreshMembership(); }, onError: (error: Error) => setFeedback(error.message) });
  const muteMutation = useMutation({ mutationFn: ({ member, action }: { member: GroupChatMember; action: "mute-posting" | "unmute-posting" }) => action === "mute-posting" ? muteGroupMemberPosting(groupId, member.user_id ?? "") : unmuteGroupMemberPosting(groupId, member.user_id ?? ""), retry: false, onSuccess: async (_data, variables) => { resetMemberAction(); setFeedback(variables.action === "mute-posting" ? "Member posting muted successfully." : "Member posting unmuted successfully."); await refreshMembership(); }, onError: (error: Error) => setFeedback(error.message) });
  if (!canViewMembers) return <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4 text-sm text-[#52736a]">Member details are not available for this Group Chat.</p>;
  if (query.isPending) return <p className="text-sm text-[#52736a]">Loading members...</p>;
  if (query.isError) return <Retry message={query.error.message} onRetry={() => void query.refetch()} />;
  const members = query.data?.items ?? [];
  const { active, pending, excluded } = splitGroupChatMembers(members);
  const visiblePending = permissions.can_view_pending_invitations === true ? pending : [];
  const roleRoster = roleRosterQuery.data ?? [];
  const roleActions = (member: GroupChatMember) => getGroupChatMemberRoleActions(member, permissions, roleRoster, ownerUserId);
  const removalAction = (member: GroupChatMember) => getGroupChatMemberRemovalAction(member, permissions, ownerUserId);
  const isMutationPending = roleMutation.isPending || removalMutation.isPending || muteMutation.isPending || ownershipMutation.isPending;
  const confirmMemberAction = () => {
    if (!pendingMemberAction) return;
    if (pendingMemberAction.action === "make-admin" || pendingMemberAction.action === "remove-admin") {
      roleMutation.mutate({ member: pendingMemberAction.member, action: pendingMemberAction.action, reason: demotionReason });
      return;
    }
    if (pendingMemberAction.action === "remove-member" || pendingMemberAction.action === "cancel-invitation") {
      removalMutation.mutate({ member: pendingMemberAction.member, reason: demotionReason });
      return;
    }
    if (pendingMemberAction.action === "transfer-ownership") {
      ownershipMutation.mutate(pendingMemberAction.member);
      return;
    }
    muteMutation.mutate({ member: pendingMemberAction.member, action: pendingMemberAction.action });
  };
  const memberActions = (member: GroupChatMember): readonly GroupChatMemberAction[] => {
    if (readOnly) return [];
    const actions: GroupChatMemberAction[] = [...roleActions(member)];
    const ownershipAction = getGroupChatMemberOwnershipAction(member, permissions, ownerUserId, groupStatus, currentUserRole);
    if (ownershipAction) actions.push(ownershipAction);
    const removal = removalAction(member);
    if (removal) actions.push(removal);
    const postingAction = getGroupChatMemberPostingAction(member, permissions, ownerUserId);
    if (postingAction) actions.push(postingAction);
    return actions;
  };
  const mutationError = roleMutation.isError || removalMutation.isError || muteMutation.isError || ownershipMutation.isError;
  return <div className="space-y-4">{feedback ? <p className={`rounded-xl border p-3 text-sm font-semibold ${mutationError ? "border-[#f3d5d1] bg-[#fff7f6] text-[#7a271a]" : "border-[#b7dfc7] bg-[#e8f6ee] text-[#1f6a58]"}`} role={mutationError ? "alert" : "status"}>{feedback}</p> : null}<label className="sr-only" htmlFor="live-group-member-search">Search members</label><input id="live-group-member-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search members" className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm outline-none focus:border-[#1f6a58]" /><section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#7f9d94]">Active members ({active.length})</h3><div className="space-y-2">{active.length === 0 ? <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">No active members match this search.</p> : active.map((member) => <MemberRow key={member.id} member={member} actions={memberActions(member)} menuOpen={openMemberMenuId === member.id} pendingAction={pendingMemberAction?.member.id === member.id ? pendingMemberAction.action : null} reason={demotionReason} disabled={isMutationPending} onToggleMenu={() => { setOpenMemberMenuId((current) => current === member.id ? null : member.id); setPendingMemberAction(null); setDemotionReason(""); setFeedback(null); }} onSelectAction={(action) => { setOpenMemberMenuId(member.id); setPendingMemberAction({ member, action }); setDemotionReason(""); setFeedback(null); }} onReasonChange={setDemotionReason} onConfirm={confirmMemberAction} onCancel={() => { setPendingMemberAction(null); setDemotionReason(""); }} />)}</div></section><section className="border-t border-[#e1ebe6] pt-4"><h3 className="text-xs font-bold uppercase tracking-wide text-[#7f9d94]">Pending invitations ({visiblePending.length})</h3>{visiblePending.length === 0 ? <p className="mt-2 text-sm text-[#52736a]">{permissions.can_view_pending_invitations === true ? "No pending invitations." : "Pending invitations are not available for your permissions."}</p> : <div className="space-y-2">{visiblePending.map((member) => <MemberRow key={member.id} member={member} actions={memberActions(member)} menuOpen={openMemberMenuId === member.id} pendingAction={pendingMemberAction?.member.id === member.id ? pendingMemberAction.action : null} reason={demotionReason} disabled={isMutationPending} onToggleMenu={() => { setOpenMemberMenuId((current) => current === member.id ? null : member.id); setDemotionReason(""); setFeedback(null); }} onSelectAction={(action) => { setOpenMemberMenuId(member.id); setPendingMemberAction({ member, action }); setDemotionReason(""); setFeedback(null); }} onReasonChange={setDemotionReason} onConfirm={confirmMemberAction} onCancel={() => { setPendingMemberAction(null); setDemotionReason(""); }} />)}</div>}</section>{excluded.length > 0 ? <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 text-xs text-[#52736a]">{excluded.length} member record{excluded.length === 1 ? "" : "s"} hidden because the membership status is not active or pending.</p> : null}</div>;
}

function Invite({ group, groupId, canInviteMembers }: { group: GroupChatDetails; groupId: string; canInviteMembers: boolean }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedLearners, setSelectedLearners] = useState<string[]>([]);
  const [selectedProviders, setSelectedProviders] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<"success" | "warning" | "error">("success");
  useEffect(() => { if (!feedback || feedbackTone === "error") return; const timeoutId = window.setTimeout(() => setFeedback(null), 4000); return () => window.clearTimeout(timeoutId); }, [feedback, feedbackTone]);
  const trainingId = group.context_type === "training" ? group.context_id : null;
  const learnersQuery = useQuery({ queryKey: ["group-chat", "invite-learners", groupId, trainingId, search], queryFn: ({ signal }) => listGroupChatLearners(trainingId!, { q: search, eligibleOnly: true, notInGroup: true, groupId, pageSize: 20, signal }), enabled: canInviteMembers && Boolean(trainingId), staleTime: 15000, retry: false });
  const providersQuery = useQuery({ queryKey: ["group-chat", "invite-providers", groupId, trainingId, search], queryFn: ({ signal }) => listGroupChatProviders(trainingId!, { q: search, signal }), enabled: canInviteMembers && Boolean(trainingId), staleTime: 15000, retry: false });
  const canReadCurrentGroupMembers = canInviteMembers && group.permissions.can_view_members === true;
  const currentMembersQuery = useQuery({ queryKey: inviteMemberKey(groupId), queryFn: ({ signal }) => listAllGroupChatMembers(groupId, signal), enabled: canReadCurrentGroupMembers, staleTime: 15000, retry: false });
  const learnersMutation = useMutation({ mutationFn: (userIds: string[]) => inviteEnrolledLearners(groupId, { user_ids: userIds }), retry: false, onMutate: () => setFeedback(null), onSuccess: async (result) => { setSelectedLearners([]); const message = formatGroupChatInvitationFeedback("learner", result); if (message) { setFeedbackTone(result.invited.length > 0 ? "success" : "warning"); setFeedback(message); } await queryClient.invalidateQueries({ queryKey: memberKey(groupId, "") }); }, onError: (error: Error) => { setFeedbackTone("error"); setFeedback(error.message); } });
  const currentGroupMembers = currentMembersQuery.data ?? [];
  const providers = currentMembersQuery.isPending || currentMembersQuery.isError ? [] : (providersQuery.data?.items ?? []).filter((provider) => !isGroupChatProviderUnavailableInCurrentGroup(provider.user_id, currentGroupMembers));
  const providerMutation = useMutation({ mutationFn: (userIds: string[]) => { const eligibleProviderIds = new Set(providers.map((provider) => provider.user_id)); if (userIds.some((userId) => !eligibleProviderIds.has(userId))) throw new Error("One or more selected Providers are no longer eligible for this Group Chat. Refresh the list and try again."); return inviteGroupMembers(groupId, userIds.map((userId) => { const provider = providers.find((item) => item.user_id === userId); return { user_id: userId, ...(provider?.name?.trim() ? { display_name: provider.name.trim() } : {}) }; })); }, retry: false, onMutate: () => setFeedback(null), onSuccess: async (result) => { setSelectedProviders([]); const message = formatGroupChatInvitationFeedback("Provider", result); if (message) { setFeedbackTone(result.invited.length > 0 ? "success" : "warning"); setFeedback(message); } await Promise.all([queryClient.invalidateQueries({ queryKey: memberKey(groupId, "") }), queryClient.invalidateQueries({ queryKey: inviteMemberKey(groupId) }), queryClient.invalidateQueries({ queryKey: groupKey(groupId) }), queryClient.invalidateQueries({ queryKey: ["group-chat", "invite-providers", groupId, trainingId] })]); }, onError: (error: Error) => { setFeedbackTone("error"); setFeedback(error.message); } });
  if (group.status?.trim().toLowerCase() === "closed") return <p className="rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-4 text-sm text-[#8b5e00]" role="status">This group is closed. It is read-only, so invitations are disabled.</p>;
  if (!canInviteMembers) return <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4 text-sm text-[#52736a]">You do not have permission to invite members to this Group Chat.</p>;
  if (!trainingId) return <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4 text-sm text-[#52736a]">Additional invitations are available only for Training groups.</p>;
  const learners = learnersQuery.data?.items ?? [];
  const occupiedSlots = (group.member_count ?? 0) + (group.pending_invitation_count ?? 0);
  const capacityReached = group.max_members !== null && occupiedSlots >= group.max_members;
  const availableSlots = group.max_members === null ? Number.POSITIVE_INFINITY : Math.max(0, group.max_members - occupiedSlots);
  const selectedTotal = selectedLearners.length + selectedProviders.length;
  const toggleLearner = (learner: GroupChatLearner) => { if (!learner.user_id || !learner.can_invite) return; setSelectedLearners((current) => current.includes(learner.user_id!) ? current.filter((id) => id !== learner.user_id) : selectedTotal < availableSlots ? [...current, learner.user_id!] : current); };
  const toggleProvider = (provider: GroupChatProvider) => { if (provider.is_me) return; setSelectedProviders((current) => current.includes(provider.user_id) ? current.filter((id) => id !== provider.user_id) : selectedTotal < availableSlots ? [...current, provider.user_id] : current); };
  return <div className="space-y-4"><div><h3 className="text-base font-bold text-[#16332b]">Invite eligible members</h3><p className="mt-1 text-sm text-[#52736a]">Only authorized enrolled learners and verified Providers are shown.</p>{group.max_members !== null ? <p className="mt-1 text-xs text-[#7f9d94]">Capacity: {occupiedSlots} of {group.max_members} occupied, including pending invitations.</p> : null}</div><SearchInput value={search} onChange={setSearch} placeholder="Search eligible members" />{feedback ? <p className={`sticky top-3 z-20 ml-auto w-fit max-w-md rounded-xl border p-3 text-sm font-semibold shadow-sm ${feedbackTone === "error" ? "border-[#f3d5d1] bg-[#fff7f6] text-[#7a271a]" : feedbackTone === "warning" ? "border-[#f1d8ad] bg-[#fffaf0] text-[#8b5e00]" : "border-[#b7dfc7] bg-[#e8f6ee] text-[#1f6a58]"}`} role={feedbackTone === "error" ? "alert" : "status"}>{feedback}</p> : null}{capacityReached ? <p className="rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-3 text-sm text-[#8b5e00]">The Group Chat has reached its member capacity.</p> : null}{learnersQuery.isError ? <Retry message={learnersQuery.error.message} onRetry={() => void learnersQuery.refetch()} /> : <section><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-bold text-[#16332b]">Enrolled learners</h4><button type="button" disabled={capacityReached || selectedLearners.length === 0 || learnersMutation.isPending} onClick={() => learnersMutation.mutate(selectedLearners)} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{learnersMutation.isPending ? "Inviting..." : `Invite selected (${selectedLearners.length})`}</button></div><div className="mt-2 space-y-2">{learners.length === 0 ? <p className="text-sm text-[#52736a]">No eligible learners found.</p> : learners.map((learner) => <label key={learner.enrolment_id} className="flex items-center gap-3 rounded-xl border border-[#e1ebe6] p-3"><input type="checkbox" checked={Boolean(learner.user_id && selectedLearners.includes(learner.user_id))} disabled={capacityReached || !learner.user_id || !learner.can_invite || (Boolean(learner.user_id) && !selectedLearners.includes(learner.user_id) && selectedTotal >= availableSlots) || learnersMutation.isPending} onChange={() => toggleLearner(learner)} className="h-4 w-4 accent-[#1f6a58]" /><span><span className="block text-sm font-semibold text-[#16332b]">{learner.name}</span><span className="block text-xs text-[#52736a]">{learner.enrolment_status || "Eligible enrollment"}</span></span></label>)}</div></section>}{providersQuery.isError ? <Retry message={providersQuery.error.message} onRetry={() => void providersQuery.refetch()} /> : currentMembersQuery.isError ? <Retry message={currentMembersQuery.error.message} onRetry={() => void currentMembersQuery.refetch()} /> : <section><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-bold text-[#16332b]">Verified Providers</h4><button type="button" disabled={capacityReached || selectedProviders.length === 0 || providerMutation.isPending} onClick={() => providerMutation.mutate(selectedProviders)} className="rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50">{providerMutation.isPending ? "Inviting..." : `Invite selected (${selectedProviders.length})`}</button></div><div className="mt-2 space-y-2">{canReadCurrentGroupMembers && currentMembersQuery.isPending ? <p className="text-sm text-[#52736a]">Checking current Group membership...</p> : providers.length === 0 ? <p className="text-sm text-[#52736a]">No additional verified Providers found.</p> : providers.filter((provider) => !provider.is_me).map((provider) => <label key={provider.user_id} className="flex items-center justify-between gap-3 rounded-xl border border-[#e1ebe6] p-3"><span className="flex items-center gap-3"><input type="checkbox" checked={selectedProviders.includes(provider.user_id)} disabled={capacityReached || (selectedTotal >= availableSlots && !selectedProviders.includes(provider.user_id)) || providerMutation.isPending} onChange={() => toggleProvider(provider)} className="h-4 w-4 accent-[#1f6a58]" /><span><span className="block text-sm font-semibold text-[#16332b]">{provider.name}</span><span className="block text-xs text-[#52736a]">{provider.registration_number || "Verified Provider"}</span></span></span></label>)}</div></section>}</div>;
}

function HistoryVisibilitySettings({ group, groupId, canChange }: { group: GroupChatDetails; groupId: string; canChange: boolean }) {
  const { t } = useTranslation("groupChatSpeech");
  const queryClient = useQueryClient();
  const [historyVisibility, setHistoryVisibility] = useState<GroupChatHistoryVisibility>(group.history_visibility ?? "from_join_date");
  const [historyVisibleFrom, setHistoryVisibleFrom] = useState(() => formatGroupChatHistoryLocalDateTime(group.history_visible_from));
  const [historyReason, setHistoryReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const savedHistoryVisibility = group.history_visibility ?? "from_join_date";
  const historyVisibleFromUtc = historyVisibility === "from_date" ? parseGroupChatHistoryLocalDateTime(historyVisibleFrom) : null;
  const historyValidationError = getGroupChatHistoryVisibilityValidationError({ visibility: historyVisibility, visibleFromUtc: historyVisibleFromUtc, reason: historyReason });
  const historyPrivacySafe = isPrivacySafeGroupChatHistoryVisibilityChange({ currentVisibility: savedHistoryVisibility, currentVisibleFromUtc: group.history_visible_from, nextVisibility: historyVisibility, nextVisibleFromUtc: historyVisibleFromUtc });
  const historyChanged = historyVisibility !== savedHistoryVisibility || (historyVisibility === "from_date" && historyVisibleFromUtc !== group.history_visible_from);
  const historyMutation = useMutation({ mutationFn: () => updateGroupSettings(groupId, { history_visibility: historyVisibility, history_visible_from: historyVisibleFromUtc, reason: historyReason.trim() || null }), retry: false, onSuccess: async () => { setFeedback(t("historyVisibility.updated")); setHistoryReason(""); await Promise.all([queryClient.invalidateQueries({ queryKey: groupKey(groupId) }), queryClient.invalidateQueries({ queryKey: groupsKey })]); }, onError: (error: Error) => setFeedback(error.message) });
  useEffect(() => { setHistoryVisibility(group.history_visibility ?? "from_join_date"); setHistoryVisibleFrom(formatGroupChatHistoryLocalDateTime(group.history_visible_from)); setHistoryReason(""); setFeedback(null); }, [group.id, group.history_visibility, group.history_visible_from]);
  const historyValidationMessage = historyValidationError === "visibility_invalid" ? t("historyVisibility.visibilityInvalid") : historyValidationError === "date_required" ? t("historyVisibility.dateRequired") : historyValidationError === "date_invalid" ? t("historyVisibility.dateInvalid") : historyValidationError === "reason_too_long" ? t("historyVisibility.reasonTooLong", { max: GROUP_CHAT_HISTORY_REASON_MAX_LENGTH }) : null;
  const historyPrivacyMessage = !historyPrivacySafe && historyChanged ? t("historyVisibility.privacyExpansionBlocked") : null;
  const saveDisabled = !canChange || !historyChanged || Boolean(historyValidationError) || Boolean(historyPrivacyMessage) || historyMutation.isPending;
  const saveHistoryVisibility = () => { if (saveDisabled) return; historyMutation.mutate(); };
  return <section className="rounded-xl border border-[#e1ebe6] p-4" aria-labelledby={`history-visibility-heading-${groupId}`}><h3 id={`history-visibility-heading-${groupId}`} className="text-base font-bold text-[#16332b]">{t("historyVisibility.title")}</h3><p className="mt-1 text-sm text-[#52736a]">{t("historyVisibility.description")}</p><fieldset disabled={!canChange || historyMutation.isPending} className="mt-3 space-y-2 text-sm text-[#16332b]"><legend className="sr-only">{t("historyVisibility.legend")}</legend><label className="flex items-start gap-2"><input type="radio" name={`history-visibility-${groupId}`} checked={historyVisibility === "from_join_date"} onChange={() => setHistoryVisibility("from_join_date")} /><span><span className="font-semibold">{t("historyVisibility.fromJoinDate")}</span><span className="block text-xs text-[#52736a]">{t("historyVisibility.fromJoinDateDescription")}</span></span></label><label className="flex items-start gap-2"><input type="radio" name={`history-visibility-${groupId}`} checked={historyVisibility === "full_history"} disabled={savedHistoryVisibility !== "full_history"} onChange={() => setHistoryVisibility("full_history")} /><span><span className="font-semibold">{t("historyVisibility.fullHistory")}</span><span className="block text-xs text-[#52736a]">{t("historyVisibility.fullHistoryDescription")}</span></span></label><label className="flex items-start gap-2"><input type="radio" name={`history-visibility-${groupId}`} checked={historyVisibility === "from_date"} onChange={() => setHistoryVisibility("from_date")} /><span className="font-semibold">{t("historyVisibility.fromDate")}</span></label>{historyVisibility === "from_date" ? <label className="ml-6 block text-xs font-semibold text-[#52736a]">{t("historyVisibility.earliestDate")}<input type="datetime-local" step="1" value={historyVisibleFrom} onChange={(event) => setHistoryVisibleFrom(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal text-[#16332b]" /></label> : null}</fieldset><label className="mt-3 block text-sm font-semibold text-[#16332b]">{t("historyVisibility.reason")}<textarea value={historyReason} maxLength={GROUP_CHAT_HISTORY_REASON_MAX_LENGTH} onChange={(event) => setHistoryReason(event.target.value)} disabled={!canChange || historyMutation.isPending} className="mt-1 min-h-20 w-full rounded-xl border border-[#d7e5df] p-3 text-sm font-normal" /><span className="mt-1 block text-xs font-normal text-[#7f9d94]">{historyReason.length}/{GROUP_CHAT_HISTORY_REASON_MAX_LENGTH} characters</span></label>{historyValidationMessage ? <p className="mt-2 text-xs font-semibold text-[#b42318]" role="alert">{historyValidationMessage}</p> : null}{historyPrivacyMessage ? <p className="mt-2 rounded-lg border border-[#f1d8ad] bg-[#fffaf0] p-3 text-xs text-[#8b5e00]" role="status">{historyPrivacyMessage}</p> : null}{!canChange ? <p className="mt-2 text-xs text-[#52736a]">{t("historyVisibility.permissionUnavailable")}</p> : null}<button type="button" disabled={saveDisabled} onClick={saveHistoryVisibility} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{historyMutation.isPending ? t("historyVisibility.saving") : t("historyVisibility.save")}</button>{feedback ? <p className="mt-2 text-xs font-semibold text-[#1f6a58]" role="status">{feedback}</p> : null}</section>;
}

function Settings({ group, groupId }: { group: GroupChatDetails; groupId: string }) {
  const { t } = useTranslation("groupChatSpeech");
  const queryClient = useQueryClient();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description || "");
  const [adminsOnlyPosting, setAdminsOnlyPosting] = useState<boolean | null>(group.admins_only_posting);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [closeConfirmation, setCloseConfirmation] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenConfirmation, setReopenConfirmation] = useState(false);
  const [replacementAvatarFile, setReplacementAvatarFile] = useState<File | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [nameValidationError, setNameValidationError] = useState<string | null>(null);
  const [nameValidationPending, setNameValidationPending] = useState(false);
  const detailsSectionRef = useRef<HTMLElement | null>(null);
  const replacementAvatarPreviewUrl = useGroupAvatarPreview(replacementAvatarFile);
  const groupIsClosed = group.status?.trim().toLowerCase() === "closed";
  const canEdit = canEditGroupChat(group);
  const canUpdatePosting = canUpdateGroupChatSettings(group);
  const canChangeHistory = canChangeGroupChatHistoryVisibility(group);
  const canClose = canCloseGroupChat(group);
  const canReopen = canReopenGroupChat(group);
  const detailsValidationError = validateGroupChatDetails(name, description);
  const detailsValidationMessage = detailsValidationError === "name_required" ? t("eventGroup.groupNameRequired") : detailsValidationError === "name_too_long" ? t("eventGroup.groupNameTooLong") : detailsValidationError === "description_too_long" ? t("eventGroup.groupDescriptionTooLong") : null;
  const refresh = async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: groupKey(groupId) }), queryClient.invalidateQueries({ queryKey: groupsKey })]); };
  const validateGroupName = async (fresh: boolean): Promise<boolean> => {
    const contextType = group.context_type?.trim().toLowerCase();
    const contextId = group.context_id?.trim();
    if (!contextType || !["training", "event"].includes(contextType)) return true;
    if (!contextId) {
      setNameValidationError(t("eventGroup.groupNameValidationUnavailable"));
      return false;
    }
    const candidateName = name;
    setNameValidationPending(true);
    setNameValidationError(null);
    try {
      const duplicate = contextType === "training"
        ? await hasDuplicateGroupChatNameAcrossPages(candidateName, (page) => queryClient.fetchQuery({
          queryKey: ["group-chat", "training-groups", contextId, "name-validation", GROUP_NAME_VALIDATION_PAGE_SIZE, page],
          queryFn: ({ signal }) => listTrainingGroupChats(contextId, { page, pageSize: GROUP_NAME_VALIDATION_PAGE_SIZE, signal }),
          staleTime: fresh ? 0 : 15000,
          retry: false,
        }), group.id)
        : await (async () => {
          const response = await queryClient.fetchQuery({
            queryKey: eventGroupQueryKeys.groups(contextId),
            queryFn: ({ signal }) => listEventGroupGroups(contextId, signal),
            staleTime: fresh ? 0 : 15000,
            retry: false,
          });
          if (response.items.length !== response.total) throw new Error("The authorized Event Group list was incomplete.");
          return hasDuplicateGroupChatName(response.items, candidateName, group.id);
        })();
      if (duplicate) {
        setNameValidationError(t("eventGroup.groupNameDuplicate"));
        return false;
      }
      return true;
    } catch {
      setNameValidationError(t("eventGroup.groupNameValidationUnavailable"));
      return false;
    } finally {
      setNameValidationPending(false);
    }
  };
  const detailsMutation = useMutation({ mutationFn: async () => { const changedFields = getGroupChatDetailsChangedFields({ currentName: name, previousName: group.name, currentDescription: description, previousDescription: group.description, avatarSelected: Boolean(replacementAvatarFile) }); const avatarUrl = replacementAvatarFile ? await uploadGroupAvatar(replacementAvatarFile) : undefined; await updateGroupDetails(groupId, { name: name.trim(), description: description.trim(), ...(avatarUrl ? { avatar_url: avatarUrl } : {}) }); return changedFields; }, retry: false, onSuccess: async (changedFields) => { setReplacementAvatarFile(null); setAvatarError(null); setFeedback(formatGroupChatDetailsUpdateMessage(changedFields)); scrollGroupDetailsToTop(detailsSectionRef.current); await refresh(); }, onError: (error: Error) => setFeedback(error.message) });
  const saveDetails = async () => { if (detailsMutation.isPending || nameValidationPending || detailsValidationError) return; if (!await validateGroupName(true)) return; detailsMutation.mutate(); };
  const settingsMutation = useMutation({ mutationFn: () => updateGroupSettings(groupId, { admins_only_posting: adminsOnlyPosting as boolean }), retry: false, onSuccess: async () => { setFeedback(adminsOnlyPosting ? "Settings updated: only Admins can send messages." : "Settings updated: all members can send messages."); scrollGroupDetailsToTop(detailsSectionRef.current); await refresh(); }, onError: (error: Error) => setFeedback(error.message) });
  const showHistorySetting = group.kind?.trim().toLowerCase() !== "care" && group.membership_status === "active" && (canChangeHistory || group.history_visibility !== null);
  const closeMutation = useMutation({ mutationFn: () => closeGroupChat(groupId), retry: false, onSuccess: async () => { setCloseConfirmation(false); setFeedback("Group closed. It is now read-only."); await refresh(); }, onError: (error: Error) => setFeedback(error.message) });
  const reopenMutation = useMutation({ mutationFn: (payload: { reason: string }) => reopenGroupChat(groupId, payload.reason), retry: false, onSuccess: async () => { setReopenConfirmation(false); setReopenReason(""); setFeedback("Group reopened successfully. Group details and permissions were refreshed."); await refresh(); }, onError: (error: Error) => setFeedback(error.message) });
  const reopenReasonError = getGroupChatReopenReasonError(reopenReason);
  const hasControls = canEdit || canUpdatePosting || canChangeHistory || canClose;
  if (groupIsClosed) return <div className="space-y-4"><div className="rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-4" role="status"><p className="text-base font-bold text-[#8b5e00]">This group is closed.</p><p className="mt-1 text-sm text-[#8b5e00]">The group is read-only. Editing, inviting, and posting are disabled.</p></div>{feedback ? <p className="rounded-xl border border-[#b7dfc7] bg-[#e8f6ee] p-3 text-sm font-semibold text-[#1f6a58]" role="status">{feedback}</p> : null}{canReopen ? <section className="rounded-xl border border-[#e1ebe6] p-4"><h3 className="text-base font-bold text-[#16332b]">Reopen Group</h3><p className="mt-1 text-sm text-[#52736a]">A closed Group is read-only. Enter a reason so the Backend can process this reopen request; refreshed permissions remain authoritative.</p><label className="mt-3 block text-sm font-semibold text-[#16332b]">Reason<textarea value={reopenReason} maxLength={255} onChange={(event) => { setReopenReason(event.target.value); setReopenConfirmation(false); }} disabled={reopenMutation.isPending} aria-invalid={Boolean(reopenReasonError)} className="mt-1 min-h-24 w-full rounded-xl border border-[#d7e5df] p-3 font-normal" /></label>{reopenReasonError ? <p className="mt-1 text-xs text-[#b42318]" role="alert">{reopenReasonError}</p> : null}{reopenConfirmation ? <div className="mt-3 rounded-lg border border-[#f1d8ad] bg-[#fffaf0] p-3 text-sm"><p className="font-semibold text-[#8b5e00]">Reopen this group?</p><p className="mt-1 text-[#8b5e00]">The Group state and permissions will be refreshed from the Backend after reopening.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={reopenMutation.isPending} onClick={() => { const payload = buildReopenGroupPayload(reopenReason); if (payload) reopenMutation.mutate(payload); }} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{reopenMutation.isPending ? "Reopening..." : "Confirm reopen"}</button><button type="button" disabled={reopenMutation.isPending} onClick={() => setReopenConfirmation(false)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#16332b]">Cancel</button></div></div> : <button type="button" disabled={Boolean(reopenReasonError) || reopenMutation.isPending} onClick={() => setReopenConfirmation(true)} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Reopen Group</button>}</section> : <p className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 text-sm text-[#52736a]">This group cannot be reopened by your current permissions.</p>}</div>;
  if (!hasControls) return <div className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4 text-sm text-[#52736a]">Group settings are not available for your current permissions.</div>;
  return <div className="space-y-4">{feedback ? <p className="rounded-xl border border-[#b7dfc7] bg-[#e8f6ee] p-3 text-sm font-semibold text-[#1f6a58]" role="status">{feedback}</p> : null}{canEdit ? <section ref={detailsSectionRef} className="rounded-xl border border-[#e1ebe6] p-4"><h3 id="group-details-heading" className="text-base font-bold text-[#16332b]">Group details</h3><label className="mt-3 block min-w-0 text-sm font-semibold text-[#16332b]">Name<input required value={name} maxLength={GROUP_CHAT_NAME_MAX_LENGTH} onChange={(event) => { setName(event.target.value); setNameValidationError(null); }} disabled={detailsMutation.isPending || nameValidationPending} aria-invalid={Boolean(detailsValidationError === "name_required" || detailsValidationError === "name_too_long" || nameValidationError)} className="mt-1 h-10 w-full min-w-0 max-w-full rounded-xl border border-[#d7e5df] px-3 font-normal" /><span className="mt-1 block text-xs font-normal text-[#7f9d94]">{countGroupChatCharacters(name)}/{GROUP_CHAT_NAME_MAX_LENGTH} characters</span>{detailsValidationError === "name_required" || detailsValidationError === "name_too_long" || nameValidationError ? <span className="mt-1 block text-xs font-semibold text-[#b42318]" role="alert">{detailsValidationMessage ?? nameValidationError}</span> : null}</label><label className="mt-3 block min-w-0 text-sm font-semibold text-[#16332b]">Description<textarea value={description} maxLength={GROUP_CHAT_DESCRIPTION_MAX_LENGTH} onChange={(event) => setDescription(event.target.value)} disabled={detailsMutation.isPending || nameValidationPending} aria-invalid={detailsValidationError === "description_too_long"} className="mt-1 min-h-24 w-full min-w-0 max-w-full resize-y rounded-xl border border-[#d7e5df] p-3 font-normal" /><span className="mt-1 block text-xs font-normal text-[#7f9d94]">{countGroupChatCharacters(description)}/{GROUP_CHAT_DESCRIPTION_MAX_LENGTH} characters</span>{detailsValidationError === "description_too_long" ? <span className="mt-1 block text-xs font-semibold text-[#b42318]" role="alert">{detailsValidationMessage}</span> : null}</label><GroupAvatarPicker name={group.name} currentUrl={group.avatar_url} previewUrl={replacementAvatarPreviewUrl} fileName={replacementAvatarFile?.name ?? null} error={avatarError} disabled={detailsMutation.isPending || nameValidationPending} onSelect={(file) => { if (file && !isSupportedGroupAvatarFile(file)) { setReplacementAvatarFile(null); setAvatarError("Select an image file for the Group Chat avatar."); return; } setAvatarError(null); setReplacementAvatarFile(file); }} onClear={() => { setReplacementAvatarFile(null); setAvatarError(null); }} /><button type="button" disabled={!name.trim() || Boolean(detailsValidationError) || Boolean(avatarError) || detailsMutation.isPending || nameValidationPending} onClick={() => void saveDetails()} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{detailsMutation.isPending ? "Saving..." : nameValidationPending ? "Checking..." : "Save details"}</button><p className="mt-2 text-xs text-[#7f9d94]">Training context and Group type cannot be changed here.</p></section> : null}{canUpdatePosting ? <section className="rounded-xl border border-[#e1ebe6] p-4"><h3 className="text-base font-bold text-[#16332b]">Messaging permissions</h3><fieldset disabled={settingsMutation.isPending || adminsOnlyPosting === null} className="mt-3 space-y-2 text-sm text-[#16332b]"><legend className="sr-only">Who can send messages</legend><label className="flex items-center gap-2"><input type="radio" name={`posting-permission-${groupId}`} checked={adminsOnlyPosting === true} onChange={() => setAdminsOnlyPosting(true)} /> Only Admins can send messages</label><label className="flex items-center gap-2"><input type="radio" name={`posting-permission-${groupId}`} checked={adminsOnlyPosting === false} onChange={() => setAdminsOnlyPosting(false)} /> All Members can send messages</label></fieldset><button type="button" disabled={adminsOnlyPosting === null || settingsMutation.isPending} onClick={() => settingsMutation.mutate()} className="mt-3 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{settingsMutation.isPending ? "Saving..." : "Save permissions"}</button></section> : null}{showHistorySetting ? <HistoryVisibilitySettings group={group} groupId={groupId} canChange={canChangeHistory} /> : null}{canClose ? <section className="rounded-xl border border-[#efc4bd] bg-[#fff7f6] p-4" aria-labelledby="group-management-heading"><h3 id="group-management-heading" className="text-base font-bold text-[#16332b]">Group Management</h3><p className="mt-1 text-sm text-[#7a271a]">Closing this group makes it read-only and starts the retention period.</p>{closeConfirmation ? <div className="mt-3 rounded-lg border border-[#efc4bd] bg-white p-3 text-sm"><p className="font-semibold text-[#16332b]">Close this group?</p><p className="mt-1 text-[#52736a]">Closing this group makes it read-only and starts the retention period. Members will no longer be able to send messages.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={closeMutation.isPending} onClick={() => closeMutation.mutate()} className="rounded-full bg-[#b54708] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{closeMutation.isPending ? "Closing..." : "Close Group"}</button><button type="button" disabled={closeMutation.isPending} onClick={() => setCloseConfirmation(false)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#16332b]">Cancel</button></div></div> : <button type="button" onClick={() => setCloseConfirmation(true)} className="mt-3 rounded-full border border-[#b54708] px-4 py-2 text-sm font-semibold text-[#b54708]">Close Group</button>}</section> : null}</div>;
}

function GroupPreferenceActions({ group, groupId, userScope }: { group: GroupChatDetails; groupId: string; userScope: string }) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const preferenceMutation = useMutation({
    mutationFn: (next: { muted: boolean; pinned: boolean }) => updateGroupPreferences(groupId, next),
    retry: false,
    onSuccess: async (updated) => {
      queryClient.setQueryData(groupKey(groupId, userScope), updated);
      queryClient.setQueriesData<GroupChatListResponse>({ queryKey: groupsKey }, (current) => current ? { ...current, items: current.items.map((item) => item.id === updated.id ? { ...item, muted: updated.muted, pinned: updated.pinned, is_archived: updated.is_archived } : item) } : current);
      await queryClient.invalidateQueries({ queryKey: groupsKey });
      setFeedback("Group preferences updated.");
    },
    onError: (error: Error) => setFeedback(error.message),
  });
  const isProgramGroup = group.kind?.trim().toLowerCase() === "program";
  const groupIsReadOnly = isGroupChatReadOnly(group);
  const stateKnown = typeof group.muted === "boolean" && typeof group.pinned === "boolean";
  if (!isProgramGroup || groupIsReadOnly) return null;
  return <div className="flex flex-wrap items-center gap-1" aria-label="Personal group preferences">
    <span className="mr-0.5 text-[11px] font-semibold text-[#52736a]">For you</span>
    <button type="button" disabled={!stateKnown || preferenceMutation.isPending} onClick={() => preferenceMutation.mutate({ muted: !group.muted, pinned: group.pinned === true })} className="rounded-full border border-[#d7e5df] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1f6a58] hover:bg-[#e8f6ee] disabled:cursor-not-allowed disabled:opacity-50">{group.muted ? "Unmute Group" : "Mute Group"}</button>
    <button type="button" disabled={!stateKnown || preferenceMutation.isPending} onClick={() => preferenceMutation.mutate({ muted: group.muted === true, pinned: !group.pinned })} className="rounded-full border border-[#d7e5df] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1f6a58] hover:bg-[#e8f6ee] disabled:cursor-not-allowed disabled:opacity-50">{group.pinned ? "Unpin Group" : "Pin Group"}</button>
    {preferenceMutation.isPending ? <span className="text-xs text-[#52736a]" role="status">Saving...</span> : feedback ? <span className="text-xs text-[#52736a]" role="status">{feedback}</span> : null}
  </div>;
}

function PersonalMembershipActions({ group, groupId, userScope, tenantScope, onLeave }: { group: GroupChatDetails; groupId: string; userScope: string; tenantScope: string; onLeave: () => void }) {
  const queryClient = useQueryClient();
  const [confirmation, setConfirmation] = useState<"leave" | "withdraw" | null>(null);
  const isProgramGroup = group.kind?.trim().toLowerCase() === "program";
  const isTrainingGroup = isProgramGroup && group.context_type?.trim().toLowerCase() === "training";
  const groupIsReadOnly = isGroupChatReadOnly(group);
  const canLeave = !groupIsReadOnly && group.permissions.can_leave === true;
  const canWithdrawConsent = !groupIsReadOnly && group.permissions.can_withdraw_consent === true;
  const leaveAction = getGroupChatLeaveAction({ myRole: group.my_role, ownerUserId: group.owner_user_id, currentUserId: userScope, canLeave });
  const leaveMutation = useMutation({
    mutationFn: () => leaveGroupChat(groupId),
    retry: false,
    onSuccess: async () => {
      setConfirmation(null);
      await clearPrivateGroupState();
      onLeave();
    },
  });
  const withdrawMutation = useMutation({
    mutationFn: () => withdrawGroupChatConsent(groupId),
    retry: false,
    onSuccess: async () => {
      setConfirmation(null);
      await clearPrivateGroupState();
      onLeave();
    },
  });
  const pending = leaveMutation.isPending || withdrawMutation.isPending;
  const leaveErrorMessage = leaveMutation.error instanceof GroupChatApiError && leaveMutation.error.status === 409 ? "Transfer group ownership before leaving." : leaveMutation.error?.message;
  const errorMessage = leaveErrorMessage ?? withdrawMutation.error?.message;

  async function clearPrivateGroupState() {
    await Promise.all([
      queryClient.cancelQueries({ queryKey: groupKey(groupId, userScope) }),
      queryClient.cancelQueries({ queryKey: ["group-chat", "messages", groupId] }),
      queryClient.cancelQueries({ queryKey: groupChatReadStatusQueryKey(groupId, userScope, tenantScope) }),
      queryClient.cancelQueries({ queryKey: ["group-chat", "reactions", groupId] }),
      queryClient.cancelQueries({ queryKey: ["group-chat", "pinned", groupId] }),
      queryClient.cancelQueries({ queryKey: ["group-chat", "members", groupId] }),
      queryClient.cancelQueries({ queryKey: ["group-chat", "current-member", groupId] }),
    ]);
    queryClient.removeQueries({ queryKey: groupKey(groupId, userScope) });
    queryClient.removeQueries({ queryKey: ["group-chat", "messages", groupId] });
    queryClient.removeQueries({ queryKey: groupChatReadStatusQueryKey(groupId, userScope, tenantScope) });
    queryClient.removeQueries({ queryKey: ["group-chat", "reactions", groupId] });
    queryClient.removeQueries({ queryKey: ["group-chat", "pinned", groupId] });
    queryClient.removeQueries({ queryKey: ["group-chat", "members", groupId] });
    queryClient.removeQueries({ queryKey: ["group-chat", "current-member", groupId] });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: groupsKey }),
      queryClient.invalidateQueries({ queryKey: ["group-chat", "invitations"] }),
      queryClient.invalidateQueries({ queryKey: ["group-chat", "consents", userScope] }),
    ]);
  }

  if (leaveAction === "hidden" && !isProgramGroup) return null;
  return <section className="rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-4" aria-labelledby="personal-membership-heading">
    <h3 id="personal-membership-heading" className="text-base font-bold text-[#16332b]">Your membership</h3>
    <p className="mt-1 text-sm text-[#52736a]">These actions affect only your access to this Group Chat.</p>
    <GroupOwnershipTransferGuidance groupId={groupId} role={group.my_role} canTransferOwnership={group.permissions.can_transfer_ownership} />
    {errorMessage ? <p className="mt-3 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#7a271a]" role="alert">{errorMessage}</p> : null}
    <div className="mt-3 flex flex-wrap gap-2">
      {leaveAction !== "hidden" ? <button type="button" disabled={pending || leaveAction !== "enabled"} onClick={() => setConfirmation("leave")} className="rounded-full border border-[#b54708] px-3 py-1.5 text-xs font-semibold text-[#b54708] disabled:cursor-not-allowed disabled:opacity-50">Leave Group</button> : null}
      {leaveAction === "disabled-owner" ? <p className="basis-full text-sm text-[#8b5e00]">Transfer group ownership to another eligible provider before you can leave this group.</p> : null}
      {isTrainingGroup && canWithdrawConsent ? <button type="button" disabled={pending} onClick={() => setConfirmation("withdraw")} className="rounded-full border border-[#7a271a] px-3 py-1.5 text-xs font-semibold text-[#7a271a] disabled:opacity-50">Withdraw consent</button> : null}
    </div>
    {confirmation ? <div className="mt-3 rounded-lg border border-[#f1d8ad] bg-[#fffaf0] p-3 text-sm" role="alertdialog" aria-label={confirmation === "leave" ? "Confirm leaving group" : "Confirm withdrawing consent"}>
      <p className="font-semibold text-[#8b5e00]">{confirmation === "leave" ? "Leave this Group Chat?" : "Withdraw Group Chat consent?"}</p>
      <p className="mt-1 text-[#8b5e00]">{confirmation === "leave" ? "You will lose access to this group. Group Owners must transfer ownership before leaving." : "Withdrawal takes effect immediately, ends your access to this group, and keeps the consent record with its withdrawal time."}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => confirmation === "leave" ? leaveMutation.mutate() : withdrawMutation.mutate()} className="rounded-full bg-[#b54708] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{pending ? "Updating..." : confirmation === "leave" ? "Confirm leave" : "Confirm withdrawal"}</button>
        <button type="button" disabled={pending} onClick={() => setConfirmation(null)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#16332b]">Cancel</button>
      </div>
    </div> : null}
  </section>;
}

export default function GroupChatWorkspace({ groupId, enterpriseAdminAuthorized, onClose, onGroupRemoved, onOpenAudit, onOpenSecureReview, onOpenSubmittedReports, onLayoutModeChange }: Props) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userScope = user?.userId ?? user?.id ?? "";
  const tenantScope = user?.membership?.tenantSlug ?? user?.membership?.tenantName ?? "";
  const openSubmittedReports = useCallback((reportId?: string) => {
    if (onOpenSubmittedReports) {
      onOpenSubmittedReports(reportId);
      return;
    }
    const destination = new URL(window.location.href);
    destination.searchParams.set("tab", "groups");
    destination.searchParams.set("mode", "submitted-reports");
    if (reportId?.trim()) destination.searchParams.set("submittedReportId", reportId.trim());
    window.location.assign(destination.toString());
  }, [onOpenSubmittedReports]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [conversationEntryKey, setConversationEntryKey] = useState(0);
  const [readStatusRefreshKey, setReadStatusRefreshKey] = useState(0);
  const [reconnectRefreshKey, setReconnectRefreshKey] = useState(0);
  const [readThroughState, setReadThroughState] = useState<{ groupId: string; userScope: string; tenantScope: string; messageId: string | null }>({ groupId: "", userScope: "", tenantScope: "", messageId: null });
  const [membershipSuspendedAt, setMembershipSuspendedAt] = useState<number | null>(null);
  const [lifecycleRefreshPending, setLifecycleRefreshPending] = useState(false);
  const lifecycleFetchObservedRef = useRef(false);
  const [membershipRevalidationError, setMembershipRevalidationError] = useState<string | null>(null);
  const removalVerificationKeyRef = useRef<string | null>(null);
  const removalGroupNameRef = useRef<string | null>(null);
  const removalHandledRef = useRef(false);
  const removalCompletedRef = useRef(false);
  const listedGroup = queryClient.getQueriesData<GroupChatListResponse>({ queryKey: ["group-chat", "groups", userScope, tenantScope] }).map(([, data]) => data?.items ?? []).flat().find((candidate) => candidate.id === groupId) ?? null;
  const withdrawnGroupFromList = listedGroup && isGroupChatConsentWithdrawnWithoutHistory(listedGroup) ? listedGroup : null;
  const listedHistoricalGroup = listedGroup?.membership_status === "left" || listedGroup?.consent_status === "withdrawn";
  const listedPrivateHistoryUnavailable = listedGroup?.history_access === "none" || (listedGroup?.consent_status === "withdrawn" && listedGroup.history_access === null);
  const query = useQuery({ queryKey: groupKey(groupId, userScope), queryFn: ({ signal }) => getGroupChat(groupId, signal), enabled: Boolean(userScope) && !withdrawnGroupFromList, staleTime: listedHistoricalGroup ? 0 : 15000, refetchOnMount: listedHistoricalGroup ? "always" : true, retry: false });
  const currentMemberQuery = useQuery({ queryKey: currentMemberKey(groupId, userScope), queryFn: ({ signal }) => listAllGroupChatMembers(groupId, signal), enabled: Boolean(userScope) && !withdrawnGroupFromList && query.data?.permissions.can_view_members === true, staleTime: 15000, retry: false });
  const postingRefreshQuery = useQuery({ queryKey: groupChatPostingRefreshQueryKey(groupId, userScope, tenantScope), queryFn: async () => false, enabled: Boolean(userScope), initialData: false, staleTime: Infinity, gcTime: Infinity, retry: false });
  const membershipRemovalRefreshQuery = useQuery({ queryKey: groupChatMembershipRemovalRefreshQueryKey(groupId, userScope, tenantScope), queryFn: async () => false, enabled: Boolean(userScope), initialData: false, staleTime: Infinity, gcTime: Infinity, retry: false });
  const currentMember = currentMemberQuery.data?.find((member) => member.is_current_user);
  useEffect(() => {
    if (membershipSuspendedAt !== null || currentMemberQuery.isFetching || !currentMemberQuery.isError) return;
    const error = currentMemberQuery.error;
    if (!(error instanceof GroupChatApiError) || !shouldTreatGroupChatMembershipDenialAsRemoval(query.data, error.status)) return;
    // A reconnect can miss member_removed. A confirmed membership endpoint
    // denial is the authoritative equivalent and must enter the same private
    // content suspension path without waiting for another UI interaction.
    removalHandledRef.current = true;
    removalCompletedRef.current = false;
    removalVerificationKeyRef.current = `${groupId}:${tenantScope}:${userScope}`;
    removalGroupNameRef.current = query.data?.name?.trim() || null;
    setMembershipRevalidationError(null);
    setMembershipSuspendedAt(Date.now());
  }, [currentMemberQuery.error, currentMemberQuery.isError, currentMemberQuery.isFetching, groupId, membershipSuspendedAt, query.data?.membership_status, query.data?.consent_status, query.data?.name, tenantScope, userScope]);
  const handleGroupRead = useCallback((event: GroupChatNormalizedReadEvent) => {
    setReadThroughState({ groupId, userScope, tenantScope, messageId: event.readThroughMessageId ?? null });
    setReadStatusRefreshKey((current) => current + 1);
  }, [groupId, tenantScope, userScope]);
  const handleGroupLifecycleEvent = useCallback((_event: GroupChatLifecycleEvent) => {
    // Keep the room alive while REST confirms closure or reopening; only authoritative details restore posting.
    setLifecycleRefreshPending(true);
  }, []);
  const readThroughMessageId = readThroughState.groupId === groupId && readThroughState.userScope === userScope && readThroughState.tenantScope === tenantScope ? readThroughState.messageId : null;
  const clearPrivateGroupQueries = useCallback(async (removeAccessQueries = false) => {
    const privateQueryKeys: (readonly unknown[])[] = [
      ["group-chat", "messages", groupId],
      groupChatReadStatusQueryKey(groupId, userScope, tenantScope),
      ["group-chat", "reactions", groupId],
      ["group-chat", "pinned", groupId],
      ["group-chat", "members", groupId],
      ["group-chat", "files", groupId],
      ["group-chat", "search", groupId],
      ["group-chat", "member-role-roster", groupId],
      ["group-chat", "invite-members", groupId],
      ["group-chat", "invite-learners", groupId],
      ["group-chat", "invite-providers", groupId],
    ];
    if (removeAccessQueries) {
      privateQueryKeys.push(groupKey(groupId, userScope), currentMemberKey(groupId, userScope));
    }
    await Promise.all(privateQueryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
    privateQueryKeys.forEach((queryKey) => queryClient.removeQueries({ queryKey }));
  }, [groupId, queryClient, tenantScope, userScope]);
  useEffect(() => {
    if (!withdrawnGroupFromList) return;
    void clearPrivateGroupQueries(true);
  }, [clearPrivateGroupQueries, withdrawnGroupFromList]);
  const privateHistoryAvailable = query.data ? canReadGroupChatPrivateHistory(query.data) && !listedPrivateHistoryUnavailable && !(listedHistoricalGroup && query.isFetching) : false;
  useEffect(() => {
    if (!query.data || privateHistoryAvailable) return;
    void clearPrivateGroupQueries();
  }, [clearPrivateGroupQueries, privateHistoryAvailable, query.data]);
  const handleMembershipEvent = useCallback((event: GroupChatMembershipEvent) => {
    if (!isGroupChatCurrentUserRemoval(event, userScope) || removalHandledRef.current) return;
    removalHandledRef.current = true;
    removalCompletedRef.current = false;
    removalVerificationKeyRef.current = `${groupId}:${tenantScope}:${userScope}`;
    removalGroupNameRef.current = query.data?.name?.trim() || null;
    setMembershipRevalidationError(null);
    setDetailsOpen(false);
    setMembershipSuspendedAt(Date.now());
    void clearPrivateGroupQueries();
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: currentMemberKey(groupId, userScope) }),
      queryClient.invalidateQueries({ queryKey: groupKey(groupId, userScope) }),
      queryClient.invalidateQueries({ queryKey: ["group-chat", "groups", userScope] }),
    ]);
  }, [clearPrivateGroupQueries, groupId, query.data?.name, queryClient, tenantScope, userScope]);
  useEffect(() => {
    if (membershipRemovalRefreshQuery.data !== true) return;
    queryClient.setQueryData(groupChatMembershipRemovalRefreshQueryKey(groupId, userScope, tenantScope), false);
    handleMembershipEvent({ event: "member_removed", conversation_type: "group", conversation_id: groupId, user_id: userScope });
  }, [groupId, handleMembershipEvent, membershipRemovalRefreshQuery.data, queryClient, tenantScope, userScope]);
  const handleReconnectReadStatusRefresh = useCallback(() => setReadStatusRefreshKey((current) => current + 1), []);
  const handleReconnectReadState = useCallback(() => setReconnectRefreshKey((current) => current + 1), []);
  useGroupChatRealtimeSubscription({ groupId, userScope, tenantScope, groupStatus: query.data?.status ?? null, detailsReady: query.isSuccess && !withdrawnGroupFromList, membershipAuthorized: !withdrawnGroupFromList && membershipSuspendedAt === null && currentMemberQuery.isSuccess && currentMember?.membership_status.trim().toLowerCase() === "active", onGroupRead: handleGroupRead, onReadStatusRefresh: handleReconnectReadStatusRefresh, onReconnectReadState: handleReconnectReadState, onGroupMembershipEvent: handleMembershipEvent, onGroupLifecycleEvent: handleGroupLifecycleEvent });

  useEffect(() => {
    removalVerificationKeyRef.current = null;
    removalGroupNameRef.current = null;
    removalHandledRef.current = false;
    removalCompletedRef.current = false;
    setMembershipRevalidationError(null);
    setMembershipSuspendedAt(null);
    setLifecycleRefreshPending(false);
    lifecycleFetchObservedRef.current = false;
  }, [groupId, tenantScope, userScope]);

  useEffect(() => {
    const permissionRefreshing = postingRefreshQuery.data === true || query.isRefetching || currentMemberQuery.isRefetching;
    if (!lifecycleRefreshPending) {
      if (permissionRefreshing) {
        lifecycleFetchObservedRef.current = true;
        setLifecycleRefreshPending(true);
      } else {
        lifecycleFetchObservedRef.current = false;
      }
      return;
    }
    if (permissionRefreshing) {
      lifecycleFetchObservedRef.current = true;
      return;
    }
    if (lifecycleFetchObservedRef.current && query.isSuccess && !currentMemberQuery.isError) {
      lifecycleFetchObservedRef.current = false;
      setLifecycleRefreshPending(false);
    }
  }, [currentMemberQuery.isError, currentMemberQuery.isRefetching, lifecycleRefreshPending, postingRefreshQuery.data, query.isRefetching, query.isSuccess]);

  useEffect(() => {
    if (membershipSuspendedAt === null || removalVerificationKeyRef.current !== `${groupId}:${tenantScope}:${userScope}` || currentMemberQuery.isFetching) return;
    if (currentMemberQuery.isError) {
      const error = currentMemberQuery.error;
      if (error instanceof GroupChatApiError && shouldTreatGroupChatMembershipDenialAsRemoval(query.data, error.status)) {
        if (removalCompletedRef.current) return;
        removalCompletedRef.current = true;
        void clearPrivateGroupQueries(true).then(() => {
          if (removalVerificationKeyRef.current !== `${groupId}:${tenantScope}:${userScope}`) return;
          onGroupRemoved?.(buildGroupChatRemovalNotice(removalGroupNameRef.current ?? query.data?.name ?? ""));
          onClose?.();
        });
      } else {
        setMembershipRevalidationError("We couldn't confirm your Group membership. Private Group access remains paused. Try the membership check again.");
      }
      return;
    }
    if (!currentMemberQuery.isSuccess) return;
    if (currentMemberQuery.dataUpdatedAt < membershipSuspendedAt) return;
    const refreshedMember = currentMemberQuery.data.find((member) => member.is_current_user);
    if (refreshedMember?.membership_status.trim().toLowerCase() !== "active") {
      if (removalCompletedRef.current) return;
      removalCompletedRef.current = true;
      void clearPrivateGroupQueries(true).then(() => {
        if (removalVerificationKeyRef.current !== `${groupId}:${tenantScope}:${userScope}`) return;
        onGroupRemoved?.(buildGroupChatRemovalNotice(removalGroupNameRef.current ?? query.data?.name ?? ""));
        onClose?.();
      });
      return;
    }
    removalHandledRef.current = false;
    removalVerificationKeyRef.current = null;
    removalGroupNameRef.current = null;
    setMembershipRevalidationError(null);
    setMembershipSuspendedAt(null);
  }, [clearPrivateGroupQueries, currentMemberQuery.data, currentMemberQuery.dataUpdatedAt, currentMemberQuery.error, currentMemberQuery.isError, currentMemberQuery.isFetching, currentMemberQuery.isSuccess, groupId, membershipSuspendedAt, onClose, onGroupRemoved, query.data?.name, tenantScope, userScope]);

  const enterConversation = useCallback(() => {
    onLayoutModeChange?.("conversation");
    setDetailsOpen(false);
    setConversationEntryKey((current) => current + 1);
  }, [onLayoutModeChange]);

  useEffect(() => {
    if (!detailsOpen) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") enterConversation();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [detailsOpen, enterConversation]);

  useEffect(() => {
    setDetailsOpen(false);
  }, [groupId]);

  useEffect(() => {
    onLayoutModeChange?.(detailsOpen ? "management" : "conversation");
  }, [detailsOpen, onLayoutModeChange]);

  if (query.isPending && !withdrawnGroupFromList) return <section className="flex min-h-0 flex-1 items-center rounded-2xl border border-[#e1ebe6] bg-white p-4 text-sm text-[#52736a]">Loading Group Chat details...</section>;
  if (query.isError && !withdrawnGroupFromList) return <Retry message={query.error.message} onRetry={() => void query.refetch()} />;
  const group = withdrawnGroupFromList ? { ...withdrawnGroupFromList, training_title: null, owner: null } : query.data;
  if (!group) return <section className="flex min-h-0 flex-1 items-center rounded-2xl border border-[#e1ebe6] bg-white p-4 text-sm text-[#52736a]">Group details are unavailable.</section>;
  if (withdrawnGroupFromList) return <section className="flex min-h-0 flex-1 flex-col gap-3 rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-base font-bold text-[#06201c]">{group.name}</h2><p className="mt-0.5 text-xs text-[#52736a]">Consent Withdrawn</p></div>{onClose ? <button type="button" aria-label="Close group view" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#b7dfc7] bg-[#e8f6ee] text-[#1f6a58]">×</button> : null}</div><GroupHistoryAccessNotice group={withdrawnGroupFromList} /></section>;
  const groupIsClosed = group.status?.trim().toLowerCase() === "closed";
  const groupMembershipLabel = getGroupChatMembershipStatusLabel(group);
  const groupIsReadOnly = isGroupChatReadOnly(group);
  const canViewMembers = group.permissions.can_view_members === true;
  const canInviteMembers = !groupIsReadOnly && group.status?.trim().toLowerCase() !== "closed" && group.permissions.can_invite === true;
  const ownerResolution = resolveGroupChatOwnerDisplay({ members: currentMemberQuery.data ?? [], authoritativeOwner: group.owner, ownerUserId: group.owner_user_id, ownerName: group.owner_name, currentUserId: userScope });
  const ownerRosterState: OwnerRosterState = !canViewMembers ? "unavailable" : currentMemberQuery.isPending ? "loading" : currentMemberQuery.isError ? currentMemberQuery.error instanceof GroupChatApiError && currentMemberQuery.error.code === "malformed_member_response" ? "malformed" : "error" : "loaded";
  const navigateToLoadedMessage = (messageId: string) => {
    if (!isLoadedGroupMessage(messageId)) return;
    onLayoutModeChange?.("conversation");
    setDetailsOpen(false);
    window.setTimeout(() => {
      const element = Array.from(document.querySelectorAll<HTMLElement>("[data-group-message-id]")).find((candidate) => candidate.dataset.groupMessageId === messageId);
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };
  const conversationClass = detailsOpen ? "hidden" : "flex";
  const workspaceClass = detailsOpen
    ? "relative flex flex-col rounded-2xl border border-[#e1ebe6] bg-white shadow-sm"
    : "relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white p-1.5 shadow-sm sm:p-2 [@media(max-height:800px)]:p-1";
  return <section className={workspaceClass}>
    <div className={`${conversationClass} h-full min-h-0 flex-1 flex-col`} aria-hidden={detailsOpen}>
      <div className="flex shrink-0 items-center justify-between gap-2 [@media(min-height:801px)]:gap-3">
        <button type="button" onClick={() => setDetailsOpen(true)} aria-label={`Open group details for ${group.name}`} className="flex min-w-0 items-center gap-3 rounded-xl text-left hover:bg-[#f9fcfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2">
          <GroupAvatarDisplay name={group.name} url={group.avatar_url} size="medium" />
          <span className="min-w-0">
            <span className="block truncate text-base font-bold text-[#06201c]">{group.name}</span>
            <span className="mt-0.5 block text-xs text-[#52736a]">{group.member_count ?? "—"} members</span>
          </span>
        </button>
        <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-1.5">
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${groupIsClosed || groupMembershipLabel ? "bg-[#fff3d6] text-[#8b5e00]" : "bg-[#e8f6ee] text-[#1f6a58]"}`}>{groupMembershipLabel ?? (groupIsClosed ? "Closed" : group.status || "Active")}</span>
          {membershipSuspendedAt === null ? <GroupPreferenceActions key={`${groupId}:${userScope}`} group={group} groupId={groupId} userScope={userScope} /> : null}
          {onClose ? <button type="button" aria-label="Close group view" title="Close conversation" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#b7dfc7] bg-[#e8f6ee] text-[#1f6a58] shadow-sm transition-colors hover:bg-[#d7efe1] hover:text-[#16332b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m7 7 10 10M17 7 7 17" /></svg>
          </button> : null}
        </div>
      </div>
      <div className="mt-1 min-h-0 flex-1 flex flex-col [@media(min-height:801px)]:mt-2">
        {membershipSuspendedAt !== null ? <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-[#f1d8ad] bg-[#fffaf0] p-5 text-center text-sm text-[#8b5e00]" role={membershipRevalidationError ? "alert" : "status"}><p>{membershipRevalidationError ?? "Group membership changed. Access is being revalidated before private messages can be shown."}</p>{membershipRevalidationError ? <button type="button" onClick={() => { setMembershipRevalidationError(null); void currentMemberQuery.refetch(); }} className="ml-2 font-semibold underline">Try again</button> : null}</div> : !privateHistoryAvailable ? <GroupHistoryAccessNotice group={group} /> : <GroupChatMessages key={`${group.id}:${userScope}:${tenantScope}`} groupId={group.id} userScope={userScope} tenantScope={tenantScope} groupStatus={group.status} groupKind={group.kind} memberDirectory={canViewMembers ? currentMemberQuery.data ?? [] : []} canPost={group.permissions.can_post} postingMuted={currentMember?.posting_muted ?? null} canHideMessages={group.permissions.can_hide_messages} canPinMessages={group.permissions.can_pin_messages} canReport={group.permissions.can_report} readOnly={groupIsReadOnly} currentMemberKind={currentMember?.member_kind ?? null} currentMemberStatus={currentMember?.membership_status ?? null} lifecycleRefreshPending={lifecycleRefreshPending} readStatusRefreshKey={readStatusRefreshKey} reconnectRefreshKey={reconnectRefreshKey} readThroughMessageId={readThroughMessageId} conversationEntryKey={conversationEntryKey} onOpenSubmittedReports={openSubmittedReports} />}
      </div>
    </div>
    {detailsOpen ? <GroupDetailsPanel key={groupId} group={group} groupId={groupId} userScope={userScope} tenantScope={tenantScope} canViewMembers={canViewMembers} canInviteMembers={canInviteMembers} privateHistoryAvailable={privateHistoryAvailable} enterpriseAdminAuthorized={enterpriseAdminAuthorized} ownerResolution={ownerResolution} ownerRosterState={ownerRosterState} onClose={enterConversation} onLeave={() => { onLayoutModeChange?.("conversation"); setDetailsOpen(false); onClose?.(); }} onNavigateToLoadedMessage={navigateToLoadedMessage} onOpenAudit={onOpenAudit} onOpenSecureReview={onOpenSecureReview} onOpenSubmittedReports={openSubmittedReports} /> : null}
  </section>;
}
function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="block"><span className="sr-only">{placeholder}</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm outline-none focus:border-[#1f6a58]" /></label>;
}
