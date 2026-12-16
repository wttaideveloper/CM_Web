import { strict as assert } from "node:assert";
import test from "node:test";
import { buildGroupChatNavigationUrl, buildMessagingContextUrl, buildMessagingViewUrl, buildSecureMessageReviewUrl, resolveMessagingView } from "./enterprise-messaging-navigation.ts";

test("resolves every supported Messages tab and falls back safely", () => {
  const views = ["direct", "groups", "compliance-reports", "owner-reassignment", "group-audit", "legal-hold", "secure-message-review"] as const;
  for (const view of views) assert.equal(resolveMessagingView(new URLSearchParams(`tab=${view}`)), view);
  assert.equal(resolveMessagingView(new URLSearchParams()), "direct");
  assert.equal(resolveMessagingView(new URLSearchParams("tab=not-a-messages-view")), "direct");
  assert.equal(resolveMessagingView(new URLSearchParams("groupId=group-1")), "groups");
});

test("creates restorable history entries for every existing tab", () => {
  const views = ["direct", "groups", "compliance-reports", "owner-reassignment", "group-audit", "legal-hold", "secure-message-review"] as const;
  let currentSearch = "conversationId=direct-1&groupId=group-1&messageId=message-1";
  for (const view of views) {
    const next = new URL(buildMessagingViewUrl("/admin/messages", currentSearch, view), "https://example.test");
    assert.equal(resolveMessagingView(next.searchParams), view);
    currentSearch = next.search.slice(1);
  }
});

test("updates the tab without dropping unrelated parameters or stale Group context", () => {
  const currentSearch = "conversationId=direct-1&groupId=group-1&messageId=message-1&filter=open";
  const next = new URL(buildMessagingViewUrl("/admin/messages", currentSearch, "compliance-reports"), "https://example.test");
  assert.equal(next.searchParams.get("tab"), "compliance-reports");
  assert.equal(next.searchParams.get("conversationId"), "direct-1");
  assert.equal(next.searchParams.get("groupId"), null);
  assert.equal(next.searchParams.get("messageId"), null);
  assert.equal(next.searchParams.get("filter"), "open");
});

test("carries Group Audit Trail and Secure Review context through browser history URLs", () => {
  const audit = new URL(buildMessagingContextUrl("/admin/messages", "filter=open", "group-audit", { groupId: "group-1", action: "message_hidden" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(audit.searchParams), { filter: "open", tab: "group-audit", groupId: "group-1", action: "message_hidden" });
  const review = new URL(buildMessagingContextUrl("/admin/messages", audit.search.slice(1), "secure-message-review", { groupId: "group-1", messageId: "message-1" }), "https://example.test");
  assert.equal(review.searchParams.get("tab"), "secure-message-review");
  assert.equal(review.searchParams.get("groupId"), "group-1");
  assert.equal(review.searchParams.get("messageId"), "message-1");
  assert.equal(review.searchParams.get("action"), null);
});

test("builds validated Compliance-to-Secure-Review navigation and rejects malformed identifiers", () => {
  const review = new URL(buildSecureMessageReviewUrl("/admin/messages", "filter=open", {
    reportId: "11111111-1111-4111-8111-111111111111",
    groupId: "22222222-2222-4222-8222-222222222222",
    messageId: "33333333-3333-4333-8333-333333333333",
  })!, "https://example.test");
  assert.deepEqual(Object.fromEntries(review.searchParams), {
    filter: "open",
    tab: "secure-message-review",
    groupId: "22222222-2222-4222-8222-222222222222",
    messageId: "33333333-3333-4333-8333-333333333333",
    report: "11111111-1111-4111-8111-111111111111",
  });
  assert.equal(buildSecureMessageReviewUrl("/admin/messages", "", { reportId: "not-a-uuid", groupId: "22222222-2222-4222-8222-222222222222", messageId: "33333333-3333-4333-8333-333333333333" }), null);
  assert.equal(buildSecureMessageReviewUrl("/admin/messages", "", { groupId: "22222222-2222-4222-8222-222222222222", messageId: "not-a-uuid" }), null);
});

test("returns from report-origin Secure Review to the selected Compliance report", () => {
  const next = new URL(buildMessagingContextUrl("/admin/messages", "tab=secure-message-review&groupId=22222222-2222-4222-8222-222222222222&messageId=33333333-3333-4333-8333-333333333333", "compliance-reports", { reportId: "11111111-1111-4111-8111-111111111111" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(next.searchParams), { tab: "compliance-reports", report: "11111111-1111-4111-8111-111111111111" });
});

test("clears declined-invitation parameters when returning to My Groups", () => {
  const next = new URL(buildGroupChatNavigationUrl("/admin/messages", "tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined&sentGroupId=group-1&sentRecipientId=user-1&invitationId=invitation-1&filter=open", { mode: "groups" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(next.searchParams), { tab: "groups", filter: "open" });
});

test("selects a Group and clears the previous message and invitation context", () => {
  const next = new URL(buildGroupChatNavigationUrl("/admin/messages", "tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined&messageId=old-message", { mode: "groups", groupId: "group-2" }), "https://example.test");
  assert.equal(next.searchParams.get("tab"), "groups");
  assert.equal(next.searchParams.get("groupId"), "group-2");
  assert.equal(next.searchParams.get("messageId"), null);
  assert.equal(next.searchParams.get("mode"), null);
  assert.equal(next.searchParams.get("sentStatus"), null);
});

test("represents Received, Sent and Provider Verification state in the URL", () => {
  const received = new URL(buildGroupChatNavigationUrl("/admin/messages", "tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined", { mode: "invitations", invitationTab: "received", invitationId: "invitation-1" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(received.searchParams), { tab: "groups", mode: "invitations", invitationTab: "received", invitationId: "invitation-1" });

  const sent = new URL(buildGroupChatNavigationUrl("/admin/messages", received.search.slice(1), { mode: "invitations", invitationTab: "sent", sentStatus: "declined", sentGroupId: "group-1", sentRecipientId: "user-1" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(sent.searchParams), { tab: "groups", mode: "invitations", invitationTab: "sent", sentStatus: "declined", sentGroupId: "group-1", sentRecipientId: "user-1" });

  const verification = new URL(buildGroupChatNavigationUrl("/admin/messages", sent.search.slice(1), { mode: "verification" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(verification.searchParams), { tab: "groups", mode: "verification" });
});

test("represents the authenticated member's submitted-report list and selected detail in the URL", () => {
  const next = new URL(buildGroupChatNavigationUrl("/admin/messages", "tab=groups&mode=invitations&invitationTab=sent", {
    mode: "submitted-reports",
    submittedReportStatus: "resolved",
    submittedReportPage: 3,
    submittedReportId: "11111111-1111-4111-8111-111111111111",
  }), "https://example.test");
  assert.deepEqual(Object.fromEntries(next.searchParams), {
    tab: "groups",
    mode: "submitted-reports",
    submittedReportStatus: "resolved",
    submittedReportPage: "3",
    submittedReportId: "11111111-1111-4111-8111-111111111111",
  });
});

test("preserves a Group message target only when explicitly supplied", () => {
  const next = new URL(buildGroupChatNavigationUrl("/provider/messages", "tab=groups&groupId=group-1&messageId=old-message", { mode: "groups", groupId: "group-2", messageId: "new-message" }), "https://example.test");
  assert.equal(next.pathname, "/provider/messages");
  assert.equal(next.searchParams.get("groupId"), "group-2");
  assert.equal(next.searchParams.get("messageId"), "new-message");
});

test("persists Group search, page, and authorized context filters without dropping unrelated query state", () => {
  const next = new URL(buildGroupChatNavigationUrl("/provider/messages", "tab=groups&filter=open", {
    mode: "groups",
    search: " wellness ",
    page: 3,
    contextType: "training",
    contextId: "training-1",
  }), "https://example.test");
  assert.equal(next.searchParams.get("filter"), "open");
  assert.equal(next.searchParams.get("groupSearch"), "wellness");
  assert.equal(next.searchParams.get("groupPage"), "3");
  assert.equal(next.searchParams.get("contextType"), "training");
  assert.equal(next.searchParams.get("contextId"), "training-1");
});

test("clears incompatible Group filters when navigating to invitations or another Messages view", () => {
  const invitations = new URL(buildGroupChatNavigationUrl("/admin/messages", "tab=groups&groupSearch=wellness&groupPage=2&contextType=event&contextId=event-1", { mode: "invitations", invitationTab: "received" }), "https://example.test");
  assert.equal(invitations.searchParams.get("groupSearch"), null);
  assert.equal(invitations.searchParams.get("contextType"), null);
  const direct = new URL(buildMessagingViewUrl("/admin/messages", invitations.search.slice(1), "direct"), "https://example.test");
  assert.equal(direct.searchParams.get("groupPage"), null);
  assert.equal(direct.searchParams.get("contextId"), null);
});
