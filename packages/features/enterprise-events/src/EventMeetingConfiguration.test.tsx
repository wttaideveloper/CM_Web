/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import EventMeetingConfiguration, { buildEventMeetingUpdate, defaultEventMeetingConfiguration, usableMeetingProvider, type EventMeetingConfigurationValue } from "./EventMeetingConfiguration";

const providers = {
  items: [
    { provider: "google_meet", label: "Google Meet", platform_enabled: true, configured: true, can_connect: true, status: "connected", account_email: null, account_name: null, connected_at: null, is_default: true },
    { provider: "zoom", label: "Zoom", platform_enabled: true, configured: true, can_connect: true, status: "reconnect_needed", account_email: null, account_name: null, connected_at: null, is_default: false },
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

describe("EventMeetingConfiguration", () => {
  it("uses enterprise default for a usable automatic default and filters unavailable providers", () => {
    expect(defaultEventMeetingConfiguration(providers)).toEqual({ provider: null, autoGenerate: true, manualLink: "" });
    expect(usableMeetingProvider(providers.items[0])).toBe(true);
    expect(usableMeetingProvider(providers.items[1])).toBe(false);
    expect(usableMeetingProvider(providers.items[2])).toBe(false);
  });

  it("preserves omitted, false, null and empty manual-link semantics", () => {
    const initial: EventMeetingConfigurationValue = { provider: "google_meet", autoGenerate: false, manualLink: "https://manual.example" };
    expect(buildEventMeetingUpdate("edit", { provider: "google_meet", autoGenerate: false, manualLink: "" }, initial, false)).toEqual({ manual_link: "" });
    expect(buildEventMeetingUpdate("edit", { provider: "google_meet", autoGenerate: true, manualLink: "" }, initial, true)).toEqual({ auto_generate: true, manual_link: null });
    expect(buildEventMeetingUpdate("edit", initial, initial, false)).toEqual({});
    expect(buildEventMeetingUpdate("create", { provider: null, autoGenerate: false, manualLink: "" }, initial, false)).toEqual({ provider: null, auto_generate: false, manual_link: "" });
  });

  it("requires explicit confirmation before clearing a manual link", async () => {
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
    const onChange = vi.fn();
    await act(async () => { root?.render(<EventMeetingConfiguration mode="edit" value={{ provider: null, autoGenerate: false, manualLink: "https://manual.example" }} providers={providers} onChange={onChange} />); });
    const checkbox = container.querySelector("input[type='checkbox']") as HTMLInputElement;
    await act(async () => { checkbox.click(); });
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => { (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Clear link and continue") as HTMLButtonElement).click(); });
    expect(onChange).toHaveBeenCalledWith({ provider: null, autoGenerate: true, manualLink: "" });
    expect(container.textContent).toContain("A meeting link will be generated automatically when this event is published. No manual link is required.");
  });
});
