/** @vitest-environment jsdom */

import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { ServiceMeetingConfiguration } from "./ServiceMeetingConfiguration";

const providers = {
  items: [
    { provider: "google_meet" as const, label: "Google Meet", platform_enabled: true, configured: true, can_connect: true, status: "connected" as const, account_email: "owner@example.test", account_name: null, connected_at: "2026-12-01T00:00:00Z", is_default: true },
  ],
  default_provider: "google_meet" as const,
  auto_generate: false,
};
const noConnectedProviders = { ...providers, items: [{ ...providers.items[0], status: "not_connected" as const, is_default: false }] };

let root: Root | null = null;
let container: HTMLDivElement | null = null;

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function Harness({ connected = true }: { connected?: boolean }) {
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [meetingProvider, setMeetingProvider] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("https://example.test/fallback");
  const [meetingPasscode, setMeetingPasscode] = useState("passcode");
  const [meetingInstructions, setMeetingInstructions] = useState("Use this link if needed.");

  return <ServiceMeetingConfiguration deliveryMode="virtual" autoGenerate={autoGenerate} meetingProvider={meetingProvider} meetingUrl={meetingUrl} meetingPasscode={meetingPasscode} meetingInstructions={meetingInstructions} providers={connected ? providers : noConnectedProviders} serviceSettingsLoaded canEdit allowAutomaticGeneration hasAttemptedSubmit onAutoGenerateChange={setAutoGenerate} onMeetingProviderChange={setMeetingProvider} onMeetingUrlChange={setMeetingUrl} onMeetingPasscodeChange={setMeetingPasscode} onMeetingInstructionsChange={setMeetingInstructions} />;
}

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

async function renderHarness(connected = true) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root?.render(<Harness connected={connected} />); });
}

describe("Service meeting configuration", () => {
  it("keeps manual fallback values when switching automatic generation on and off", async () => {
    await renderHarness();

    expect(container?.textContent).toContain("Meeting URL");
    const urlInput = container?.querySelector("input[type='url']") as HTMLInputElement;
    expect(urlInput.value).toBe("https://example.test/fallback");

    const checkbox = container?.querySelector("input[type='checkbox']") as HTMLInputElement;
    await act(async () => { checkbox.click(); });
    expect(container?.textContent).toContain("Connected meeting provider");
    expect(container?.textContent).not.toContain("Use a reusable meeting link for bookings.");
    expect(container?.querySelector("input[type='url']")).toBeNull();

    await act(async () => { checkbox.click(); });
    expect((container?.querySelector("input[type='url']") as HTMLInputElement).value).toBe("https://example.test/fallback");
  });

  it("shows actionable guidance when automatic generation has no connected provider", async () => {
    await renderHarness(false);
    const checkbox = container?.querySelector("input[type='checkbox']") as HTMLInputElement;
    await act(async () => { checkbox.click(); });

    const select = container?.querySelector("select") as HTMLSelectElement;
    await act(async () => { select.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(container?.textContent).toContain("No meeting provider is connected");
  });
});
