// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const queryState = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
const refetch = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ ...queryState.current, refetch }) }));
vi.mock("../lib/platform-integration-readiness", async () => {
  const actual = await vi.importActual<typeof import("../lib/platform-integration-readiness")>("../lib/platform-integration-readiness");
  return { ...actual, getPlatformIntegrationReadiness: vi.fn(), platformIntegrationReadinessErrorMessage: () => "Readiness unavailable." };
});

import PlatformIntegrationReadiness from "./PlatformIntegrationReadiness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const readiness = {
  items: [
    { key: "google_calendar", label: "Google Calendar", feature: "calendar", provider: "google", configured: true, credential_source: "own", platform_enabled: null, can_connect: true, missing_settings: [], redirect_uri: "https://example.test/callback", redirect_base_source: "configured", scopes: [], connections: 3, warnings: [] },
    { key: "outlook_calendar", label: "Microsoft Outlook Calendar", feature: "calendar", provider: "microsoft", configured: false, credential_source: "none", platform_enabled: null, can_connect: false, missing_settings: ["CLIENT_ID"], redirect_uri: "https://example.test/callback", redirect_base_source: "configured", scopes: [], connections: 0, warnings: ["OAuth credentials are missing"] },
    { key: "zoom", label: "Zoom", feature: "meeting", provider: "zoom", configured: true, credential_source: "own", platform_enabled: true, can_connect: true, missing_settings: [], redirect_uri: "https://example.test/callback", redirect_base_source: "configured", scopes: [], connections: 2, warnings: [] },
    { key: "google_meet", label: "Google Meet", feature: "meeting", provider: "google_meet", configured: true, credential_source: "meeting_app", platform_enabled: false, can_connect: true, missing_settings: [], redirect_uri: "https://example.test/callback", redirect_base_source: "configured", scopes: [], connections: 1, warnings: [] },
    { key: "teams", label: "Microsoft Teams", feature: "meeting", provider: "teams", configured: false, credential_source: "none", platform_enabled: false, can_connect: false, missing_settings: ["CLIENT_SECRET"], redirect_uri: "https://example.test/callback", redirect_base_source: "configured", scopes: [], connections: 0, warnings: [] },
  ],
  shared: { token_encryption_key: "dedicated", frontend_url: "https://example.test", frontend_url_is_local: false, invitation_sender: null, smtp_configured: false, smtp_host: "", missing_tables: [], warnings: [] },
  note: "Configuration does not confirm live connection status.",
};

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  refetch.mockReset();
  queryState.current = { isPending: false, isFetching: false, isError: false, data: readiness };
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderReadiness() {
  act(() => root.render(createElement(PlatformIntegrationReadiness)));
}

describe("Platform Integration Readiness UI", () => {
  it("shows configured and unavailable provider readiness from the API data", () => {
    renderReadiness();
    expect(container.textContent).toContain("Google Calendar");
    expect(container.textContent).toContain("Zoom");
    expect(container.textContent).toContain("Google Meet");
    expect(container.textContent).toContain("Microsoft Teams");
    expect(container.textContent).toContain("Configured");
    expect(container.textContent).toContain("Outlook Calendar");
    expect(container.textContent).toContain("CLIENT_ID");
    expect(container.textContent).toContain("3");
    expect(container.textContent).toContain("OAuth credentials are missing");
    expect(container.textContent).toContain("Not reported by this endpoint");
  });

  it("keeps the Integrations provider view focused and omits callback details", () => {
    act(() => root.render(createElement(PlatformIntegrationReadiness, { variant: "providers" })));
    expect(container.textContent).toContain("Microsoft Outlook Calendar");
    expect(container.textContent).toContain("Connected businesses");
    expect(container.textContent).toContain("Platform enabled");
    expect(container.textContent).not.toContain("https://example.test/callback");
    expect(container.textContent).not.toContain("Shared readiness");
  });

  it("renders loading, error, empty and refresh states", () => {
    queryState.current = { isPending: true, isFetching: false, isError: false, data: undefined };
    renderReadiness();
    expect(container.querySelector('[aria-label="Loading Integration Readiness"]')).not.toBeNull();

    queryState.current = { isPending: false, isFetching: false, isError: true, error: new Error("failed"), data: undefined };
    renderReadiness();
    expect(container.textContent).toContain("Readiness unavailable.");
    const retry = container.querySelector("button");
    act(() => retry?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(refetch).toHaveBeenCalledTimes(1);

    queryState.current = { isPending: false, isFetching: false, isError: false, data: { ...readiness, items: [] } };
    renderReadiness();
    expect(container.textContent).toContain("The readiness service returned no provider records.");

    queryState.current = { isPending: false, isFetching: true, isError: false, data: readiness };
    renderReadiness();
    expect(container.textContent).toContain("Refreshing Integration Readiness");
    const refresh = Array.from(container.querySelectorAll("button")).find((button) => button.textContent?.includes("Refreshing"));
    expect(refresh?.disabled).toBe(true);
  });
});
