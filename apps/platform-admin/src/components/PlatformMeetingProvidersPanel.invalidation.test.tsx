// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const queryHarness = vi.hoisted(() => ({
  invalidateQueries: vi.fn(async () => undefined),
  successPromise: undefined as Promise<void> | undefined,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: queryHarness.invalidateQueries }),
  useQuery: () => ({
    data: { items: [{ provider: "zoom", label: "Zoom", enabled: false, configured: false, connected_businesses: 0 }] },
    isPending: false,
    isError: false,
  }),
  useMutation: (options: { onSuccess?: () => Promise<void> }) => {
    return { mutate: () => { queryHarness.successPromise = options.onSuccess?.(); }, isPending: false, isError: false, isSuccess: false };
  },
}));

vi.mock("../lib/platform-meeting-provider-controls", () => ({
  confirmDisablePlatformMeetingProvider: () => true,
}));

import PlatformMeetingProvidersPanel from "./PlatformMeetingProvidersPanel";
import { PLATFORM_INTEGRATION_READINESS_QUERY_KEY } from "../lib/platform-integration-readiness";
import { PLATFORM_MEETING_PROVIDERS_QUERY_KEY } from "../lib/platform-meeting-providers";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  queryHarness.invalidateQueries.mockClear();
  queryHarness.successPromise = undefined;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Platform meeting provider readiness refresh", () => {
  it("invalidates provider and integration readiness queries after a successful change", async () => {
    await act(async () => {
      root.render(createElement(PlatformMeetingProvidersPanel));
    });
    const enableButton = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Enable provider");
    expect(enableButton).toBeDefined();

    await act(async () => {
      enableButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await queryHarness.successPromise;
    });

    expect(queryHarness.invalidateQueries).toHaveBeenCalledWith({ queryKey: PLATFORM_MEETING_PROVIDERS_QUERY_KEY });
    expect(queryHarness.invalidateQueries).toHaveBeenCalledWith({ queryKey: PLATFORM_INTEGRATION_READINESS_QUERY_KEY });
    expect(queryHarness.invalidateQueries).toHaveBeenCalledTimes(2);
  });
});
