/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getTrainingSessionMeeting: vi.fn(), getMeetingProviders: vi.fn(), updateTrainingSessionMeeting: vi.fn(), generateTrainingSessionMeeting: vi.fn(), deleteGeneratedTrainingSessionMeeting: vi.fn() }));

vi.mock("@ihp/enterprise-settings", () => ({
  getTrainingSessionMeeting: mocks.getTrainingSessionMeeting,
  getMeetingProviders: mocks.getMeetingProviders,
  updateTrainingSessionMeeting: mocks.updateTrainingSessionMeeting,
  generateTrainingSessionMeeting: mocks.generateTrainingSessionMeeting,
  deleteGeneratedTrainingSessionMeeting: mocks.deleteGeneratedTrainingSessionMeeting,
  meetingIntegrationErrorMessage: (error: unknown) => error instanceof Error ? error.message : "Meeting service unavailable.",
  meetingIntegrationQueryKeys: { providers: ["meeting-integrations", "providers"], trainingSession: (trainingId: string, lessonId: string) => ["meeting-integrations", "trainings", trainingId, "sessions", lessonId], trainingSessions: (trainingId: string) => ["meeting-integrations", "trainings", trainingId, "sessions"] },
}));

import TrainingLessonMeetingControl, { isPersistedTrainingLiveLesson } from "./TrainingLessonMeetingControl";

const providers = { items: [
  { provider: "google_meet", label: "Google Meet", status: "connected", configured: true, platform_enabled: true, can_connect: true, is_default: true },
  { provider: "zoom", label: "Zoom", status: "connected", configured: true, platform_enabled: true, can_connect: true, is_default: false },
], default_provider: "google_meet", auto_generate: true };
const trainingId = "7d547b34-94c5-4e71-8556-abeb3e760d83";
const noMeeting = { kind: "training_lesson", resource_id: trainingId, session_id: "d742c99a-b660-4c6b-ae85-0a3adec76967", title: "lesson 1 - exist", virtual: true, provider: "google_meet", provider_label: "Google Meet", auto_generate: true, connection_status: "connected", manual_link: null, status: "none", meeting_link: null, link_source: "none", passcode: null, dial_in: null, last_error: null, attempts: 0, needs_attention: false, generated_at: null };
const manualMeeting = { ...noMeeting, session_id: "8c1a5579-b6f5-42ce-ab03-404a2a5c0326", title: "lesson 2- indep", status: "manual", meeting_link: "https://meet.google.com/abc-defg-hij", link_source: "manual" };
const failedMeeting = { ...noMeeting, status: "failed", last_error: "Provider rejected the request.", attempts: 1 };
let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

async function render(lessonMeeting = noMeeting) {
  container = document.createElement("div"); document.body.appendChild(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }); root = createRoot(container);
  await act(async () => { root?.render(<QueryClientProvider client={queryClient}><TrainingLessonMeetingControl trainingId={trainingId} lessonId={lessonMeeting.session_id} lessonTitle={lessonMeeting.title} canManage /></QueryClientProvider>); });
  await act(async () => { await vi.waitFor(() => expect(container?.textContent).not.toContain("Loading lesson meeting")); });
}

beforeEach(() => {
  mocks.getTrainingSessionMeeting.mockResolvedValue(noMeeting);
  mocks.getMeetingProviders.mockResolvedValue(providers);
  mocks.updateTrainingSessionMeeting.mockResolvedValue({ ...noMeeting, provider: "zoom", provider_label: "Zoom" });
  mocks.generateTrainingSessionMeeting.mockResolvedValue({ ...noMeeting, status: "created", link_source: "generated", meeting_link: "https://meeting.example/live" });
  mocks.deleteGeneratedTrainingSessionMeeting.mockResolvedValue(noMeeting);
});
afterEach(() => { if (root) act(() => root?.unmount()); container?.remove(); root = null; container = null; vi.restoreAllMocks(); });

describe("TrainingLessonMeetingControl", () => {
  it("only offers meeting controls for existing Live lessons", () => {
    expect(isPersistedTrainingLiveLesson("live", noMeeting.session_id)).toBe(true);
    expect(isPersistedTrainingLiveLesson("video", manualMeeting.session_id)).toBe(false);
    expect(isPersistedTrainingLiveLesson("live", " ")).toBe(false);
  });

  it("loads the meeting by the persisted Live lesson ID and saves supported settings", async () => {
    await render();
    expect(mocks.getTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, noMeeting.session_id, expect.anything());
    expect(container?.textContent).toContain("Meeting: Google Meet");
    expect(container?.textContent).toContain("none");
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    await act(async () => { await vi.waitFor(() => expect(container?.querySelector("select")?.querySelectorAll("option")).toHaveLength(3)); });
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Generate now")).toBe(true);
    const select = container?.querySelector("select") as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(["Enterprise default", "Google Meet", "Zoom"]);
    act(() => { select.value = "zoom"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    const save = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement;
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await act(async () => { save.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, noMeeting.session_id, { provider: "zoom" });
    expect(mocks.generateTrainingSessionMeeting).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["meeting-integrations", "trainings", trainingId, "sessions", noMeeting.session_id] });
  });

  it("shows the exact manual response link and leaves it untouched when settings are unchanged", async () => {
    mocks.getTrainingSessionMeeting.mockResolvedValueOnce(manualMeeting);
    await render(manualMeeting);
    expect(mocks.getTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, manualMeeting.session_id, expect.anything());
    expect(container?.textContent).toContain("Meeting: Google Meet");
    expect(container?.textContent).toContain("manual");
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    expect(container?.querySelector("a[href='https://meet.google.com/abc-defg-hij']")).not.toBeNull();
    expect(container?.textContent).toContain("The manual meeting link is active and takes priority over generated links.");
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Save settings" || button.textContent === "Generate now" || button.textContent === "Retry generation")).toBe(false);
    expect(mocks.updateTrainingSessionMeeting).not.toHaveBeenCalled();
    expect(mocks.generateTrainingSessionMeeting).not.toHaveBeenCalled();
  });

  it("requires confirmation before replacing an existing generated meeting provider", async () => {
    const generatedMeeting = { ...noMeeting, status: "created", link_source: "generated", meeting_link: "https://generated.example/live" };
    mocks.getTrainingSessionMeeting.mockResolvedValueOnce(generatedMeeting);
    await render(generatedMeeting);
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    const provider = container?.querySelector("select[aria-label='Meeting provider for lesson 1 - exist']") as HTMLSelectElement;
    act(() => { provider.value = "zoom"; provider.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement).click(); });
    expect(document.body.textContent).toContain("replace this generated meeting and change its meeting link");
    expect(mocks.updateTrainingSessionMeeting).not.toHaveBeenCalled();
    await act(async () => { (Array.from(document.body.querySelectorAll("[role='alertdialog'] button")).find((button) => button.textContent === "Cancel") as HTMLButtonElement).click(); });
    expect(mocks.updateTrainingSessionMeeting).not.toHaveBeenCalled();
    expect(provider.value).toBe("google_meet");
  });

  it("sends provider replacement only after explicit confirmation", async () => {
    const generatedMeeting = { ...noMeeting, status: "created", link_source: "generated", meeting_link: "https://generated.example/live" };
    mocks.getTrainingSessionMeeting.mockResolvedValueOnce(generatedMeeting);
    await render(generatedMeeting);
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    const provider = container?.querySelector("select[aria-label='Meeting provider for lesson 1 - exist']") as HTMLSelectElement;
    act(() => { provider.value = "zoom"; provider.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement).click(); });
    await act(async () => { (Array.from(document.body.querySelectorAll("[role='alertdialog'] button")).find((button) => button.textContent === "Change provider") as HTMLButtonElement).click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, noMeeting.session_id, { provider: "zoom" });
  });

  it("rejects a meeting response whose Training or lesson identity does not match the request", async () => {
    mocks.getTrainingSessionMeeting.mockResolvedValueOnce({ ...noMeeting, resource_id: "another-training" });
    await render();
    expect(container?.textContent).toContain("did not match this Training lesson");
    expect(Array.from(container?.querySelectorAll("button") ?? []).some((button) => button.textContent === "Configure meeting")).toBe(false);
  });

  it("saves manual lesson settings without generating a meeting or clearing other meeting data", async () => {
    await render();
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    const automatic = container?.querySelector("input[type='checkbox']") as HTMLInputElement;
    act(() => automatic.click());
    const link = container?.querySelector("input[type='url']") as HTMLInputElement;
    act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(link, "https://manual.example/live"); link.dispatchEvent(new Event("input", { bubbles: true })); });
    const save = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save settings") as HTMLButtonElement;
    await act(async () => { save.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.updateTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, noMeeting.session_id, { auto_generate: false, manual_link: "https://manual.example/live" });
    expect(mocks.generateTrainingSessionMeeting).not.toHaveBeenCalled();
  });

  it("provides explicit retry and confirmed deletion for the lesson meeting resource", async () => {
    mocks.getTrainingSessionMeeting.mockResolvedValueOnce(failedMeeting);
    await render(failedMeeting);
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    const retry = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Retry generation") as HTMLButtonElement;
    await act(async () => { retry.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.generateTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, noMeeting.session_id);

    if (root) act(() => root?.unmount()); container?.remove(); root = null; container = null;
    const generatedMeeting = { ...noMeeting, status: "created", link_source: "generated", meeting_link: "https://meeting.example/live" };
    mocks.getTrainingSessionMeeting.mockResolvedValueOnce(generatedMeeting);
    await render(generatedMeeting);
    act(() => (Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Configure meeting") as HTMLButtonElement).click());
    expect(container?.querySelector("a[href='https://meeting.example/live']")).not.toBeNull();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const remove = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Delete generated meeting") as HTMLButtonElement;
    await act(async () => { remove.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(mocks.deleteGeneratedTrainingSessionMeeting).toHaveBeenCalledWith(trainingId, noMeeting.session_id);
  });
});
