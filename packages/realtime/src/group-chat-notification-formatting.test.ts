import assert from "node:assert/strict";
import { test } from "vitest";

import { formatGroupChatNotificationDetails, getGroupChatNotificationTarget } from "./group-chat-notification-formatting.ts";

test("formats enriched Event Group notifications", () => {
  assert.deepEqual(formatGroupChatNotificationDetails({
    title: "event chat 202(users ?)",
    message: "s",
    category: "group_message",
    metadata: { type: "group_message", context_type: "event", preview: "s", sender_name: "enzo provider", attachment_type: "none" },
  }), {
    title: "enzo provider",
    message: "s",
    groupName: "event chat 202(users ?)",
    contextLabel: "Event Group",
    senderName: "enzo provider",
    attachmentLabel: null,
  });
});

test("formats enriched Training Group notifications using the same contract", () => {
  const details = formatGroupChatNotificationDetails({
    title: "Training cohort",
    message: "See you tomorrow",
    category: "group_message",
    metadata: { type: "group_message", context_type: "training", sender_name: "Provider One", preview: "See you tomorrow" },
  });
  assert.equal(details?.title, "Provider One");
  assert.equal(details?.groupName, "Training cohort");
  assert.equal(details?.contextLabel, "Training Group");
  assert.equal(details?.message, "See you tomorrow");
});

test("uses neutral Group context when the backend omits context metadata", () => {
  const details = formatGroupChatNotificationDetails({ category: "group_message", title: "Group chat", message: "Hello" });
  assert.equal(details?.contextLabel, "Group");
});

test("uses safe attachment labels when a preview is unavailable", () => {
  assert.equal(formatGroupChatNotificationDetails({ category: "group_message", title: "Group", metadata: { attachment_type: "image" } })?.message, "Image attachment");
  assert.equal(formatGroupChatNotificationDetails({ category: "group_message", title: "Group", metadata: { attachment_type: "audio" } })?.message, "Audio attachment");
  assert.equal(formatGroupChatNotificationDetails({ category: "group_message", title: "Group", metadata: { attachment_type: "document" } })?.message, "Document attachment");
  assert.equal(formatGroupChatNotificationDetails({ category: "group_message", title: "Group", metadata: { attachment_type: "video" } })?.message, "Video attachment");
});

test("keeps legacy notifications readable without inventing identity", () => {
  assert.deepEqual(formatGroupChatNotificationDetails({ title: "New message", message: "", category: "group_message", metadata: { message_id: "message-1", conversation_id: "group-1" } }), {
    title: "New message",
    message: "New message",
    groupName: null,
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  });
});

test("renders notification text as plain display data and truncates long previews", () => {
  const details = formatGroupChatNotificationDetails({
    title: "<Group>",
    message: '<img src=x onerror="alert(1)">',
    category: "group_message",
    metadata: { sender_name: "<Sender>" },
  });
  assert.equal(details?.groupName, "<Group>");
  assert.equal(details?.title, "<Sender>");
  assert.equal(details?.message, '<img src=x onerror="alert(1)">');
  assert.equal(formatGroupChatNotificationDetails({ category: "group_message", message: "x".repeat(200) })?.message.length, 160);
});

test("does not format unrelated notification categories", () => {
  assert.equal(formatGroupChatNotificationDetails({ category: "event_approved", title: "Event approved", message: "Done" }), null);
});

test("formats closed and reopened Group lifecycle notifications with safe names", () => {
  assert.deepEqual(formatGroupChatNotificationDetails({
    category: "group_closed",
    metadata: { group_name: "test noti" },
  }), {
    title: "Group closed: test noti",
    message: "This group is now read-only.",
    groupName: "test noti",
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  });
  assert.deepEqual(formatGroupChatNotificationDetails({
    category: "group_reopened",
    metadata: { group_name: "test noti" },
  }), {
    title: "Group reopened: test noti",
    message: "The group is open again.",
    groupName: "test noti",
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  });
});

test("uses lifecycle fallbacks for missing, empty, whitespace-only, and UUID Group names", () => {
  for (const groupName of [undefined, null, "", "   ", "11111111-1111-4111-8111-111111111111"]) {
    const details = formatGroupChatNotificationDetails({ category: "group_closed", metadata: { group_name: groupName } });
    assert.equal(details?.title, "Group closed");
    assert.equal(details?.message, "This group is now read-only.");
    assert.equal(details?.groupName, null);
  }
});

test("formats Group report notifications without exposing sensitive report fields", () => {
  assert.deepEqual(formatGroupChatNotificationDetails({
    category: "group_report_filed",
    title: "A group report needs review",
    message: "A group was reported.",
    metadata: {
      about: "group",
      category: "group_report_filed",
      group_name: "test noti",
      report_id: "ecb8208c-4f77-4d18-a48a-bee8e6c21806",
      reason: "privacy",
      reporter_name: "Private reporter",
    },
  }), {
    title: "Group report: test noti",
    message: "A reported group requires your review.",
    groupName: "test noti",
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  });
});

test("formats Message reports with the shared Group name context", () => {
  const details = formatGroupChatNotificationDetails({
    category: "group_report_filed",
    metadata: { about: "message", group_name: "test noti", report_id: "ecb8208c-4f77-4d18-a48a-bee8e6c21806" },
  });

  assert.equal(details?.title, "Message report: test noti");
  assert.equal(details?.message, "A reported message requires your review.");
});

test("uses generic Group report copy for missing or unrecognized report context", () => {
  for (const about of [undefined, null, "", "   ", "group_message", 42]) {
    const details = formatGroupChatNotificationDetails({ category: "group_report_filed", metadata: { about, group_name: "test noti" } });
    assert.equal(details?.title, "Group report: test noti");
    assert.equal(details?.message, "A new report requires your review.");
  }
});

test("uses report-type fallbacks for missing, empty, malformed, and UUID names", () => {
  for (const groupName of [undefined, null, "", "   ", 42, "11111111-1111-4111-8111-111111111111"]) {
    const groupDetails = formatGroupChatNotificationDetails({ category: "group_report_filed", metadata: { about: "group", group_name: groupName } });
    const messageDetails = formatGroupChatNotificationDetails({ category: "group_report_filed", metadata: { about: "message", group_name: groupName } });
    assert.equal(groupDetails?.title, "Group report");
    assert.equal(groupDetails?.message, "A reported group requires your review.");
    assert.equal(messageDetails?.title, "Message report");
    assert.equal(messageDetails?.message, "A reported message requires your review.");
    assert.equal(groupDetails?.groupName, null);
    assert.equal(messageDetails?.groupName, null);
  }
});

test("formats a confirmed Group reaction using Backend metadata", () => {
  assert.deepEqual(formatGroupChatNotificationDetails({
    category: "group_reaction",
    metadata: {
      category: "group_reaction",
      entity_type: "group_message",
      actor_name: "enterprise admin acc",
      emoji: "🙏",
      group_name: "Future HCffff",
      message_preview: "Hello0000",
    },
  }), {
    title: "Reaction to your message",
    message: "enterprise admin acc reacted 🙏 to your message in Future HCffff: Hello0000",
    groupName: "Future HCffff",
    contextLabel: "Group",
    senderName: "enterprise admin acc",
    attachmentLabel: null,
  });
});

test("rejects a Group reaction without the confirmed message entity type", () => {
  assert.equal(formatGroupChatNotificationDetails({
    category: "group_reaction",
    metadata: { entity_type: "group", actor_name: "Someone", emoji: "👍", group_name: "Group" },
  }), null);
});

test("handles missing optional Group reaction metadata as ordinary display text", () => {
  const details = formatGroupChatNotificationDetails({
    category: "group_reaction",
    metadata: { entity_type: "group_message", emoji: "<b>" },
  });
  assert.equal(details?.title, "Reaction to your message");
  assert.equal(details?.message, "Someone reacted <b> to your message in the Group.");
  assert.equal(details?.groupName, null);
  assert.equal(details?.senderName, null);
});

test("routes confirmed Group reactions to the role-aware Group message target", () => {
  const metadata = {
    category: "group_reaction",
    entity_type: "group_message",
    conversation_id: "11111111-1111-4111-8111-111111111111",
    message_id: "22222222-2222-4222-8222-222222222222",
    deep_link: "/groups/11111111-1111-4111-8111-111111111111?message=22222222-2222-4222-8222-222222222222",
  };
  assert.equal(getGroupChatNotificationTarget({ category: "group_reaction", metadata }, "/admin/messages"), "/admin/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111&messageId=22222222-2222-4222-8222-222222222222");
  assert.equal(getGroupChatNotificationTarget({ category: "group_reaction", metadata }, "/provider/messages"), "/provider/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111&messageId=22222222-2222-4222-8222-222222222222");
});

test("routes Group reports to Compliance Reports without using the raw Backend deep link", () => {
  const reportId = "ecb8208c-4f77-4d18-a48a-bee8e6c21806";
  assert.equal(getGroupChatNotificationTarget({
    category: "group_report_filed",
    metadata: {
      about: "group",
      category: "group_report_filed",
      report_id: reportId,
      entity_id: "be646dce-e012-462a-9af2-b13f06b4292b",
      conversation_id: "be646dce-e012-462a-9af2-b13f06b4292b",
      deep_link: `/groups/reports?report=${reportId}`,
    },
  }, "/admin/messages?tab=groups&groupId=old-group&messageId=old-message&mode=invitations"), "/admin/messages?tab=compliance-reports&report=ecb8208c-4f77-4d18-a48a-bee8e6c21806");
  assert.equal(getGroupChatNotificationTarget({ category: "group_report_filed", metadata: { report_id: reportId } }, "/provider/messages"), null);
});

test("falls back to the authorized Compliance Reports list for missing or invalid report IDs", () => {
  for (const reportId of [undefined, "", "not-a-uuid"]) {
    assert.equal(getGroupChatNotificationTarget({ category: "group_report_filed", metadata: { report_id: reportId } }, "/admin/messages"), "/admin/messages?tab=compliance-reports");
  }
});

test("routes exact Group report status notifications to the reporter's submitted reports detail", () => {
  const reportId = "ecb8208c-4f77-4d18-a48a-bee8e6c21806";
  assert.equal(
    getGroupChatNotificationTarget({
      notification_type: "automatic",
      category: "group_report_status",
      title: "Your report was resolved",
      message: "The Compliance team resolved your report.",
      metadata: {
        report_id: reportId,
        status: "resolved",
        deep_link: `/groups/reports/${reportId}`,
        reporter_name: "Private reporter",
      },
    }, "/admin/messages?tab=groups&groupId=old-group"),
    `/admin/messages?tab=groups&mode=submitted-reports&submittedReportStatus=resolved&submittedReportId=${reportId}`,
  );
});

test("keeps Backend report-status wording and never exposes reporter identity", () => {
  assert.deepEqual(formatGroupChatNotificationDetails({
    category: "group_report_status",
    title: "Your report needs more information",
    body: "The Compliance team asked for more information.",
    metadata: {
      report_id: "ecb8208c-4f77-4d18-a48a-bee8e6c21806",
      status: "reviewing",
      reporter_name: "Private reporter",
      group_name: "Support Group",
    },
  }), {
    title: "Your report needs more information",
    message: "The Compliance team asked for more information.",
    groupName: "Support Group",
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  });
});

test("includes only supported report statuses and falls back to the submitted-report list for bad IDs", () => {
  const base = { category: "group_report_status", metadata: { status: "not-a-status" } } as const;
  assert.equal(
    getGroupChatNotificationTarget(base, "/admin/messages"),
    "/admin/messages?tab=groups&mode=submitted-reports",
  );
  assert.equal(
    getGroupChatNotificationTarget({ category: "group_report_status", metadata: { report_id: "not-a-uuid", status: "dismissed" } }, "/admin/messages"),
    "/admin/messages?tab=groups&mode=submitted-reports&submittedReportStatus=dismissed",
  );
  assert.equal(
    getGroupChatNotificationTarget({ category: "group_report_status", data: { report_id: "ecb8208c-4f77-4d18-a48a-bee8e6c21806", status: "resolved" }, metadata: {} }, "/admin/messages"),
    "/admin/messages?tab=groups&mode=submitted-reports",
  );
});

test("does not treat a similarly named category or a Provider route as a submitted-report status notification", () => {
  assert.equal(getGroupChatNotificationTarget({ category: "group_report_status_changed", metadata: { report_id: "ecb8208c-4f77-4d18-a48a-bee8e6c21806" } }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget({ category: "group_report_status", metadata: { report_id: "ecb8208c-4f77-4d18-a48a-bee8e6c21806" } }, "/provider/messages"), null);
});

test("does not route a Group reaction with missing or malformed identifiers", () => {
  const base = { category: "group_reaction", metadata: { entity_type: "group_message" } } as const;
  assert.equal(getGroupChatNotificationTarget({ ...base, metadata: { ...base.metadata, conversation_id: "not-a-uuid", message_id: "22222222-2222-4222-8222-222222222222" } }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget({ ...base, metadata: { ...base.metadata, conversation_id: "11111111-1111-4111-8111-111111111111", message_id: "not-a-uuid" } }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget(base, "/admin/messages"), null);
});

test("builds a Groups deep link from conversation and message identifiers", () => {
  assert.equal(getGroupChatNotificationTarget({
    category: "group_message",
    metadata: { conversation_id: "group-1", message_id: "message-1" },
  }, "/admin/messages"), "/admin/messages?tab=groups&groupId=group-1&messageId=message-1");
});

test("routes Group lifecycle notifications to the selected Group and clears stale Group state", () => {
  const groupId = "11111111-1111-4111-8111-111111111111";
  for (const category of ["group_closed", "group_reopened"]) {
    assert.equal(
      getGroupChatNotificationTarget({
        category,
        metadata: { conversation_id: groupId },
      }, "/admin/messages?tab=groups&mode=invitations&messageId=old-message#notifications"),
      "/admin/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111#notifications",
    );
  }
});

test("does not route Group lifecycle notifications with missing or malformed Group IDs", () => {
  for (const conversationId of [undefined, "", "not-a-uuid", "11111111-1111-4111-8111-1111111111111"]) {
    assert.equal(getGroupChatNotificationTarget({ category: "group_closed", metadata: { conversation_id: conversationId } }, "/admin/messages"), null);
  }
  assert.equal(getGroupChatNotificationTarget({ category: "group_reopened", metadata: { conversation_id: "11111111-1111-4111-8111-111111111111" } }, "/provider/messages"), "/provider/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111");
});

test("builds an Invitations deep link from an explicit Group invitation notification", () => {
  assert.equal(getGroupChatNotificationTarget({
    notification_type: "automatic",
    category: "group_invitation",
    metadata: { group_id: "group-1", invitation_id: "invitation-1" },
  }, "/admin/messages"), "/admin/messages?tab=groups&mode=invitations&groupId=group-1&invitationId=invitation-1");
});

test("builds a My Groups deep link from the confirmed accepted-invitation metadata", () => {
  const metadata = {
    action: "accepted",
    conversation_id: "11111111-1111-4111-8111-111111111111",
    entity_id: "11111111-1111-4111-8111-111111111111",
    entity_type: "group",
    member_user_id: "22222222-2222-4222-8222-222222222222",
    deep_link: "/groups/11111111-1111-4111-8111-111111111111",
  };
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_accepted", metadata }, "/admin/messages"), "/admin/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111");
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_accepted", metadata }, "/provider/messages"), "/provider/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111");
});

test("does not route an accepted-invitation notification without confirmed Group identity metadata", () => {
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_accepted", metadata: { action: "accepted", entity_type: "group" } }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_accepted", metadata: { action: "declined", entity_type: "group", conversation_id: "group-1" } }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_accepted", metadata: { action: "accepted", entity_type: "user", conversation_id: "group-1" } }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_accepted", metadata: { action: "accepted", entity_type: "group", conversation_id: "not-a-uuid" } }, "/admin/messages"), null);
});

test("routes a confirmed declined invitation to the filtered Sent tab", () => {
  const groupId = "11111111-1111-4111-8111-111111111111";
  const recipientId = "22222222-2222-4222-8222-222222222222";
  assert.equal(getGroupChatNotificationTarget({
    category: "group_invitation_declined",
    metadata: { action: "declined", entity_type: "group", conversation_id: groupId, entity_id: groupId, member_user_id: recipientId, group_name: "Ignored for identity matching", member_name: "Ignored for identity matching" },
  }, "/admin/messages"), `/admin/messages?tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined&sentGroupId=${groupId}&sentRecipientId=${recipientId}`);
  assert.equal(getGroupChatNotificationTarget({
    category: "group_invitation_declined",
    metadata: { action: "declined", entity_type: "group", conversation_id: groupId, member_user_id: recipientId },
  }, "/provider/messages"), `/provider/messages?tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined&sentGroupId=${groupId}&sentRecipientId=${recipientId}`);
});

test("falls back to the Declined Sent list without using invalid declined-invitation IDs", () => {
  const groupId = "11111111-1111-4111-8111-111111111111";
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_declined", metadata: { action: "declined", entity_type: "group", conversation_id: "not-a-uuid", member_user_id: "not-a-uuid" } }, "/admin/messages"), "/admin/messages?tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined");
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_declined", metadata: { action: "declined", entity_type: "group", conversation_id: groupId, member_user_id: "not-a-uuid" } }, "/admin/messages"), `/admin/messages?tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined&sentGroupId=${groupId}`);
  assert.equal(getGroupChatNotificationTarget({ category: "group_invitation_declined", metadata: { action: "DECLINED", entity_type: "group", conversation_id: groupId, member_user_id: "22222222-2222-4222-8222-222222222222" } }, "/admin/messages"), null);
});

test("preserves unrelated query and hash state in an invitation deep link", () => {
  assert.equal(getGroupChatNotificationTarget({
    category: "group_invitation",
    metadata: { group_id: "group-1", invitation_id: "invitation-1" },
  }, "/admin/messages?directMessageId=message-1#notifications"), "/admin/messages?directMessageId=message-1&tab=groups&mode=invitations&groupId=group-1&invitationId=invitation-1#notifications");
});

test("opens Invitations without selecting when Group invitation metadata is incomplete or ambiguous", () => {
  assert.equal(getGroupChatNotificationTarget({ notification_type: "group_invitation", metadata: { group_id: "group-1" } }, "/admin/messages"), "/admin/messages?tab=groups&mode=invitations&groupId=group-1");
  assert.equal(getGroupChatNotificationTarget({ notification_type: "group_invitation", metadata: {} }, "/admin/messages"), "/admin/messages?tab=groups&mode=invitations");
  assert.equal(getGroupChatNotificationTarget({ notification_type: "group_message", metadata: { group_id: "group-1", invitation_id: "invitation-1" } }, "/admin/messages"), null);
});

test("does not build a Group deep link from a display name or an unrelated notification", () => {
  assert.equal(getGroupChatNotificationTarget({ category: "group_message", title: "Training cohort" }, "/admin/messages"), null);
  assert.equal(getGroupChatNotificationTarget({ category: "event_approved", metadata: { conversation_id: "group-1" } }, "/admin/messages"), null);
});
