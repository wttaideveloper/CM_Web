/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({
  getEventMeeting: vi.fn(),
  getMeetingProviders: vi.fn(),
  updateEventMeeting: vi.fn(),
  generateEventMeeting: vi.fn(),
  deleteGeneratedEventMeeting: vi.fn(),
}));

vi.mock("@ihp/enterprise-settings", () => ({
  deleteGeneratedEventMeeting: mocks.deleteGeneratedEventMeeting,
  generateEventMeeting: mocks.generateEventMeeting,
  getEventMeeting: mocks.getEventMeeting,
  getMeetingProviders: mocks.getMeetingProviders,
  meetingIntegrationErrorMessage: (error: unknown) => error instanceof Error ? error.message : "Meeting Integration is unavailable.",
  meetingIntegrationQueryKeys: {
    providers: ["meeting-integrations", "providers"],
    event: (eventId: string) => ["meeting-integrations", "events", eventId],
  },
  updateEventMeeting: mocks.updateEventMeeting,
}));

import EventMeetingManagementSection from "./EventMeetingManagementSection";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const event = { id: "event-1", status: "draft", delivery_mode: "online", modules: { online_meeting: true } } as never;
const baseMeeting = {
  event_id: "event-1",
  virtual: true,
  provider: null,
  provider_label: null,
  auto_generate: false,
  connection_status: "connected",
  manual_link: "https://manual.example/event-1",
  status: "manual",
  meeting_link: "https://manual.example/event-1",
  link_source: "manual",
  passcode: null,
  dial_in: null,
  last_error: null,
  attempts: 0,
  needs_attention: false,
  generated_at: null,
} as const;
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
let queryClient: QueryClient;
let currentMeeting: unknown;

async function renderSection(nextEvent = event) {
  container = document.createElement("div");
  document.body.appendChild(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(container);
  await act(async () => {
    root?.render(<QueryClientProvider client={queryClient}><EventMeetingManagementSection event={nextEvent} /></QueryClientProvider>);
  });
  const eligible = ["online", "hybrid"].includes(String(nextEvent.delivery_mode).toLowerCase()) && nextEvent.modules?.online_meeting !== false;
  if (eligible) await act(async () => { await vi.waitFor(() => expect(container?.textContent).not.toContain("Loading Event meeting settings...")); });
}

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

beforeEach(() => {
  currentMeeting = { ...baseMeeting };
  mocks.getEventMeeting.mockImplementation(() => Promise.resolve(currentMeeting));
  mocks.getMeetingProviders.mockResolvedValue(providers);
  mocks.updateEventMeeting.mockImplementation(async (_eventId: string, update: Record<string, unknown>) => {
    currentMeeting = { ...baseMeeting, ...update, manual_link: update.manual_link === null ? null : baseMeeting.manual_link, meeting_link: update.manual_link === null ? null : baseMeeting.meeting_link, link_source: update.manual_link === null ? "none" : baseMeeting.link_source, auto_generate: update.auto_generate ?? baseMeeting.auto_generate };
    return currentMeeting;
  });
  mocks.generateEventMeeting.mockResolvedValue({ ...baseMeeting, auto_generate: true, manual_link: null, meeting_link: "https://generated.example/event-1", status: "created", link_source: "generated", generated_at: "2026-12-17T09:08:00Z" });
  mocks.deleteGeneratedEventMeeting.mockResolvedValue({ ...baseMeeting, auto_generate: true, manual_link: null, meeting_link: null, status: "none", link_source: "none" });
});

describe("EventMeetingManagementSection", () => {
  it("does not request meeting settings for in-person Events or disabled Online Meeting", async () => {
    await renderSection({ ...event, delivery_mode: "in_person" });
    expect(container?.textContent).toBe("");
    expect(mocks.getEventMeeting).not.toHaveBeenCalled();
    expect(mocks.getMeetingProviders).not.toHaveBeenCalled();

    container?.remove();
    container = null;
    await renderSection({ ...event, modules: { online_meeting: false } });
    expect(container?.textContent).toContain("Online Meeting is disabled");
    expect(mocks.getEventMeeting).not.toHaveBeenCalled();
  });

  it("loads persisted settings and filters provider choices to connected eligible providers", async () => {
    await renderSection();
    const select = container?.querySelector("select") as HTMLSelectElement;
    expect(select.value).toBe("");
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(["Enterprise default", "Google Meet"]);
    expect(container?.querySelector("input[aria-label='Manual meeting URL']")?.getAttribute("value")).toBe("https://manual.example/event-1");
    expect(container?.textContent).toContain("Manual link in use");
    expect(container?.textContent).not.toContain("Connected");
    expect(container?.textContent).toContain("Copy link");
    expect(container?.textContent).toContain("Open link");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    currentMeeting = { ...baseMeeting, provider: "zoom", provider_label: "Zoom", connection_status: "reconnect_needed" };
    await renderSection();
    const unavailableProvider = Array.from((container?.querySelector("select") as HTMLSelectElement).options).find((option) => option.value === "zoom");
    expect(unavailableProvider?.disabled).toBe(true);
    expect((container?.querySelector("select") as HTMLSelectElement).value).toBe("zoom");
  });

  it("explains scheduled generation before publication and success after the generated response", async () => {
    currentMeeting = { ...baseMeeting, provider: "zoom", auto_generate: true, manual_link: null, meeting_link: null, status: "none", link_source: "none" };
    await renderSection();
    expect(container?.textContent).toContain("Automatic generation scheduled.");
    expect(container?.textContent).toContain("No manual action is required.");
    expect(container?.textContent).toContain("The link will appear after the meeting is generated.");

    if (root) act(() => root?.unmount()); container?.remove(); root = null; container = null;
    currentMeeting = { ...baseMeeting, provider: "zoom", auto_generate: true, manual_link: null, meeting_link: "https://generated.example/event-1", status: "created", link_source: "generated" };
    await renderSection({ ...event, status: "published" });
    expect(container?.textContent).toContain("Meeting generated successfully.");
  });

  it("offers explicit generation guidance after publication when no generated meeting is ready", async () => {
    currentMeeting = { ...baseMeeting, provider: "google_meet", auto_generate: true, manual_link: null, meeting_link: null, status: "pending", link_source: "none" };
    await renderSection({ ...event, status: "published" });
    expect(container?.textContent).toContain("Event is published and no generated meeting is ready");
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Generate now")).toBe(true);
    expect(container?.textContent).not.toContain("when you publish this Event");
    expect(container?.textContent).toContain("Automatic meeting generation is enabled");
  });

  it("uses published-state wording when automatic generation is currently disabled", async () => {
    currentMeeting = { ...baseMeeting, auto_generate: false };
    await renderSection({ ...event, status: "published" });
    expect(container?.textContent).toContain("Enable automatic meeting generation");
    expect(container?.textContent).not.toContain("Generate automatically when the Event is published");
  });

  it("requires confirmation before clearing a manual link for automatic generation", async () => {
    await renderSection();
    const checkbox = container?.querySelector("input[type='checkbox']") as HTMLInputElement;
    await act(async () => { checkbox.click(); });
    expect(checkbox.checked).toBe(false);
    expect(mocks.updateEventMeeting).not.toHaveBeenCalled();

    const continueButton = container?.querySelector("[role='alertdialog'] button:last-child") as HTMLButtonElement;
    await act(async () => { continueButton.click(); });
    expect(checkbox.checked).toBe(true);
    expect(container?.querySelector("input[aria-label='Manual meeting URL']")).toBeNull();
    const saveButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save meeting settings") as HTMLButtonElement;
    await act(async () => { saveButton.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateEventMeeting).toHaveBeenCalledWith("event-1", { auto_generate: true, manual_link: null });
  });

  it("supports retry after a failed HTTP-200 generation response and explicit generated deletion", async () => {
    currentMeeting = { ...baseMeeting, provider: "google_meet", provider_label: "Google Meet", auto_generate: true, manual_link: null, meeting_link: null, status: "failed", link_source: "none", last_error: "Provider rejected the request.", attempts: 2 };
    await renderSection();
    expect(container?.textContent).toContain("Meeting generation failed.");
    expect(container?.textContent).toContain("Retry generation");
    const retryButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Retry generation") as HTMLButtonElement;
    await act(async () => { retryButton.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.generateEventMeeting).toHaveBeenCalledWith("event-1");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    currentMeeting = { ...baseMeeting, provider: "google_meet", provider_label: "Google Meet", auto_generate: true, manual_link: null, meeting_link: "protected", status: "created", link_source: "generated" };
    await renderSection();
    expect(container?.textContent).toContain("Protected meeting link");
    const deleteButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Delete generated meeting") as HTMLButtonElement;
    await act(async () => { deleteButton.click(); });
    const confirmDelete = container?.querySelector("[role='alertdialog'] button:last-child") as HTMLButtonElement;
    await act(async () => { confirmDelete.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.deleteGeneratedEventMeeting).toHaveBeenCalledWith("event-1");
  });

  it("preserves protected links and reports provider configuration and validation failures", async () => {
    currentMeeting = { ...baseMeeting, auto_generate: true, manual_link: "protected", meeting_link: "protected", status: "manual", link_source: "manual" };
    await renderSection();
    expect(container?.textContent).toContain("Protected meeting link");
    expect(container?.querySelector("a[href='protected']")).toBeNull();
    expect((container?.querySelector("input[type='checkbox']") as HTMLInputElement).disabled).toBe(true);

    mocks.updateEventMeeting.mockRejectedValueOnce(new Error("Provider is not connected"));
    const select = container?.querySelector("select") as HTMLSelectElement;
    await act(async () => { select.value = "google_meet"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    const saveButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save meeting settings") as HTMLButtonElement;
    await act(async () => { saveButton.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container?.textContent).toContain("Provider is not connected");
  });

  it("surfaces 409 provider errors and 422 eligibility errors without retrying implicitly", async () => {
    currentMeeting = { ...baseMeeting, provider: "google_meet", provider_label: "Google Meet", auto_generate: true, manual_link: null, meeting_link: null, status: "none", link_source: "none" };
    mocks.generateEventMeeting.mockRejectedValueOnce(Object.assign(new Error("Provider configuration is incomplete."), { status: 409 }));
    await renderSection();
    const generateButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Generate now") as HTMLButtonElement;
    await act(async () => { generateButton.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container?.textContent).toContain("Provider configuration is incomplete.");
    expect(mocks.generateEventMeeting).toHaveBeenCalledTimes(1);

    mocks.updateEventMeeting.mockRejectedValueOnce(Object.assign(new Error("This Event is not eligible for automatic generation."), { status: 422 }));
    const select = container?.querySelector("select") as HTMLSelectElement;
    await act(async () => { select.value = ""; select.dispatchEvent(new Event("change", { bubbles: true })); });
    const saveButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save meeting settings") as HTMLButtonElement;
    await act(async () => { saveButton.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container?.textContent).toContain("This Event is not eligible for automatic generation.");
  });

  it("invalidates Event and meeting queries after a successful save", async () => {
    await renderSection();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const select = container?.querySelector("select") as HTMLSelectElement;
    await act(async () => { select.value = "google_meet"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    const saveButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save meeting settings") as HTMLButtonElement;
    await act(async () => { saveButton.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["meeting-integrations", "events", "event-1"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events", "detail", "event-1"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events", "list"] });
  });
});
