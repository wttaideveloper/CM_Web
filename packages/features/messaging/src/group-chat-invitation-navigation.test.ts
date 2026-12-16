import assert from "node:assert/strict";
import test from "node:test";
import { groupChatSentInvitationQueryKey, resolveGroupChatInvitationSelection } from "./group-chat-invitation-navigation.ts";

const invitation = (id: string, groupId: string) => ({ id, group_id: groupId, group_name: "Group", description: null, invited_by_name: null, status: "pending", created_at: null, member_names: [], visibility_notice: null, emergency_notice: null, guardian_consent_required: false });

test("prefers a reliable invitation ID even when it is not on the first list page", () => {
  assert.equal(resolveGroupChatInvitationSelection("invitation-2", "group-1", [invitation("invitation-1", "group-1")], 3), "invitation-2");
});

test("selects one Group match only when the authorized list is unambiguous", () => {
  assert.equal(resolveGroupChatInvitationSelection(undefined, "group-1", [invitation("invitation-1", "group-1")], 1), "invitation-1");
  assert.equal(resolveGroupChatInvitationSelection(undefined, "group-1", [invitation("invitation-1", "group-1"), invitation("invitation-2", "group-1")], 1), "");
  assert.equal(resolveGroupChatInvitationSelection(undefined, "group-1", [invitation("invitation-1", "group-1")], 2), "");
});

test("does not select from missing or malformed navigation metadata", () => {
  assert.equal(resolveGroupChatInvitationSelection(undefined, undefined, [invitation("invitation-1", "group-1")], 1), "");
  assert.equal(resolveGroupChatInvitationSelection(" ", "group-2", [invitation("invitation-1", "group-1")], 1), "");
});

test("separates sent invitation tabs and Backend status filters in the cache key", () => {
  assert.deepEqual(groupChatSentInvitationQueryKey("user-1", "tenant-a", 2, "pending"), ["group-chat", "invitations", "sent", "user-1", "tenant-a", 2, "pending", ""]);
  assert.notDeepEqual(groupChatSentInvitationQueryKey("user-1", "tenant-a", 1, "all"), groupChatSentInvitationQueryKey("user-1", "tenant-a", 1, "accepted"));
  assert.notDeepEqual(groupChatSentInvitationQueryKey("user-1", "tenant-a", 1, "all"), groupChatSentInvitationQueryKey("user-1", "tenant-a", 1, "all", "group-1"));
  assert.notDeepEqual(groupChatSentInvitationQueryKey("user-1", "tenant-a", 1, "all"), ["group-chat", "invitations", "user-1", "tenant-a", 1]);
});
