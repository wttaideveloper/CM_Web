import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps.ts";
import { buildGroupChatComplianceReportsQuery, normalizeGroupChatComplianceReportList } from "./group-chat-models.ts";

const groupChatRequestResponse = vi.hoisted(() => vi.fn());

vi.mock("@ihp/chat-runtime", () => ({ groupChatRequestResponse }));

import { listGroupChatComplianceReports } from "./group-chat/group-chat.service.ts";

const GROUP_ID = "ebf4aaab-6d70-4aa1-8faa-bca7dfb9b867";
const REPORTER_ID = "ac0fda4a-92b0-42aa-800f-54d18044c979";
const RESOLVED_BY_ID = "2a6d5b42-6e38-4b05-a777-c2d6ac0f6c2a";
const MESSAGE_ID = "95a2d2a3-5ad7-47c4-99d2-831d4ed0de6c";

const openReportWithoutMessage = {
  id: "7597dd3e-8a9e-4477-92d2-188615a8c52e",
  conversation_id: GROUP_ID,
  message_id: null,
  reporter_id: REPORTER_ID,
  reason: "spam",
  details: "",
  status: "open",
  resolution_note: null,
  resolved_by: null,
  resolved_at: null,
  created_at: "2026-11-22T06:48:44.332132",
};

const openMessageReport = {
  ...openReportWithoutMessage,
  id: "16d5d281-ff65-4c1b-8a7b-1ab6ef11eb0f",
  message_id: MESSAGE_ID,
  reason: "privacy",
  details: "Please review this message.",
  created_at: "2026-11-22T06:50:44.332132",
};

const resolvedMessageReport = {
  ...openReportWithoutMessage,
  id: "c173e252-8e9c-4f6e-8a44-ea5d4a7c2d41",
  message_id: MESSAGE_ID,
  reason: "health_information",
  details: null,
  status: "resolved",
  resolution_note: "Reviewed and resolved by Compliance.",
  resolved_by: RESOLVED_BY_ID,
  resolved_at: "2026-11-22T07:15:00Z",
  created_at: "2026-11-22T06:52:44.332132",
};

describe("Group Chat Compliance report responses", () => {
  beforeEach(() => {
    groupChatRequestResponse.mockReset();
  });

  it("accepts the documented items-and-total response without page metadata", () => {
    const parsed = normalizeGroupChatComplianceReportList({
      items: [openReportWithoutMessage, openMessageReport, resolvedMessageReport],
      total: 11,
    });

    expect(parsed).toEqual({
      items: [
        expect.objectContaining({ id: openReportWithoutMessage.id, message_id: null, details: "", status: "open", resolved_at: null }),
        expect.objectContaining({ id: openMessageReport.id, message_id: MESSAGE_ID, details: "Please review this message.", status: "open" }),
        expect.objectContaining({ id: resolvedMessageReport.id, details: null, status: "resolved", resolution_note: resolvedMessageReport.resolution_note, resolved_by: RESOLVED_BY_ID, resolved_at: resolvedMessageReport.resolved_at }),
      ],
      total: 11,
    });
  });

  it("keeps status and Group UUID filters and requested pagination in the API query", () => {
    expect(buildGroupChatComplianceReportsQuery({ status: "open", groupId: GROUP_ID, page: 2, pageSize: 1 })?.toString()).toBe(`page=2&page_size=1&status=open&group_id=${GROUP_ID}`);
    expect(buildGroupChatComplianceReportsQuery({ status: "resolved", groupId: GROUP_ID, page: 3, pageSize: 10 })?.toString()).toBe(`page=3&page_size=10&status=resolved&group_id=${GROUP_ID}`);
  });

  it("preserves total for local pagination when the backend omits page fields", async () => {
    groupChatRequestResponse.mockResolvedValue(new Response(JSON.stringify({ items: [openReportWithoutMessage], total: 11 }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const result = await listGroupChatComplianceReports({ groupId: GROUP_ID, page: 2, pageSize: 1 });

    expect(result.total).toBe(11);
    expect(result.items).toEqual([openReportWithoutMessage]);
    expect(groupChatRequestResponse).toHaveBeenCalledWith(`/groups/reports?page=2&page_size=1&group_id=${GROUP_ID}`, expect.objectContaining({ method: "GET" }));
  });

  it("accepts an empty reports page without inventing pagination or report values", () => {
    expect(normalizeGroupChatComplianceReportList({ items: [], total: 0 })).toEqual({ items: [], total: 0 });
  });

  it("rejects malformed records instead of converting them into an empty list", () => {
    expect(normalizeGroupChatComplianceReportList({ items: [{ ...openReportWithoutMessage, details: 42 }], total: 1 })).toBeNull();
    expect(normalizeGroupChatComplianceReportList({ items: [{ ...openReportWithoutMessage, status: "pending" }], total: 1 })).toBeNull();
    expect(normalizeGroupChatComplianceReportList({ items: [{ ...openReportWithoutMessage, reporter_id: "not-a-uuid" }], total: 1 })).toBeNull();
    expect(normalizeGroupChatComplianceReportList({ items: [{ ...openReportWithoutMessage, resolved_by: "not-a-uuid" }], total: 1 })).toBeNull();
    expect(normalizeGroupChatComplianceReportList({ items: [{ ...openReportWithoutMessage, resolved_at: "not-a-timestamp" }], total: 1 })).toBeNull();
    expect(normalizeGroupChatComplianceReportList({ items: [openReportWithoutMessage], total: 0 })).toBeNull();
  });

  it("formats report timestamps in the viewer timezone", () => {
    const timestamp = "2026-11-22T06:48:44.332132Z";
    expect(formatGroupChatManagementTimestamp(timestamp, { timeZone: "Asia/Kolkata" })).toBe(new Intl.DateTimeFormat(undefined, { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp)));
    expect(formatGroupChatManagementTimestamp(timestamp, { timeZone: "America/New_York" })).toBe(new Intl.DateTimeFormat(undefined, { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp)));
  });
});
