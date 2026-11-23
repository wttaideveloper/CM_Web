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
import { canAccessGroupChatComplianceReports } from "./group-chat-models";
import { buildMessagingContextUrl, buildMessagingViewUrl, resolveMessagingView, type MessagingView } from "./enterprise-messaging-navigation";

/** Adds isolated Group Chat navigation while leaving the existing direct-chat screen intact. */
export default function EnterpriseMessagingHubScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { roles } = useAuth();
  const canAccessComplianceReports = canAccessGroupChatComplianceReports(roles);
  const view = resolveMessagingView(new URLSearchParams(searchParams.toString()));
  const requestedGroupId = view === "groups" ? searchParams.get("groupId")?.trim() ?? "" : "";
  const requestedGroupMode = view === "groups" && (searchParams.get("mode") === "invitations" || searchParams.get("mode") === "verification") ? searchParams.get("mode") as EnterpriseGroupChatMode : "groups";
  const requestedInvitationId = requestedGroupMode === "invitations" ? searchParams.get("invitationId")?.trim() || undefined : undefined;
  const auditContext = view === "group-audit" ? { groupId: searchParams.get("groupId")?.trim() || undefined, action: searchParams.get("action")?.trim() || undefined } : {};
  const reviewContext = view === "secure-message-review" ? { groupId: searchParams.get("groupId")?.trim() || undefined, messageId: searchParams.get("messageId")?.trim() || undefined } : {};
  const navigateToView = (nextView: MessagingView) => router.push(buildMessagingViewUrl(pathname, searchParams.toString(), nextView), { scroll: false });
  const openAudit = (groupId?: string, action?: string) => router.push(buildMessagingContextUrl(pathname, searchParams.toString(), "group-audit", { ...(groupId !== undefined ? { groupId } : {}), ...(action !== undefined ? { action } : {}) }), { scroll: false });
  const openReview = (groupId: string, messageId: string) => router.push(buildMessagingContextUrl(pathname, searchParams.toString(), "secure-message-review", { groupId, messageId }), { scroll: false });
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
    {view === "direct" ? <EnterpriseMessagesScreen /> : view === "groups" ? <EnterpriseGroupChatScreen key={`${requestedGroupMode}:${requestedGroupId}:${requestedInvitationId ?? ""}`} initialGroupId={requestedGroupId} initialMode={requestedGroupMode} initialInvitationId={requestedInvitationId} /> : view === "compliance-reports" ? <EnterpriseGroupComplianceReportsScreen /> : view === "owner-reassignment" ? <EnterpriseGroupOwnerReassignmentScreen /> : view === "group-audit" ? <EnterpriseGroupAuditTrailScreen initialGroupId={auditContext.groupId} initialAction={auditContext.action} ownerEntry={false} onOpenSecureReview={openReview} /> : view === "legal-hold" ? <EnterpriseGroupLegalHoldScreen /> : <EnterpriseGroupOriginalMessageReviewScreen initialGroupId={reviewContext.groupId} initialMessageId={reviewContext.messageId} onOpenAudit={openAudit} />}
  </div>;
}
