/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({
  getEventSessionMeetings: vi.fn(),
  getEventMeeting: vi.fn(),
  getMeetingProviders: vi.fn(),
  updateEventSessionMeeting: vi.fn(),
  generateEventSessionMeeting: vi.fn(),
  deleteGeneratedEventSessionMeeting: vi.fn(),
}));

vi.mock("@ihp/enterprise-settings", () => ({
  getEventSessionMeetings: mocks.getEventSessionMeetings,
  getEventMeeting: mocks.getEventMeeting,
  getMeetingProviders: mocks.getMeetingProviders,
  updateEventSessionMeeting: mocks.updateEventSessionMeeting,
  generateEventSessionMeeting: mocks.generateEventSessionMeeting,
  deleteGeneratedEventSessionMeeting: mocks.deleteGeneratedEventSessionMeeting,
  meetingIntegrationErrorMessage: (error: unknown) => error instanceof Error ? error.message : "Meeting Integration is unavailable.",
  meetingIntegrationQueryKeys: { providers: ["meeting-integrations", "providers"], event: (eventId: string) => ["meeting-integrations", "events", eventId], eventSessions: (eventId: string) => ["meeting-integrations", "events", eventId, "sessions"] },
}));

import EventSessionMeetingManagementSection from "./EventSessionMeetingManagementSection";

const providers = { items: [{ provider: "google_meet", label: "Google Meet", platform_enabled: true, configured: true, can_connect: true, status: "connected", account_email: null, account_name: null, connected_at: null, is_default: true }], default_provider: "google_meet", auto_generate: true } as const;
const event = { id: "event-1", delivery_mode: "online", modules: { online_meeting: true }, sessions: [{ id: "session-1", session_date: "2026-12-20", title: "First session", speaker: "Dr A", start_time: "09:00", end_time: "10:00", location: null, meeting_link: null }] } as never;
const baseMeeting = { kind: "event_session", resource_id: "event-1", session_id: "session-1", title: "First session", virtual: true, provider: "google_meet", provider_label: "Google Meet", auto_generate: true, connection_status: "connected", manual_link: null, meeting_link: null, link_source: "none", status: "failed", last_error: "Provider rejected the request.", attempts: 2, passcode: null, dial_in: null, generated_at: null } as const;
const eventMeeting = { kind: "event", resource_id: "event-1", provider: "zoom", provider_label: "Zoom", auto_generate: true, connection_status: "connected", manual_link: null, meeting_link: "https://zoom.example/event", link_source: "generated", status: "created", passcode: null, dial_in: null, last_error: null, attempts: 0, generated_at: null };

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

async function renderSection(nextEvent = event) {
  container = document.createElement("div"); document.body.appendChild(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }); root = createRoot(container);
  await act(async () => { root?.render(<QueryClientProvider client={queryClient}><EventSessionMeetingManagementSection event={nextEvent} /></QueryClientProvider>); });
  await act(async () => { await vi.waitFor(() => expect(container?.textContent).not.toContain("Loading session meeting settings...")); });
}

beforeEach(() => {
  mocks.getEventSessionMeetings.mockResolvedValue({ items: [{ ...baseMeeting }] }); mocks.getEventMeeting.mockResolvedValue(eventMeeting); mocks.getMeetingProviders.mockResolvedValue({ ...providers, items: [...providers.items, { provider: "zoom", label: "Zoom", platform_enabled: true, configured: true, can_connect: true, status: "connected", account_email: null, account_name: null, connected_at: null, is_default: false }] });
  mocks.updateEventSessionMeeting.mockResolvedValue({ ...baseMeeting, status: "none", last_error: null });
  mocks.generateEventSessionMeeting.mockResolvedValue({ ...baseMeeting, status: "created", link_source: "generated", meeting_link: "https://generated.example/session-1", last_error: null, generated_at: "2026-12-20T09:08:00Z" });
  mocks.deleteGeneratedEventSessionMeeting.mockResolvedValue({ ...baseMeeting, status: "none", link_source: "none", meeting_link: null, last_error: null });
});

afterEach(() => { if (root) act(() => root?.unmount()); container?.remove(); root = null; container = null; vi.restoreAllMocks(); });

describe("EventSessionMeetingManagementSection", () => {
  it("loads session details, exposes retry and protects independent session links", async () => {
    await renderSection();
    expect(mocks.getEventSessionMeetings).toHaveBeenCalledWith("event-1", expect.anything());
    expect(container?.textContent).toContain("First session"); expect(container?.textContent).toContain("Google Meet");
    const expand = Array.from(container?.querySelectorAll("button[aria-expanded]") ?? []).find((button) => button.textContent?.includes("Show details")) as HTMLButtonElement;
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    expect(container?.textContent).toContain("Dr A");
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Configure meeting")).toBe(true);
    act(() => expand.click());
    expect(expand.getAttribute("aria-expanded")).toBe("true");
    expect(container?.textContent).toContain("Provider rejected the request.");
    act(() => expand.click());
    expect(container?.textContent).not.toContain("Provider rejected the request.");
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    expect(container?.textContent).toContain("Retry generation");
    const retry = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Retry generation") as HTMLButtonElement;
    await act(async () => { retry.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.generateEventSessionMeeting).toHaveBeenCalledWith("event-1", "session-1");
  });

  it("does not request or render session meeting management for in-person Events", async () => {
    await renderSection({ ...event, delivery_mode: "in_person" });
    expect(container?.textContent).toBe(""); expect(mocks.getEventSessionMeetings).not.toHaveBeenCalled(); expect(mocks.getMeetingProviders).not.toHaveBeenCalled();
  });

  it("renders persisted sessions that have no separate meeting resource", async () => {
    mocks.getEventSessionMeetings.mockResolvedValueOnce({ items: [] });
    await renderSection();
    expect(container?.textContent).toContain("First session");
    expect(container?.textContent).toContain("No separate meeting");
  });

  it("preserves manual-link precedence and invalidates Event and session queries after save", async () => {
    mocks.getEventSessionMeetings.mockResolvedValueOnce({ items: [{ ...baseMeeting, manual_link: "https://manual.example/session-1", meeting_link: "https://generated.example/session-1", status: "manual", link_source: "manual", auto_generate: false, last_error: null }] });
    await renderSection();
    const expand = Array.from(container?.querySelectorAll("button[aria-expanded]") ?? []).find((button) => button.textContent?.includes("Show details")) as HTMLButtonElement;
    act(() => expand.click());
    expect(container?.querySelector("a[href='https://manual.example/session-1']")).not.toBeNull(); expect(container?.querySelector("a[href='https://generated.example/session-1']")).toBeNull();
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    const modeSelect = container?.querySelector("select[aria-label='Session meeting mode']") as HTMLSelectElement;
    act(() => { modeSelect.value = "none"; modeSelect.dispatchEvent(new Event("change", { bubbles: true })); });
    act(() => (Array.from(document.body.querySelectorAll("[role='alertdialog'] button")).find((button) => button.textContent === "Continue") as HTMLButtonElement).click());
    const save = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement;
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await act(async () => { save.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateEventSessionMeeting).toHaveBeenCalledWith("event-1", "session-1", { manual_link: "" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["meeting-integrations", "events", "event-1", "sessions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events", "detail", "event-1"] });
  });

  it("treats a manual link as effective when the backend intentionally also reports auto_generate true", async () => {
    mocks.getEventSessionMeetings.mockResolvedValueOnce({ items: [{ ...baseMeeting, manual_link: "https://manual.example/session-1", meeting_link: "https://generated.example/session-1", status: "manual", link_source: "manual", auto_generate: true, last_error: null }] });
    await renderSection();
    expect(container?.textContent).toContain("Manual link in use");
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    expect((container?.querySelector("select[aria-label='Session meeting mode']") as HTMLSelectElement).value).toBe("manual");
    expect(container?.textContent).toContain("Manual meeting link");
    const selects = container?.querySelectorAll("select") ?? [];
    const mode = selects[0] as HTMLSelectElement;
    act(() => { mode.value = "automatic"; mode.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { (Array.from(document.body.querySelectorAll("[role='alertdialog'] button")).find((button) => button.textContent === "Continue") as HTMLButtonElement).click(); });
    const provider = container?.querySelectorAll("select")[1] as HTMLSelectElement;
    act(() => { provider.value = "zoom"; provider.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement).click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateEventSessionMeeting).toHaveBeenCalledWith("event-1", "session-1", { provider: "zoom", manual_link: null });
  });

  it("offers the persisted Event provider while keeping the session provider independent", async () => {
    await renderSection();
    expect(mocks.getEventMeeting).toHaveBeenCalledWith("event-1", expect.anything());
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    const provider = container?.querySelectorAll("select")[1] as HTMLSelectElement;
    expect(Array.from(provider.options).map((option) => option.textContent)).toContain("Event provider (Zoom)");
    expect(Array.from(provider.options).map((option) => option.textContent)).toContain("Enterprise default");
    expect(provider.value).toBe("google_meet");
    act(() => { provider.value = "zoom"; provider.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement).click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateEventSessionMeeting).toHaveBeenCalledWith("event-1", "session-1", { provider: "zoom" });
  });

  it("stops writes when a response item has no session ID", async () => {
    mocks.getEventSessionMeetings.mockResolvedValueOnce({ items: [{ ...baseMeeting, session_id: null }] });
    await renderSection();
    expect(container?.textContent).toContain("did not include a session ID"); expect(container?.querySelector("button")).toBeNull();
  });
});
