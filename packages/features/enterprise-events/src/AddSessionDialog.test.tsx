/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AddSessionDialog } from "./EventDetailsScreen";

let root: Root | null = null;
let host: HTMLDivElement | null = null;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function render(deliveryMode: string, mode: "add" | "edit" = "edit") {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const onClose = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => root?.render(<QueryClientProvider client={client}><AddSessionDialog mode={mode} initialSession={mode === "edit" ? { id: "session-1", title: "Lesson", session_date: "2026-12-25", start_time: "10:00", end_time: "11:00", meeting_link: "https://manual.example" } as never : null} startDate="2026-12-25" endDate="2026-12-25" deliveryMode={deliveryMode} meetingEligible={deliveryMode === "online" || deliveryMode === "hybrid"} meetingValue={{ provider: "google_meet", autoGenerate: false, manualLink: "https://manual.example" }} onMeetingChange={vi.fn()} persistedMeeting={{ kind: "event_session", resource_id: "event-1", session_id: "session-1", virtual: true, provider: "google_meet", auto_generate: true, connection_status: "disconnected", status: "manual", link_source: "manual", manual_link: "https://manual.example", meeting_link: "https://manual.example" }} onEditMeetingSave={vi.fn()} isPending={false} error={null} onClose={onClose} onSubmit={vi.fn()} /></QueryClientProvider>));
  return { onClose };
}

describe("AddSessionDialog meeting integration", () => {
  it.each(["online", "hybrid"])("offers persisted meeting configuration for %s Edit Session without replacing the manual link", (deliveryMode) => {
    render(deliveryMode);
    expect(host?.textContent).toContain("Manual link configured");
    expect(host?.querySelector("input[type='url']")).toBeNull();
    expect(Array.from(host?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Configure meeting")).toBe(true);
    expect(host?.textContent).not.toContain("Connected");
  });

  it("does not offer meeting configuration for In-person Events", () => {
    render("in_person");
    expect(Array.from(host?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Configure meeting")).toBe(false);
  });

  it("keeps Cancel enabled with no session edits and discards them on close", () => {
    const { onClose } = render("online");
    const cancel = Array.from(host?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Cancel") as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
    act(() => cancel.click());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("keeps meeting configuration available while adding a session in the wizard flow", () => {
    render("hybrid", "add");
    expect(Array.from(host?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Configure meeting")).toBe(true);
  });
});
