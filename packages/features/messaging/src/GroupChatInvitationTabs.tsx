"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@ihp/auth";
import { useQuery } from "@tanstack/react-query";
import { getGroupChatInvitation, listGroupChatInvitations, listGroupChatSentInvitations } from "./group-chat/group-chat.service";
import type { GroupChatInvitation, GroupChatSentInvitation, GroupChatSentInvitationStatus } from "./group-chat/group-chat.types";
import { InvitationDetails, InvitationListItem } from "./GroupChatInvitations";
import { groupChatInvitationQueryKey } from "./GroupChatNotificationSync";
import { formatGroupChatInvitationReceivedAt, formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import { groupChatSentInvitationQueryKey, resolveGroupChatInvitationSelection, type GroupChatSentInvitationStatusFilter } from "./group-chat-invitation-navigation";
import { isValidGroupChatUuid } from "./group-chat-models";
import { buildGroupChatNavigationUrl } from "./enterprise-messaging-navigation";

type Props = { onAccepted: (groupId: string) => void; userScope?: string; tenantScope?: string; initialInvitationId?: string; initialGroupId?: string; initialInvitationTab?: InvitationTab; initialSentStatus?: string; initialSentGroupId?: string; initialSentRecipientId?: string };
type InvitationTab = "received" | "sent";
type SentStatusFilter = GroupChatSentInvitationStatusFilter;

const PAGE_SIZE = 10;
const SENT_STATUS_OPTIONS: readonly SentStatusFilter[] = ["all", "pending", "accepted", "declined", "withdrawn"];

function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#7a271a]" role="alert"><p>{message}</p><button type="button" onClick={onRetry} className="mt-2 font-semibold underline">Try again</button></div>;
}

function formatInvitationStatus(status: string): string {
  return status.replace(/[_-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function SentInvitationListItem({ invitation, highlighted }: { invitation: GroupChatSentInvitation; highlighted: boolean }) {
  const invitedAt = formatGroupChatManagementTimestamp(invitation.invited_at, { missingLabel: "Date unavailable" });
  const responseAt = invitation.status === "withdrawn" ? invitation.withdrawn_at : invitation.responded_at;
  const responseLabel = invitation.status === "withdrawn" ? "Withdrawn" : "Responded";
  return <article tabIndex={highlighted ? 0 : undefined} aria-label={highlighted ? "Declined invitation from notification" : undefined} className={`rounded-xl border p-3 ${highlighted ? "border-[#1f6a58] bg-[#f4faf7] ring-2 ring-[#b7dfc7]" : "border-[#e1ebe6]"}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-bold text-[#16332b]">{invitation.group_name}</h3><p className="mt-1 text-xs text-[#52736a]">To: {invitation.recipient_name || "Recipient name unavailable"}</p></div><span className="shrink-0 rounded-full bg-[#fff5d6] px-2 py-1 text-[11px] font-semibold text-[#8b5e00]">{formatInvitationStatus(invitation.status)}</span></div><dl className="mt-3 grid gap-2 text-xs text-[#52736a] sm:grid-cols-2"><div><dt className="font-semibold">Sent</dt><dd>{invitedAt}</dd></div><div><dt className="font-semibold">{responseAt ? responseLabel : "Membership"}</dt><dd>{responseAt ? formatGroupChatManagementTimestamp(responseAt, { missingLabel: "Date unavailable" }) : formatInvitationStatus(invitation.membership_status)}</dd></div></dl></article>;
}

function PaginationControls({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return <div className="mt-4 flex items-center justify-between text-xs text-[#52736a]"><span>Page {page} of {totalPages}</span><span className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-40">Next</button></span></div>;
}

/** Displays received and Backend-authorized sent Group Chat invitations. */
export default function GroupChatInvitationTabs({ onAccepted, userScope: suppliedUserScope, tenantScope: suppliedTenantScope, initialInvitationId, initialGroupId, initialInvitationTab, initialSentStatus, initialSentGroupId, initialSentRecipientId }: Props) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const userScope = suppliedUserScope ?? user?.userId ?? user?.id ?? "";
  const tenantScope = suppliedTenantScope ?? user?.membership?.tenantSlug ?? user?.membership?.tenantName ?? "";
  const effectiveInitialInvitationTab = initialInvitationTab ?? (searchParams.get("invitationTab") === "sent" ? "sent" : "received");
  const effectiveInitialSentStatus = initialSentStatus ?? searchParams.get("sentStatus") ?? undefined;
  const effectiveInitialSentGroupId = initialSentGroupId ?? searchParams.get("sentGroupId") ?? undefined;
  const effectiveInitialSentRecipientId = initialSentRecipientId ?? searchParams.get("sentRecipientId") ?? undefined;
  const [tab, setTab] = useState<InvitationTab>(effectiveInitialInvitationTab);
  const [receivedPage, setReceivedPage] = useState(1);
  const [sentPage, setSentPage] = useState(1);
  const [sentStatus, setSentStatus] = useState<SentStatusFilter>(effectiveInitialSentStatus === "pending" || effectiveInitialSentStatus === "accepted" || effectiveInitialSentStatus === "declined" || effectiveInitialSentStatus === "withdrawn" ? effectiveInitialSentStatus : "all");
  const sentGroupId = effectiveInitialSentGroupId && isValidGroupChatUuid(effectiveInitialSentGroupId) ? effectiveInitialSentGroupId.trim() : "";
  const sentRecipientId = effectiveInitialSentRecipientId && isValidGroupChatUuid(effectiveInitialSentRecipientId) ? effectiveInitialSentRecipientId.trim() : "";
  const [selectedInvitationId, setSelectedInvitationId] = useState(initialInvitationId?.trim() ?? "");
  const [initialSelectionDismissed, setInitialSelectionDismissed] = useState(false);
  const invitationKey = groupChatInvitationQueryKey(userScope, tenantScope);
  const receivedQuery = useQuery({ queryKey: [...invitationKey, receivedPage], queryFn: ({ signal }) => listGroupChatInvitations({ page: receivedPage, pageSize: PAGE_SIZE, signal }), enabled: tab === "received", staleTime: 15000, retry: false });
  const sentQuery = useQuery({ queryKey: groupChatSentInvitationQueryKey(userScope, tenantScope, sentPage, sentStatus, sentGroupId), queryFn: ({ signal }) => listGroupChatSentInvitations({ page: sentPage, pageSize: PAGE_SIZE, ...(sentStatus === "all" ? {} : { status: sentStatus }), ...(sentGroupId ? { groupId: sentGroupId } : {}), signal }), enabled: tab === "sent", staleTime: 15000, retry: false });
  const initialTargetSelection = initialSelectionDismissed ? "" : resolveGroupChatInvitationSelection(initialInvitationId, initialGroupId, receivedQuery.data?.items ?? [], receivedQuery.data?.pagination.total_pages ?? 0);
  const effectiveSelectedInvitationId = selectedInvitationId || initialTargetSelection;
  const detailQuery = useQuery({ queryKey: [...invitationKey, "detail", effectiveSelectedInvitationId], queryFn: ({ signal }) => getGroupChatInvitation(effectiveSelectedInvitationId, signal), enabled: tab === "received" && Boolean(effectiveSelectedInvitationId), staleTime: 15000, retry: false });
  const receivedInvitations = receivedQuery.data?.items ?? [];
  const sentInvitations = sentQuery.data?.items ?? [];
  const navigateInvitation = (state: { invitationTab: InvitationTab; invitationId?: string; sentStatus?: SentStatusFilter }) => {
    router.push(buildGroupChatNavigationUrl(pathname, searchParams.toString(), { mode: "invitations", ...state }), { scroll: false });
  };
  const selectInvitation = (invitationId: string) => { setInitialSelectionDismissed(true); setSelectedInvitationId(invitationId); navigateInvitation({ invitationTab: "received", invitationId }); };
  const changeTab = (nextTab: InvitationTab) => {
    setTab(nextTab);
    if (nextTab === "received") {
      setInitialSelectionDismissed(false);
      navigateInvitation({ invitationTab: "received" });
    } else {
      navigateInvitation({ invitationTab: "sent", sentStatus });
    }
  };

  const highlightedSentInvitation = sentGroupId && sentRecipientId ? sentInvitations.some((invitation) => invitation.group_id.toLowerCase() === sentGroupId.toLowerCase() && invitation.recipient_id.toLowerCase() === sentRecipientId.toLowerCase()) : false;
  return <div className="space-y-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Messages / Groups</p><h1 className="mt-1 text-2xl font-bold text-[#06201c]">Invitations</h1><p className="mt-1 text-sm text-[#52736a]">Review received invitations and authorized invitations sent by your account.</p></div><div className="flex flex-wrap gap-1.5 border-b border-[#e1ebe6] pb-2" role="tablist" aria-label="Invitation views"><button type="button" role="tab" aria-selected={tab === "received"} onClick={() => changeTab("received")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === "received" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Received</button><button type="button" role="tab" aria-selected={tab === "sent"} onClick={() => changeTab("sent")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === "sent" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Sent</button></div>{tab === "received" ? <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]"><section className="rounded-2xl border border-[#e1ebe6] bg-white p-3 shadow-sm" aria-label="Received invitations"><div className="flex items-center justify-between gap-2 px-1"><h2 className="text-base font-bold text-[#16332b]">Received invitations</h2><span className="text-xs text-[#7f9d94]">{receivedQuery.data?.pagination.total ?? receivedInvitations.length}</span></div>{receivedQuery.isPending ? <p className="mt-3 rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]" aria-live="polite">Loading invitations...</p> : receivedQuery.isError ? <div className="mt-3"><Retry message={receivedQuery.error.message} onRetry={() => void receivedQuery.refetch()} /></div> : receivedInvitations.length === 0 ? <p className="mt-3 rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">No pending invitations.</p> : <div className="mt-3 space-y-2">{receivedInvitations.map((invitation) => <InvitationListItem key={invitation.id} invitation={invitation} selected={invitation.id === effectiveSelectedInvitationId} onSelect={() => selectInvitation(invitation.id)} />)}</div>}<PaginationControls page={receivedPage} totalPages={receivedQuery.data?.pagination.total_pages ?? 1} onPage={(nextPage) => { setReceivedPage(nextPage); setInitialSelectionDismissed(true); setSelectedInvitationId(""); navigateInvitation({ invitationTab: "received" }); }} /></section><section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5">{!effectiveSelectedInvitationId ? <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] p-6 text-center text-sm text-[#52736a]">Select an invitation to review its details.</div> : detailQuery.isPending ? <p className="text-sm text-[#52736a]" aria-live="polite">Loading invitation details...</p> : detailQuery.isError ? <Retry message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} /> : detailQuery.data ? <InvitationDetails detail={detailQuery.data} userScope={userScope} tenantScope={tenantScope} onAccepted={onAccepted} onDeclined={() => { setInitialSelectionDismissed(true); setSelectedInvitationId(""); navigateInvitation({ invitationTab: "received" }); }} /> : null}</section></div> : <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-label="Sent invitations"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-bold text-[#16332b]">Sent invitations</h2><p className="mt-1 text-xs text-[#52736a]">Available when the Backend authorizes your account as a Group owner or admin.</p></div><label className="text-xs font-semibold text-[#52736a]">Status<select value={sentStatus} onChange={(event) => { const nextStatus = event.target.value as SentStatusFilter; setSentStatus(nextStatus); setSentPage(1); navigateInvitation({ invitationTab: "sent", sentStatus: nextStatus }); }} className="ml-2 rounded-lg border border-[#d7e5df] bg-white px-2 py-1.5 font-normal"><option value="all">All</option>{SENT_STATUS_OPTIONS.filter((status): status is GroupChatSentInvitationStatus => status !== "all").map((status) => <option key={status} value={status}>{formatInvitationStatus(status)}</option>)}</select></label></div>{sentQuery.isPending ? <p className="mt-4 rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]" aria-live="polite">Loading sent invitations...</p> : sentQuery.isError ? <div className="mt-4"><Retry message={sentQuery.error.message} onRetry={() => void sentQuery.refetch()} /></div> : sentInvitations.length === 0 ? <p className="mt-4 rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">No sent invitations.</p> : <div className="mt-4 space-y-2">{sentInvitations.map((invitation) => <SentInvitationListItem key={`${invitation.group_id}:${invitation.recipient_id}`} invitation={invitation} highlighted={highlightedSentInvitation && invitation.group_id.toLowerCase() === sentGroupId.toLowerCase() && invitation.recipient_id.toLowerCase() === sentRecipientId.toLowerCase()} />)}</div>}{!sentQuery.isPending && !sentQuery.isError && sentGroupId && sentRecipientId && !highlightedSentInvitation ? <p className="mt-3 text-xs text-[#52736a]" role="status">The matching invitation is not on the loaded page. Use the pagination controls to continue.</p> : null}<PaginationControls page={sentPage} totalPages={sentQuery.data?.pagination.total_pages ?? 1} onPage={setSentPage} /></section>}</div>;
}
