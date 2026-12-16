"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@ihp/auth";
import EnterpriseGroupChatScreen, { type EnterpriseGroupChatMode } from "./EnterpriseGroupChatScreen";
import EnterpriseGroupComplianceReportsScreen from "./EnterpriseGroupComplianceReportsScreen";
import EnterpriseGroupAuditTrailScreen from "./EnterpriseGroupAuditTrailScreen";
import EnterpriseGroupOwnerReassignmentScreen from "./EnterpriseGroupOwnerReassignmentScreen";
import EnterpriseGroupLegalHoldScreen from "./EnterpriseGroupLegalHoldScreen";
import EnterpriseGroupOriginalMessageReviewScreen from "./EnterpriseGroupOriginalMessageReviewScreen";
import EnterpriseMessagesScreen from "./EnterpriseMessagesScreen";
import { canAccessGroupChatComplianceReports, isValidGroupChatUuid } from "./group-chat-models";
import { buildGroupChatNavigationUrl, buildMessagingContextUrl, buildMessagingViewUrl, buildSecureMessageReviewUrl, resolveMessagingView, type GroupChatNavigationState, type MessagingView } from "./enterprise-messaging-navigation";
import type { GroupChatMyReportStatus } from "./group-chat/group-chat.types";

/** Adds isolated Group Chat navigation while leaving the existing direct-chat screen intact. */
export default function EnterpriseMessagingHubScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { roles, user } = useAuth();
  const canAccessComplianceReports = canAccessGroupChatComplianceReports(roles);
  const view = resolveMessagingView(new URLSearchParams(searchParams.toString()));
  const requestedGroupId = view === "groups" ? searchParams.get("groupId")?.trim() ?? "" : "";
  const requestedGroupMode = view === "groups" && (["invitations", "verification", "submitted-reports"] as const).includes(searchParams.get("mode") as "invitations" | "verification" | "submitted-reports") ? searchParams.get("mode") as EnterpriseGroupChatMode : "groups";
  const requestedInvitationId = requestedGroupMode === "invitations" ? searchParams.get("invitationId")?.trim() || undefined : undefined;
  const requestedInvitationTab = requestedGroupMode === "invitations" ? searchParams.get("invitationTab") ?? "received" : "received";
  const requestedSentStatus = requestedGroupMode === "invitations" ? searchParams.get("sentStatus") ?? "" : "";
  const requestedSentGroupId = requestedGroupMode === "invitations" ? searchParams.get("sentGroupId") ?? "" : "";
  const requestedSentRecipientId = requestedGroupMode === "invitations" ? searchParams.get("sentRecipientId") ?? "" : "";
  const requestedSubmittedReportStatusValue = requestedGroupMode === "submitted-reports" ? searchParams.get("submittedReportStatus") ?? "" : "";
  const requestedSubmittedReportStatus: GroupChatMyReportStatus | "" = (["open", "reviewing", "resolved", "dismissed"] as const).includes(requestedSubmittedReportStatusValue as GroupChatMyReportStatus) ? requestedSubmittedReportStatusValue as GroupChatMyReportStatus : "";
  const requestedSubmittedReportPageValue = requestedGroupMode === "submitted-reports" ? Number(searchParams.get("submittedReportPage") ?? "1") : 1;
  const requestedSubmittedReportPage = Number.isInteger(requestedSubmittedReportPageValue) && requestedSubmittedReportPageValue >= 1 ? requestedSubmittedReportPageValue : 1;
  const requestedSubmittedReportId = requestedGroupMode === "submitted-reports" ? searchParams.get("submittedReportId")?.trim() || "" : "";
  const requestedGroupSearch = requestedGroupMode === "groups" ? searchParams.get("groupSearch") ?? "" : "";
  const requestedGroupPageValue = requestedGroupMode === "groups" ? Number(searchParams.get("groupPage") ?? "1") : 1;
  const requestedGroupPage = Number.isInteger(requestedGroupPageValue) && requestedGroupPageValue >= 1 ? requestedGroupPageValue : 1;
  const requestedContextTypeValue = requestedGroupMode === "groups" ? searchParams.get("contextType") : null;
  const requestedContextType = requestedContextTypeValue === "training" || requestedContextTypeValue === "event" ? requestedContextTypeValue : "";
  const requestedContextId = requestedContextType ? searchParams.get("contextId")?.trim() ?? "" : "";
  const requestedReportId = view === "compliance-reports" ? searchParams.get("report")?.trim() ?? "" : "";
  const complianceReportsKey = [user?.userId ?? user?.id ?? "", roles?.tenantSlug ?? "", roles?.tenantRole ?? "", ...(roles?.tenantRbacRoles ?? []), requestedReportId].join("|");
  const auditContext = view === "group-audit" ? { groupId: searchParams.get("groupId")?.trim() || undefined, action: searchParams.get("action")?.trim() || undefined } : {};
  const requestedReviewGroupId = view === "secure-message-review" ? searchParams.get("groupId")?.trim() ?? "" : "";
  const requestedReviewMessageId = view === "secure-message-review" ? searchParams.get("messageId")?.trim() ?? "" : "";
  const requestedReviewReportIdValue = view === "secure-message-review" ? searchParams.get("report")?.trim() ?? "" : "";
  const requestedReviewReportId = isValidGroupChatUuid(requestedReviewReportIdValue) ? requestedReviewReportIdValue : "";
  const reviewContext = view === "secure-message-review" ? {
    groupId: isValidGroupChatUuid(requestedReviewGroupId) ? requestedReviewGroupId : undefined,
    messageId: isValidGroupChatUuid(requestedReviewMessageId) ? requestedReviewMessageId : undefined,
    reportId: requestedReviewReportId || undefined,
  } : {};
  const navigateToView = (nextView: MessagingView) => router.push(buildMessagingViewUrl(pathname, searchParams.toString(), nextView), { scroll: false });
  const navigateToGroupChat = (state: GroupChatNavigationState) => router.push(buildGroupChatNavigationUrl(pathname, searchParams.toString(), state), { scroll: false });
  const openAudit = (groupId?: string, action?: string) => router.push(buildMessagingContextUrl(pathname, searchParams.toString(), "group-audit", { ...(groupId !== undefined ? { groupId } : {}), ...(action !== undefined ? { action } : {}) }), { scroll: false });
  const openReview = (groupId: string, messageId: string, reportId?: string) => {
    const nextUrl = buildSecureMessageReviewUrl(pathname, searchParams.toString(), { groupId, messageId, ...(reportId !== undefined ? { reportId } : {}) });
    if (nextUrl) router.push(nextUrl, { scroll: false });
  };
  const openReportReview = (reportId: string, groupId: string, messageId: string) => openReview(groupId, messageId, reportId);
  const backToComplianceReport = (reportId: string) => {
    const nextUrl = isValidGroupChatUuid(reportId) ? buildMessagingContextUrl(pathname, searchParams.toString(), "compliance-reports", { reportId }) : buildMessagingViewUrl(pathname, searchParams.toString(), "compliance-reports");
    router.push(nextUrl, { scroll: false });
  };
  return <div className="group-chat-messaging-surface space-y-2">
    <nav aria-label="Messages views" className="flex flex-wrap gap-1.5 border-b border-[#e1ebe6] pb-2">
      <button type="button" role="tab" aria-selected={view === "direct"} onClick={() => navigateToView("direct")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "direct" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Direct Messages</button>
      <button type="button" role="tab" aria-selected={view === "groups"} onClick={() => navigateToView("groups")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "groups" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Groups</button>
      {canAccessComplianceReports ? <>
        <button type="button" role="tab" aria-selected={view === "compliance-reports"} onClick={() => navigateToView("compliance-reports")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "compliance-reports" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Compliance Reports</button>
        <button type="button" role="tab" aria-selected={view === "owner-reassignment"} onClick={() => navigateToView("owner-reassignment")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "owner-reassignment" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Owner Reassignment</button>
        <button type="button" role="tab" aria-selected={view === "group-audit"} onClick={() => openAudit()} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "group-audit" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Group Audit Trail</button>
        <button type="button" role="tab" aria-selected={view === "legal-hold"} onClick={() => navigateToView("legal-hold")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "legal-hold" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Legal Hold</button>
        <button type="button" role="tab" aria-selected={view === "secure-message-review"} onClick={() => navigateToView("secure-message-review")} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === "secure-message-review" ? "bg-[#1f6a58] text-white" : "bg-[#f4faf7] text-[#52736a]"}`}>Secure Message Review</button>
      </> : null}
    </nav>
    {view === "direct" ? <EnterpriseMessagesScreen /> : view === "groups" ? <EnterpriseGroupChatScreen key={`${requestedGroupMode}:${requestedGroupId}:${requestedInvitationId ?? ""}:${requestedInvitationTab}:${requestedSentStatus}:${requestedSentGroupId}:${requestedSentRecipientId}:${requestedSubmittedReportStatus}:${requestedSubmittedReportPage}:${requestedSubmittedReportId}:${requestedGroupSearch}:${requestedGroupPage}:${requestedContextType}:${requestedContextId}`} initialGroupId={requestedGroupId} initialMode={requestedGroupMode} initialInvitationId={requestedInvitationId} initialInvitationTab={requestedInvitationTab === "sent" ? "sent" : "received"} initialSentStatus={requestedSentStatus} initialSentGroupId={requestedSentGroupId} initialSentRecipientId={requestedSentRecipientId} initialSubmittedReportStatus={requestedSubmittedReportStatus} initialSubmittedReportPage={requestedSubmittedReportPage} initialSubmittedReportId={requestedSubmittedReportId} initialSearch={requestedGroupSearch} initialPage={requestedGroupPage} initialContextType={requestedContextType} initialContextId={requestedContextId} onNavigate={navigateToGroupChat} /> : view === "compliance-reports" ? <EnterpriseGroupComplianceReportsScreen key={complianceReportsKey} initialReportId={requestedReportId} onOpenSecureReview={openReportReview} /> : view === "owner-reassignment" ? <EnterpriseGroupOwnerReassignmentScreen /> : view === "group-audit" ? <EnterpriseGroupAuditTrailScreen initialGroupId={auditContext.groupId} initialAction={auditContext.action} ownerEntry={false} onOpenSecureReview={openReview} /> : view === "legal-hold" ? <EnterpriseGroupLegalHoldScreen /> : <EnterpriseGroupOriginalMessageReviewScreen initialGroupId={reviewContext.groupId} initialMessageId={reviewContext.messageId} initialReportId={reviewContext.reportId} onBack={reviewContext.reportId ? () => backToComplianceReport(reviewContext.reportId as string) : undefined} onOpenAudit={openAudit} />}
  </div>;
}
