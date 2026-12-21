/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import EventSessionMeetingControl, { buildSessionMeetingUpdate, resolvePersistedSessionId, sessionIdentityFingerprint, sessionMeetingSummary } from "./EventSessionMeetingControl";

const providers = {
  items: [
    { provider: "google_meet", label: "Google Meet", platform_enabled: true, configured: true, can_connect: true, status: "connected", account_email: null, account_name: null, connected_at: null, is_default: true },
    { provider: "zoom", label: "Zoom", platform_enabled: true, configured: true, can_connect: true, status: "connected", account_email: null, account_name: null, connected_at: null, is_default: false },
    { provider: "teams", label: "Microsoft Teams", platform_enabled: false, configured: true, can_connect: true, status: "connected", account_email: null, account_name: null, connected_at: null, is_default: false },
  ],
  default_provider: "google_meet",
  auto_generate: true,
} as const;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

function render(value: Parameters<typeof EventSessionMeetingControl>[0]) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<EventSessionMeetingControl {...value} />));
}

describe("EventSessionMeetingControl", () => {
  it("preserves omitted, false, null and empty-link update semantics", () => {
    const initial = { provider: "google_meet" as const, autoGenerate: false, manualLink: "https://manual.example" };
    expect(buildSessionMeetingUpdate(initial, initial)).toEqual({});
    expect(buildSessionMeetingUpdate({ ...initial, manualLink: "" }, initial)).toEqual({ manual_link: "" });
    expect(buildSessionMeetingUpdate({ ...initial, provider: null, autoGenerate: true, manualLink: "" }, initial, true)).toEqual({ provider: null, auto_generate: true, manual_link: null });
  });

  it("summarizes pending automatic, generated, failed, manual and unconfigured session modes", () => {
    const value = { provider: "google_meet" as const, autoGenerate: true, manualLink: "" };
    expect(sessionMeetingSummary(value)).toBe("Automatic · Google Meet");
    expect(sessionMeetingSummary({ ...value, autoGenerate: false }, { kind: "event_session", resource_id: "e", session_id: "s", virtual: true, auto_generate: false, connection_status: "connected", status: "manual", link_source: "manual", manual_link: "https://m.example" })).toBe("Manual link in use");
    expect(sessionMeetingSummary(value, { kind: "event_session", resource_id: "e", session_id: "s", virtual: true, provider: "google_meet", auto_generate: true, connection_status: "connected", status: "manual", link_source: "manual", manual_link: "https://m.example" })).toBe("Manual link in use");
    expect(sessionMeetingSummary(value, { kind: "event_session", resource_id: "e", session_id: "s", virtual: true, provider: "google_meet", auto_generate: true, connection_status: "connected", status: "created", link_source: "generated" })).toBe("Meeting generated");
    expect(sessionMeetingSummary(value, { kind: "event_session", resource_id: "e", session_id: "s", virtual: true, provider: "google_meet", auto_generate: true, connection_status: "connected", status: "failed", link_source: "none" })).toBe("Generation failed");
    expect(sessionMeetingSummary({ provider: null, autoGenerate: false, manualLink: "" })).toBe("No separate meeting — attendees use the Event's meeting, if available.");
    expect(sessionMeetingSummary({ provider: null, autoGenerate: false, manualLink: "" }, { kind: "event_session", resource_id: "e", session_id: "s", virtual: true, provider: "zoom", auto_generate: false, connection_status: "connected", status: "created", link_source: "generated" })).toBe("Generated meeting retained; automatic generation off");
  });

  it("matches reordered persisted sessions by identity and refuses ambiguous matches", () => {
    const first = { id: "session-a", session_date: "2026-12-20", title: "First", start_time: "09:00", end_time: "10:00", speaker: "A" };
    const second = { id: "session-b", session_date: "2026-12-20", title: "Second", start_time: "11:00", end_time: "12:00", speaker: "B" };
    expect(resolvePersistedSessionId({ ...second, id: undefined }, [second, first])).toBe("session-b");
    expect(sessionIdentityFingerprint(first)).toBe(sessionIdentityFingerprint({ ...first, id: undefined }));
    expect(() => resolvePersistedSessionId({ ...first, id: undefined }, [first, { ...first, id: "session-c" }])).toThrow(/unambiguously/);
  });

  it("shows connected providers, enterprise default and the Event provider convenience option", () => {
    render({ sessionLabel: "Second", value: { provider: null, autoGenerate: true, manualLink: "" }, providers, eventProvider: "zoom" });
    act(() => (container?.querySelector("button") as HTMLButtonElement).click());
    const select = container?.querySelectorAll("select")[1] as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(["Enterprise default", "Event provider (Zoom)", "Google Meet", "Zoom"]);
    expect(Array.from(select.options).some((option) => option.textContent?.includes("Microsoft Teams"))).toBe(false);
  });

  it("uses one mode selector and does not require a provider for a manual URL", () => {
    const onSave = vi.fn();
    render({ sessionLabel: "Independent session", value: { provider: null, autoGenerate: false, manualLink: "" }, onSave });
    act(() => (container?.querySelector("button") as HTMLButtonElement).click());
    const mode = container?.querySelector("select[aria-label='Session meeting mode']") as HTMLSelectElement;
    expect(Array.from(mode.options).map((option) => option.textContent)).toEqual(["No separate meeting", "Manual meeting link", "Automatically generate meeting"]);
    act(() => { mode.value = "manual"; mode.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(container?.textContent).toContain("This session uses its configured manual link.");
    expect(container?.querySelector("input[type='url']")).not.toBeNull();
    expect(container?.querySelector("select[aria-label='Meeting provider']")).toBeNull();
    const url = container?.querySelector("input[type='url']") as HTMLInputElement;
    act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(url, "https://manual.example/session"); url.dispatchEvent(new Event("input", { bubbles: true })); });
    const save = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement;
    act(() => save.click());
    expect(onSave).toHaveBeenCalledWith({ provider: null, autoGenerate: false, manualLink: "https://manual.example/session" });
  });

  it("explains Event meeting fallback and preserves a generated meeting after automatic mode is disabled", () => {
    render({ sessionLabel: "Fallback session", value: { provider: null, autoGenerate: false, manualLink: "" } });
    act(() => (container?.querySelector("button") as HTMLButtonElement).click());
    expect(container?.textContent).toContain("Configure how attendees join this session.");
    expect(container?.textContent).toContain("No separate meeting — attendees use the Event's meeting, if available.");

    if (root) act(() => root?.unmount());
    container?.remove();
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
    act(() => root?.render(<EventSessionMeetingControl sessionLabel="Retained session" value={{ provider: "zoom", autoGenerate: false, manualLink: "" }} persistedMeeting={{ kind: "event_session", resource_id: "e", session_id: "s", virtual: true, provider: "zoom", auto_generate: false, connection_status: "connected", status: "created", link_source: "generated", meeting_link: "https://generated.example/session" }} />));
    expect(container?.textContent).toContain("Generated meeting retained; automatic generation off");
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    expect(container?.textContent).toContain("Automatic generation off");
    expect(container?.textContent).toContain("The existing session meeting remains available until you explicitly delete it.");
    expect(container?.querySelector("a[href='https://generated.example/session']")).not.toBeNull();
  });

  it("uses the shared confirmation dialog before clearing a manual link and preserves protected links", () => {
    const onSave = vi.fn();
    render({ sessionLabel: "Protected", value: { provider: "google_meet", autoGenerate: false, manualLink: "protected" }, providers, onSave });
    act(() => (container?.querySelector("button") as HTMLButtonElement).click());
    const protectedMode = container?.querySelector("select[aria-label='Session meeting mode']") as HTMLSelectElement;
    expect(protectedMode.disabled).toBe(true);
    expect((container?.querySelector("input[type='url']") as HTMLInputElement).disabled).toBe(true);
    expect(container?.querySelector("a[href='protected']")).toBeNull();

    const regularSave = vi.fn();
    if (root) act(() => root?.unmount());
    container?.remove();
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
    act(() => root?.render(<EventSessionMeetingControl sessionLabel="Manual" value={{ provider: null, autoGenerate: false, manualLink: "https://manual.example" }} providers={providers} onSave={regularSave} />));
    act(() => (container?.querySelector("button") as HTMLButtonElement).click());
    const mode = container?.querySelector("select[aria-label='Session meeting mode']") as HTMLSelectElement;
    act(() => { mode.value = "automatic"; mode.dispatchEvent(new Event("change", { bubbles: true })); });
    const confirmation = document.body.querySelector('[role="alertdialog"]') as HTMLDivElement;
    expect(confirmation?.textContent).toContain("The existing manual link will be cleared");
    expect(confirmation.parentElement?.className).toContain("z-[100]");
    act(() => (Array.from(document.body.querySelectorAll('[role="alertdialog"] button')).find((button) => button.textContent === "Cancel") as HTMLButtonElement).click());
    expect((container?.querySelector("select[aria-label='Session meeting mode']") as HTMLSelectElement).value).toBe("manual");
    expect(regularSave).not.toHaveBeenCalled();
  });
});
