import assert from "node:assert/strict";
import test from "node:test";
import { getGroupChatAuditActionLabel, getGroupChatAuditMemberOptions, GROUP_CHAT_AUDIT_ACTION_OPTIONS, resolveGroupChatAuditMemberName } from "./group-chat-models.ts";

test("uses the verified membership audit action values and context-sensitive labels", () => {
  assert.deepEqual(GROUP_CHAT_AUDIT_ACTION_OPTIONS.filter((option) => option.value.startsWith("member_")).map((option) => option.value), ["member_joined", "member_left", "member_removed", "member_invited"]);
  assert.equal(getGroupChatAuditActionLabel("member_joined"), "Joined member");
  assert.equal(getGroupChatAuditActionLabel("member_left"), "Left member");
  assert.equal(getGroupChatAuditActionLabel("member_removed"), "Removed member");
  assert.equal(getGroupChatAuditActionLabel("member_invited"), "Invited member");
});

test("resolves names from authorized historical roster records without substituting actor identity", () => {
  const actorId = "24444513-e398-4d0c-9a6d-ee9da7fa19da";
  const departedMemberId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const members = [
    { user_id: actorId, name: "Actor Name", membership_status: "active" },
    { user_id: departedMemberId, name: "Departed Member", membership_status: "left" },
  ] as const;
  assert.equal(resolveGroupChatAuditMemberName(actorId, members), "Actor Name");
  assert.equal(resolveGroupChatAuditMemberName(departedMemberId, members), "Departed Member");
  assert.equal(resolveGroupChatAuditMemberName("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", members), null);
});

test("resolves the same verified name when an audit event actor and target are identical", () => {
  const userId = "ac0fda4a-92b0-42aa-800f-54d18044c979";
  const members = [{ user_id: userId, name: "Departed Member", membership_status: "left" }] as const;
  assert.equal(resolveGroupChatAuditMemberName(userId, members), "Departed Member");
  assert.equal(resolveGroupChatAuditMemberName(userId, members), resolveGroupChatAuditMemberName(userId, members));
});

test("keeps neutral fallback when an authorized roster record has no real name", () => {
  const userId = "24444513-e398-4d0c-9a6d-ee9da7fa19da";
  assert.equal(resolveGroupChatAuditMemberName(userId, [{ user_id: userId, name: "Group member", membership_status: "left" }]), null);
});

test("includes named departed members in the affected-member filter without adding unknown IDs", () => {
  const activeId = "24444513-e398-4d0c-9a6d-ee9da7fa19da";
  const departedId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const options = getGroupChatAuditMemberOptions([
    { user_id: activeId, name: "Active Member", membership_status: "active" },
    { user_id: departedId, name: "Departed Member", membership_status: "left" },
    { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Group member", membership_status: "removed" },
    { user_id: "not-a-uuid", name: "Untrusted", membership_status: "left" },
  ]);
  assert.deepEqual(options.map((member) => member.user_id), [activeId, departedId]);
});
