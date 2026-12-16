import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const useAuth = vi.hoisted(() => vi.fn());
const listGroupChatComplianceReports = vi.hoisted(() => vi.fn());
const updateGroupChatComplianceReport = vi.hoisted(() => vi.fn());

vi.mock("@ihp/auth", () => ({ useAuth }));
vi.mock("./group-chat/group-chat.service.ts", () => ({
  GroupChatApiError: class MockGroupChatApiError extends Error {
    readonly status = 0;
  },
  listGroupChatComplianceReports,
  updateGroupChatComplianceReport,
}));

const QUERY_KEY_PREFIX = ["group-chat", "compliance-reports", "user-1|clinic|tenant_admin"] as const;
const report = {
  id: "7597dd3e-8a9e-4477-92d2-188615a8c52e",
  conversation_id: "ebf4aaab-6d70-4aa1-8faa-bca7dfb9b867",
  message_id: null,
  reporter_id: "ac0fda4a-92b0-42aa-800f-54d18044c979",
  reason: "spam",
  details: "",
  status: "open" as const,
  resolution_note: null,
  resolved_by: null,
  resolved_at: null,
  created_at: "2026-11-22T06:48:44.332132",
};
const messageReport = { ...report, id: "11111111-1111-4111-8111-111111111111", conversation_id: "22222222-2222-4222-8222-222222222222", message_id: "33333333-3333-4333-8333-333333333333" };

let EnterpriseGroupComplianceReportsScreen: typeof import("./EnterpriseGroupComplianceReportsScreen.tsx").default;

function renderScreen(data?: { items: typeof report[]; total: number }, error?: Error, initialReportId = "", onOpenSecureReview?: (reportId: string, groupId: string, messageId: string) => void): string {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  const queryKey = [...QUERY_KEY_PREFIX, "", "", 1, 25];
  if (data) queryClient.setQueryData(queryKey, data);
  if (error) {
    const query = queryClient.getQueryCache().build(queryClient, { queryKey, queryFn: listGroupChatComplianceReports, retry: false, retryOnMount: false });
    query.setState({ ...query.state, status: "error", fetchStatus: "idle", error });
  }
  return renderToStaticMarkup(<QueryClientProvider client={queryClient}><EnterpriseGroupComplianceReportsScreen initialReportId={initialReportId} onOpenSecureReview={onOpenSecureReview} /></QueryClientProvider>);
}

describe("Enterprise Group Compliance Reports screen", () => {
  beforeAll(async () => {
    vi.stubGlobal("React", React);
    EnterpriseGroupComplianceReportsScreen = (await import("./EnterpriseGroupComplianceReportsScreen.tsx")).default;
  });

  beforeEach(() => {
    useAuth.mockReturnValue({ roles: { tenantRole: "tenant_admin", tenantSlug: "clinic", tenantRbacRoles: [] }, user: { userId: "user-1" } });
    listGroupChatComplianceReports.mockReset();
    listGroupChatComplianceReports.mockReturnValue(new Promise(() => undefined));
    updateGroupChatComplianceReport.mockReset();
  });

  it("renders the report list and derives pagination from total when page metadata is absent", () => {
    const markup = renderScreen({ items: [report], total: 26 });

    expect(markup).toContain("26 total reports");
    expect(markup).toContain("Group report");
    expect(markup).toContain("Page 1 of 2");
  });

  it("keeps loading and empty states distinct", () => {
    expect(renderScreen()).toContain("Loading Compliance reports...");
    expect(renderScreen({ items: [], total: 0 })).toContain("No Compliance reports match these filters.");
  });

  it("keeps the invalid-response error state distinct from empty data", () => {
    expect(renderScreen(undefined, new Error("The Compliance reports response was invalid."))).toContain("The Compliance reports response was invalid.");
  });

  it("selects a validated report from the currently loaded authorized results", () => {
    const markup = renderScreen({ items: [report], total: 1 }, undefined, report.id);

    expect(markup).toContain("Report details");
    expect(markup).toContain("Reason");
    expect(markup).toContain("Spam");
  });

  it("shows Secure Message Review only for a valid selected message report", () => {
    const openReview = vi.fn();
    const markup = renderScreen({ items: [messageReport], total: 1 }, undefined, messageReport.id, openReview);

    expect(markup).toContain("Review reported message");
    expect(markup).toContain("Use the audited secure-review flow");
  });

  it("does not offer Secure Message Review for a Group report", () => {
    const markup = renderScreen({ items: [report], total: 1 }, undefined, report.id, vi.fn());

    expect(markup).not.toContain("Review reported message");
  });

  it("keeps the Compliance list safe when the requested report is not on the current page", () => {
    const markup = renderScreen({ items: [report], total: 26 }, undefined, "11111111-1111-4111-8111-111111111111");

    expect(markup).toContain("The requested report is not available in the current results.");
    expect(markup).toContain("Select a report to review its details.");
  });
});
