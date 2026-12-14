import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const useAuth = vi.hoisted(() => vi.fn());
const getGroupChat = vi.hoisted(() => vi.fn());
const getGroupChatOriginalMessage = vi.hoisted(() => vi.fn());
const listGroupChatComplianceGroups = vi.hoisted(() => vi.fn());
const listGroupChatMembers = vi.hoisted(() => vi.fn());

vi.mock("@ihp/auth", () => ({ useAuth }));
vi.mock("./group-chat/group-chat.service.ts", () => ({
  GroupChatApiError: class MockGroupChatApiError extends Error {
    readonly status = 0;
  },
  getGroupChat,
  getGroupChatOriginalMessage,
  listGroupChatComplianceGroups,
  listGroupChatMembers,
}));

let SecureMessageReviewHelp: typeof import("./EnterpriseGroupOriginalMessageReviewScreen.tsx").SecureMessageReviewHelp;
let ReviewResult: typeof import("./EnterpriseGroupOriginalMessageReviewScreen.tsx").ReviewResult;
let EnterpriseGroupOriginalMessageReviewScreen: typeof import("./EnterpriseGroupOriginalMessageReviewScreen.tsx").default;
const GROUP_ID = "22222222-2222-4222-8222-222222222222";
const MESSAGE_ID = "33333333-3333-4333-8333-333333333333";
const REPORT_ID = "11111111-1111-4111-8111-111111111111";

describe("Secure Message Review help", () => {
  beforeAll(async () => {
    vi.stubGlobal("React", React);
    const screen = await import("./EnterpriseGroupOriginalMessageReviewScreen.tsx");
    SecureMessageReviewHelp = screen.SecureMessageReviewHelp;
    ReviewResult = screen.ReviewResult;
    EnterpriseGroupOriginalMessageReviewScreen = screen.default;
  });

  beforeEach(() => {
    useAuth.mockReturnValue({ roles: { tenantRole: "tenant_admin", tenantSlug: "clinic", tenantRbacRoles: [] }, user: { userId: "user-1" } });
    getGroupChat.mockReset();
    getGroupChatOriginalMessage.mockReset();
    listGroupChatComplianceGroups.mockReset();
    listGroupChatMembers.mockReset();
  });

  it("prefills a report target without automatically retrieving secure content", () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
    queryClient.setQueryData(["group-chat", "group", GROUP_ID, "user-1|clinic|tenant_admin"], {
      id: GROUP_ID,
      name: "Review Group",
      my_role: "admin",
      owner: null,
      permissions: { can_view_members: false },
    });

    const markup = renderToStaticMarkup(<QueryClientProvider client={queryClient}><EnterpriseGroupOriginalMessageReviewScreen initialGroupId={GROUP_ID} initialMessageId={MESSAGE_ID} initialReportId={REPORT_ID} /></QueryClientProvider>);

    expect(markup).toContain(MESSAGE_ID);
    expect(markup).toContain("Retrieve Original Message");
    expect(markup).not.toContain("Secure original message");
    expect(getGroupChatOriginalMessage).not.toHaveBeenCalled();
  });

  it("starts collapsed and exposes an accessible button toggle", () => {
    const markup = renderToStaticMarkup(<SecureMessageReviewHelp expanded={false} onToggle={() => undefined} groupId="group-1" />);

    expect(markup).toContain("How to find a message");
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain('aria-controls="secure-message-review-help"');
    expect(markup).not.toContain("Looking for a hidden message?");
  });

  it("keeps the existing instructions and audit navigation when expanded", () => {
    const markup = renderToStaticMarkup(<SecureMessageReviewHelp expanded onToggle={() => undefined} onOpenAudit={() => undefined} groupId="group-1" />);

    expect(markup).toContain('aria-expanded="true"');
    expect(markup).toContain("Looking for a hidden message?");
    expect(markup).toContain("The group and message reference will be filled in automatically.");
    expect(markup).toContain("If you already know the message ID, you can enter it directly below.");
    expect(markup).toContain("Open Group Audit Trail");
  });

  it("renders chronological edit history with explicit before and after content", () => {
    const markup = renderToStaticMarkup(<ReviewResult result={{
      message_id: "7bf2bd3e-0d0c-4a5e-8f8a-1db24a9b4c11",
      sender_id: "24444513-e398-4d0c-9a6d-ee9da7fa19da",
      status: "hidden",
      content: "Original",
      versions: [
        { version: 2, edited_at: "2026-11-22T12:00:00Z", edited_by: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", content_before: "First edit", content_after: "Second edit" },
        { version: 1, edited_at: "2026-11-22T11:00:00Z", edited_by: "24444513-e398-4d0c-9a6d-ee9da7fa19da", content_before: "Original", content_after: "First edit" },
      ],
      current_content: "Second edit",
      hidden_by: null,
      hidden_reason: null,
      hidden_at: null,
      created_at: "2026-11-22T10:00:00Z",
    }} members={[{ user_id: "24444513-e398-4d0c-9a6d-ee9da7fa19da", name: "Provider One", membership_status: "active" }]} />);

    expect(markup.indexOf("Version 1")).toBeLessThan(markup.indexOf("Version 2"));
    expect(markup).toContain("Original message");
    expect(markup).toContain("Before");
    expect(markup).toContain("After");
    expect(markup).toContain("Provider One");
    expect(markup).toContain("Unknown editor");
    expect(markup).toContain("Current message");
    expect(markup).not.toContain("2026-11-22T12:00:00Z");
  });

  it("shows a safe metadata-only message when historical content is absent", () => {
    const markup = renderToStaticMarkup(<ReviewResult result={{
      message_id: "7bf2bd3e-0d0c-4a5e-8f8a-1db24a9b4c11",
      sender_id: "24444513-e398-4d0c-9a6d-ee9da7fa19da",
      status: "hidden",
      content: "Original",
      versions: [{ version: 1, edited_at: "2026-11-22T11:00:00Z", edited_by: "unknown-editor" }],
      current_content: "Current",
      hidden_by: null,
      hidden_reason: null,
      hidden_at: null,
      created_at: "2026-11-22T10:00:00Z",
    }} />);

    expect(markup).toContain("Historical content unavailable; only edit metadata was returned.");
    expect(markup).toContain("Unknown editor");
  });
});
