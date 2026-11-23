import { strict as assert } from "node:assert";
import test from "node:test";
import { buildMessagingContextUrl, buildMessagingViewUrl, resolveMessagingView } from "./enterprise-messaging-navigation.ts";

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

test("updates the tab without dropping existing direct or Group notification parameters", () => {
  const currentSearch = "conversationId=direct-1&groupId=group-1&messageId=message-1&filter=open";
  const next = new URL(buildMessagingViewUrl("/admin/messages", currentSearch, "compliance-reports"), "https://example.test");
  assert.equal(next.searchParams.get("tab"), "compliance-reports");
  assert.equal(next.searchParams.get("conversationId"), "direct-1");
  assert.equal(next.searchParams.get("groupId"), "group-1");
  assert.equal(next.searchParams.get("messageId"), "message-1");
  assert.equal(next.searchParams.get("filter"), "open");
});

test("carries Group Audit Trail and Secure Review context through browser history URLs", () => {
  const audit = new URL(buildMessagingContextUrl("/admin/messages", "filter=open", "group-audit", { groupId: "group-1", action: "message_hidden" }), "https://example.test");
  assert.deepEqual(Object.fromEntries(audit.searchParams), { filter: "open", tab: "group-audit", groupId: "group-1", action: "message_hidden" });
  const review = new URL(buildMessagingContextUrl("/admin/messages", audit.search.slice(1), "secure-message-review", { groupId: "group-1", messageId: "message-1" }), "https://example.test");
  assert.equal(review.searchParams.get("tab"), "secure-message-review");
  assert.equal(review.searchParams.get("groupId"), "group-1");
  assert.equal(review.searchParams.get("messageId"), "message-1");
  assert.equal(review.searchParams.get("action"), "message_hidden");
});
