import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GroupChatReadStatusContent } from "./GroupChatReadStatusContent";

const readSummary = {
  available: true,
  read_count: 1,
  recipient_count: 1,
  all_read: true,
  reason: null,
} as const;

const readStatus = {
  message_id: "message-1",
  seen_by_count: 1,
  recipient_count: 1,
  label: "Read by all recipients",
  seen_by: ["reader-1"],
  readers: [],
} as const;

describe("Group Chat read-status popup content", () => {
  it("keeps aggregate counts visible while detailed status loads", () => {
    const markup = renderToStaticMarkup(<GroupChatReadStatusContent readSummary={readSummary} readStatus={null} readStatusLoading readStatusError={false} readStatusNames={[]} onRetryReadStatus={vi.fn()} />);

    expect(markup).toContain("Read by all recipients");
    expect(markup).toContain("1 of 1 recipients read");
    expect(markup).toContain("Loading reader details...");
    expect(markup).not.toContain("seen");
  });

  it("renders authorized names and neutral unknown-reader fallbacks", () => {
    const markup = renderToStaticMarkup(<GroupChatReadStatusContent readSummary={readSummary} readStatus={readStatus} readStatusLoading={false} readStatusError={false} readStatusNames={["Enterprise Admin Acc", "Group member"]} onRetryReadStatus={vi.fn()} />);

    expect(markup).toContain(">Read by</p>");
    expect(markup).toContain("Enterprise Admin Acc");
    expect(markup).toContain("Group member");
    expect(markup.match(/1 of 1 recipients read/g)).toHaveLength(1);
    expect(markup.match(/Read by all recipients/g)).toHaveLength(1);
    expect(markup).not.toContain("read_at");
  });

  it("preserves aggregate counts when detailed status fails", () => {
    const markup = renderToStaticMarkup(<GroupChatReadStatusContent readSummary={readSummary} readStatus={null} readStatusLoading={false} readStatusError onRetryReadStatus={vi.fn()} />);

    expect(markup).toContain("1 of 1 recipients read");
    expect(markup).toContain("Reader details are unavailable");
    expect(markup).toContain("Try again");
  });

  it("keeps the empty-reader state distinct from an unavailable detail response", () => {
    const markup = renderToStaticMarkup(<GroupChatReadStatusContent readSummary={null} readStatus={{ ...readStatus, seen_by_count: 0, recipient_count: 1, seen_by: [], label: "Not read" }} readStatusLoading={false} readStatusError={false} readStatusNames={[]} onRetryReadStatus={vi.fn()} />);

    expect(markup).toContain("No members have read this message yet.");
    expect(markup).not.toContain("Reader names unavailable.");
  });

  it("keeps the detailed endpoint label and one aggregate when no history summary exists", () => {
    const markup = renderToStaticMarkup(<GroupChatReadStatusContent readSummary={null} readStatus={readStatus} readStatusLoading={false} readStatusError={false} readStatusNames={["Enterprise Admin Acc"]} onRetryReadStatus={vi.fn()} />);

    expect(markup.match(/Read by all recipients/g)).toHaveLength(1);
    expect(markup.match(/1 of 1 recipients read/g)).toHaveLength(1);
    expect(markup).toContain("Enterprise Admin Acc");
    expect(markup).not.toContain("seen");
  });

  it("renders Backend reader names and exact or approximate read times", () => {
    const markup = renderToStaticMarkup(<GroupChatReadStatusContent readSummary={null} readStatus={readStatus} readStatusLoading={false} readStatusError={false} readStatusNames={[]} readStatusMembers={[
      { user_id: "reader-1", name: "Backend Reader", read_at: "2026-12-09T09:24:00Z", read_at_is_approximate: false },
      { user_id: "reader-2", name: "Approximate Reader", read_at: "2026-12-09T09:25:00Z", read_at_is_approximate: true },
    ]} onRetryReadStatus={vi.fn()} />);

    expect(markup).toContain("Backend Reader");
    expect(markup).toContain("Read at");
    expect(markup).toContain("Approximate Reader");
    expect(markup).toContain("Read around");
    expect(markup).toContain('dateTime="2026-12-09T09:24:00Z"');
  });
});
