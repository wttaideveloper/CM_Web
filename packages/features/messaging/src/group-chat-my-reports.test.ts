import { strict as assert } from "node:assert";
import test from "node:test";
import { buildMyGroupChatReportsQuery, normalizeMyGroupChatReport, normalizeMyGroupChatReportList } from "./group-chat-models.ts";
import { groupChatMyReportDetailQueryKey, groupChatMyReportsQueryKey } from "./group-chat-my-reports.ts";

const reportId = "11111111-1111-4111-8111-111111111111";
const groupId = "22222222-2222-4222-8222-222222222222";
const messageId = "33333333-3333-4333-8333-333333333333";
const baseReport = { id: reportId, group_id: groupId, group_name: null, report_type: "message", message_id: messageId, reason: "spam", details: null, status: "resolved", submitted_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-02T10:00:00Z", resolution_summary: null };

test("builds the documented member report filters and rejects invalid pagination", () => {
  assert.equal(buildMyGroupChatReportsQuery({ status: "open", page: 2, pageSize: 100 })?.toString(), "page=2&page_size=100&status=open");
  assert.equal(buildMyGroupChatReportsQuery({ page: 0 }), null);
  assert.equal(buildMyGroupChatReportsQuery({ pageSize: 101 }), null);
  assert.equal(buildMyGroupChatReportsQuery({ status: "unknown" as never }), null);
});

test("normalizes null group names, optional resolution, and reporter-visible history", () => {
  const report = normalizeMyGroupChatReport({ ...baseReport, history: [{ status: "open", at: "2026-12-01T10:00:00Z" }, { status: "resolved", at: "2026-12-02T10:00:00Z" }] });
  assert.deepEqual(report?.group_name, null);
  assert.equal(report?.resolution_summary, null);
  assert.equal(report?.history?.length, 2);
  assert.equal(normalizeMyGroupChatReport({ ...baseReport, status: "private", history: [{ status: "open", at: "not-a-date" }] }), null);
});

test("normalizes paginated responses and rejects malformed report entries", () => {
  const page = normalizeMyGroupChatReportList({ items: [baseReport], total: 1, page: 1, page_size: 20 });
  assert.equal(page?.items[0]?.id, reportId);
  assert.equal(normalizeMyGroupChatReportList({ items: [{ ...baseReport, id: "not-a-uuid" }], total: 1, page: 1, page_size: 20 }), null);
});

test("scopes report caches by account and tenant", () => {
  assert.notDeepEqual(groupChatMyReportsQueryKey("user-a", "tenant-a", "", 1), groupChatMyReportsQueryKey("user-b", "tenant-a", "", 1));
  assert.notDeepEqual(groupChatMyReportsQueryKey("user-a", "tenant-a", "", 1), groupChatMyReportsQueryKey("user-a", "tenant-b", "", 1));
  assert.deepEqual(groupChatMyReportDetailQueryKey("user-a", "tenant-a", reportId).slice(0, 4), ["group-chat", "my-reports", "user-a", "tenant-a"]);
  assert.equal(groupId.length, 36);
  assert.equal(messageId.length, 36);
});
