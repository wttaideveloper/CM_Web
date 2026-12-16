export type MessagingView =
  | "direct"
  | "groups"
  | "compliance-reports"
  | "owner-reassignment"
  | "group-audit"
  | "legal-hold"
  | "secure-message-review";

export const MESSAGING_VIEWS: readonly MessagingView[] = [
  "direct",
  "groups",
  "compliance-reports",
  "owner-reassignment",
  "group-audit",
  "legal-hold",
  "secure-message-review",
];

export type GroupChatNavigationMode = "groups" | "invitations" | "verification" | "submitted-reports";
export type GroupChatInvitationTab = "received" | "sent";
export type GroupChatSentStatus = "all" | "pending" | "accepted" | "declined" | "withdrawn";
import { isValidGroupChatUuid } from "./group-chat-models";
import type { GroupChatContextType } from "./group-chat/group-chat.types";
import type { GroupChatMyReportStatus } from "./group-chat/group-chat.types";

/** Identifiers carried when an authorized Compliance report opens secure review. */
export type SecureMessageReviewNavigationState = {
  reportId?: string;
  groupId: string;
  messageId: string;
};
export type GroupChatNavigationState = {
  mode: GroupChatNavigationMode;
  groupId?: string;
  messageId?: string;
  search?: string;
  page?: number;
  contextType?: GroupChatContextType;
  contextId?: string;
  invitationTab?: GroupChatInvitationTab;
  invitationId?: string;
  sentStatus?: GroupChatSentStatus;
  sentGroupId?: string;
  sentRecipientId?: string;
  submittedReportStatus?: GroupChatMyReportStatus | "";
  submittedReportPage?: number;
  submittedReportId?: string;
};

const GROUP_CHAT_QUERY_KEYS = [
  "mode",
  "groupId",
  "messageId",
  "groupSearch",
  "groupPage",
  "contextType",
  "contextId",
  "invitationTab",
  "invitationId",
  "sentStatus",
  "sentGroupId",
  "sentRecipientId",
  "submittedReportStatus",
  "submittedReportPage",
  "submittedReportId",
  "report",
] as const;

function clearGroupChatQueryState(params: URLSearchParams): void {
  GROUP_CHAT_QUERY_KEYS.forEach((key) => params.delete(key));
}

function isMessagingView(value: string | null): value is MessagingView {
  return value !== null && (MESSAGING_VIEWS as readonly string[]).includes(value);
}

/** Resolves the Messages tab without overriding an explicit supported deep-link target. */
export function resolveMessagingView(searchParams: URLSearchParams): MessagingView {
  const requestedTab = searchParams.get("tab");
  if (isMessagingView(requestedTab)) return requestedTab;

  // Group notifications historically carry groupId/messageId; keep those links useful even
  // when an older producer omitted the explicit tab parameter.
  if (requestedTab === null && searchParams.get("groupId")?.trim()) return "groups";

  return "direct";
}

/** Updates the Messages tab while removing stale Group Chat context and preserving unrelated parameters. */
export function buildMessagingViewUrl(pathname: string, currentSearch: string, view: MessagingView): string {
  const params = new URLSearchParams(currentSearch);
  clearGroupChatQueryState(params);
  params.set("tab", view);
  return `${pathname}?${params.toString()}`;
}

/** Updates a Messages tab and replaces its explicit Group/Audit/Secure Review context. */
export function buildMessagingContextUrl(
  pathname: string,
  currentSearch: string,
  view: MessagingView,
  context: { groupId?: string; messageId?: string; action?: string; reportId?: string },
): string {
  const params = new URLSearchParams(currentSearch);
  clearGroupChatQueryState(params);
  params.delete("action");
  params.set("tab", view);
  if (context.groupId !== undefined) params.set("groupId", context.groupId);
  if (context.messageId !== undefined) params.set("messageId", context.messageId);
  if (context.action !== undefined) params.set("action", context.action);
  if (context.reportId !== undefined) params.set("report", context.reportId);
  return `${pathname}?${params.toString()}`;
}

/**
 * Builds a Secure Message Review URL only from validated identifiers.
 *
 * The review screen retrieves content explicitly through its existing authorized
 * API; this helper carries identifiers only and never places message content in
 * navigation state.
 */
export function buildSecureMessageReviewUrl(pathname: string, currentSearch: string, state: SecureMessageReviewNavigationState): string | null {
  const groupId = state.groupId.trim();
  const messageId = state.messageId.trim();
  const reportId = state.reportId?.trim() ?? "";
  if (!isValidGroupChatUuid(groupId) || !isValidGroupChatUuid(messageId) || (reportId !== "" && !isValidGroupChatUuid(reportId))) return null;
  return buildMessagingContextUrl(pathname, currentSearch, "secure-message-review", {
    groupId,
    messageId,
    ...(reportId ? { reportId } : {}),
  });
}

/** Builds a restorable Group Chat URL while preserving unrelated Messages query parameters. */
export function buildGroupChatNavigationUrl(pathname: string, currentSearch: string, state: GroupChatNavigationState): string {
  const params = new URLSearchParams(currentSearch);
  clearGroupChatQueryState(params);
  params.set("tab", "groups");

  if (state.mode === "groups") {
    if (state.groupId?.trim()) params.set("groupId", state.groupId.trim());
    if (state.messageId?.trim()) params.set("messageId", state.messageId.trim());
    if (state.search?.trim()) params.set("groupSearch", state.search.trim());
    if (state.page !== undefined && Number.isInteger(state.page) && state.page > 1) params.set("groupPage", String(state.page));
    if (state.contextType) params.set("contextType", state.contextType);
    if (state.contextType && state.contextId?.trim()) params.set("contextId", state.contextId.trim());
  } else if (state.mode === "invitations") {
    params.set("mode", "invitations");
    params.set("invitationTab", state.invitationTab ?? "received");
    if (state.invitationId?.trim()) params.set("invitationId", state.invitationId.trim());
    if (state.invitationTab === "sent") {
      params.set("sentStatus", state.sentStatus ?? "all");
      if (state.sentGroupId?.trim()) params.set("sentGroupId", state.sentGroupId.trim());
      if (state.sentRecipientId?.trim()) params.set("sentRecipientId", state.sentRecipientId.trim());
    }
  } else if (state.mode === "verification") {
    params.set("mode", "verification");
  } else {
    params.set("mode", "submitted-reports");
    if (state.submittedReportStatus) params.set("submittedReportStatus", state.submittedReportStatus);
    if (state.submittedReportPage !== undefined && Number.isInteger(state.submittedReportPage) && state.submittedReportPage > 1) params.set("submittedReportPage", String(state.submittedReportPage));
    if (state.submittedReportId?.trim()) params.set("submittedReportId", state.submittedReportId.trim());
  }

  return `${pathname}?${params.toString()}`;
}
