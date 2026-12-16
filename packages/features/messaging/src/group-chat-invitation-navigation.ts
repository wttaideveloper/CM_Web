import type { GroupChatInvitation, GroupChatSentInvitationStatus } from "./group-chat/group-chat.types.ts";

export type GroupChatSentInvitationStatusFilter = GroupChatSentInvitationStatus | "all";

/** Separates sent-invitation cache entries by account, tenant, page, and Backend-supported status filter. */
export function groupChatSentInvitationQueryKey(userScope: string, tenantScope: string, page: number, status: GroupChatSentInvitationStatusFilter, groupId?: string): readonly unknown[] {
  return ["group-chat", "invitations", "sent", userScope, tenantScope, page, status, groupId ?? ""];
}

/** Selects only an explicit invitation or one unambiguous Group match from a single-page list. */
export function resolveGroupChatInvitationSelection(
  initialInvitationId: string | undefined,
  initialGroupId: string | undefined,
  invitations: readonly GroupChatInvitation[],
  totalPages: number,
): string {
  const invitationId = initialInvitationId?.trim();
  if (invitationId) return invitationId;
  const groupId = initialGroupId?.trim();
  if (!groupId || totalPages !== 1) return "";
  const matches = invitations.filter((invitation) => invitation.group_id.trim().toLowerCase() === groupId.toLowerCase());
  return matches.length === 1 ? matches[0].id : "";
}
