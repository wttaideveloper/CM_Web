/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import SessionTableEditor, { type SessionDraft } from "./SessionTableEditor";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("SessionTableEditor meeting configuration slot", () => {
  it("renders meeting configuration for a new local session without restoring the standalone URL column", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const session: SessionDraft = { client_id: "local-session", session_date: "2026-12-25", title: "New session", description: "", speaker: "", speaker_bio: "", start_time: "10:00", end_time: "11:00", location: "", meeting_link: "" };
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    act(() => root?.render(<QueryClientProvider client={queryClient}><SessionTableEditor mode="manage" eventStart="2026-12-25T09:00" eventEnd="2026-12-25T17:00" sessions={[session]} deliveryMode="online" onSessionsChange={() => undefined} renderSessionMeeting={(draft, persisted) => <button type="button">Configure {draft.title} {String(persisted)}</button>} /></QueryClientProvider>));
    expect(Array.from(container.querySelectorAll("button")).some((button) => button.textContent?.includes("Configure New session false"))).toBe(true);
    expect(container.querySelector("th")?.textContent).not.toContain("Meeting Link");
    expect(container.textContent).not.toContain("Meeting Link");
  });
});
