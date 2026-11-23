import type { GroupChatInvitation } from "./group-chat/group-chat.types.ts";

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
