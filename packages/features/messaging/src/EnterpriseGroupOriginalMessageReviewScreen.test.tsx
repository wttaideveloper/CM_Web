import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@ihp/auth", () => ({ useAuth: vi.fn() }));
vi.mock("./group-chat/group-chat.service.ts", () => ({
  GroupChatApiError: class MockGroupChatApiError extends Error {
    readonly status = 0;
  },
  getGroupChat: vi.fn(),
  getGroupChatOriginalMessage: vi.fn(),
  listGroupChatComplianceGroups: vi.fn(),
  listGroupChatMembers: vi.fn(),
}));

let SecureMessageReviewHelp: typeof import("./EnterpriseGroupOriginalMessageReviewScreen.tsx").SecureMessageReviewHelp;
let ReviewResult: typeof import("./EnterpriseGroupOriginalMessageReviewScreen.tsx").ReviewResult;

describe("Secure Message Review help", () => {
  beforeAll(async () => {
    vi.stubGlobal("React", React);
    const screen = await import("./EnterpriseGroupOriginalMessageReviewScreen.tsx");
    SecureMessageReviewHelp = screen.SecureMessageReviewHelp;
    ReviewResult = screen.ReviewResult;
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
