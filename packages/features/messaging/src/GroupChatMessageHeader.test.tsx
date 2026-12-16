import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import GroupChatMessageHeader from "./GroupChatMessageHeader";

describe("Group Chat message header layout", () => {
  it("keeps long sender names available for two-line wrapping while retaining edited metadata", () => {
    const senderName = "Enterprise Administrator With A Long Display Name";
    const markup = renderToStaticMarkup(<GroupChatMessageHeader senderName={senderName} isOwnMessage={false} isEdited isPinned unavailable={false} createdAt="2026-12-06T10:16:00Z" compactTime="2:16 pm" fullTime="6 Dec 2026, 2:16 pm" readStatusEligible readStatusOpen={false} hasReadStatus readStatusTick="✓✓" readStatusTickClass="text-[#cbd5d1]" readStatusTriggerRef={{ current: null }} onToggleReadStatus={vi.fn()} />);

    expect(markup).toContain(senderName);
    expect(markup).toContain("line-clamp-2");
    expect(markup).toContain("break-words");
    expect(markup).toContain("Edited");
    expect(markup).toContain("2:16 pm");
    expect(markup).toContain("View message info");
  });

  it("keeps short unedited headers compact without rendering read controls unnecessarily", () => {
    const markup = renderToStaticMarkup(<GroupChatMessageHeader senderName="Ava" isOwnMessage readStatusEligible={false} isEdited={false} isPinned={false} unavailable={false} createdAt="2026-12-06T10:16:00Z" compactTime="2:16 pm" fullTime="6 Dec 2026, 2:16 pm" readStatusOpen={false} hasReadStatus={false} readStatusTick="✓" readStatusTickClass="text-[#d8f3e4]" readStatusTriggerRef={{ current: null }} onToggleReadStatus={vi.fn()} />);

    expect(markup).toContain(">Ava</span>");
    expect(markup).toContain("2:16 pm");
    expect(markup).not.toContain("Edited");
    expect(markup).not.toContain("View message info");
  });
});
