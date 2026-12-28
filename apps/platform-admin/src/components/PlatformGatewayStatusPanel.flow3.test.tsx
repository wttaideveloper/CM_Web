/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
  gatewayQuery: {
    refetch: vi.fn(),
    data: {
      editable: false,
      active_gateway: "stripe",
      active_mode: "test",
      base_currency: "USD",
      providers: [{
        provider: "stripe",
        active: true,
        configured: true,
        mode: "test",
        publishable_key_set: true,
        webhook_secret_set: true,
        webhook_url: "https://api.example.test/api/v1/payments/webhook/stripe",
        webhook_events: ["payment_intent.succeeded"],
      }],
      warnings: ["A test key is set while the server is in production mode."],
    },
    error: null as Error | null,
    isPending: false,
    isFetching: false,
  },
}));

vi.mock("@ihp/commerce", () => ({
  getGatewayStatus: vi.fn(),
  runGatewayHealthCheck: vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => mocks.gatewayQuery,
  useMutation: () => ({
    isPending: false,
    mutate: vi.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../lib/platform-commerce-client", () => ({ platformCommerceRequest: {} }));
vi.mock("./PlatformGatewayStatusParts", () => ({
  GatewayStatusError: ({ onRetry }: { onRetry: () => void }) => <button type="button" onClick={onRetry}>retry</button>,
  GatewayStatusSkeleton: () => <div>loading</div>,
  ProviderCard: () => <div>provider</div>,
  ProviderDetails: () => <div>provider-details</div>,
}));

import PlatformGatewayStatusPanel from "./PlatformGatewayStatusPanel";

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.refetch.mockReset().mockResolvedValue(undefined);
  mocks.gatewayQuery.refetch.mockReset().mockResolvedValue(undefined);
  mocks.gatewayQuery.error = null;
  mocks.gatewayQuery.isFetching = false;
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("PlatformGatewayStatusPanel refresh", () => {
  it("refreshes status and preserves the last loaded status during an error", async () => {
    await act(async () => {
      root?.render(<PlatformGatewayStatusPanel />);
    });

    const refreshButton = [...(container?.querySelectorAll("button") ?? [])]
      .find((button) => button.textContent === "gateway.refreshStatus");
    expect(refreshButton).toBeDefined();
    await act(async () => refreshButton?.click());
    expect(mocks.gatewayQuery.refetch).toHaveBeenCalledOnce();

    mocks.gatewayQuery.error = new Error("transient refresh failure");
    await act(async () => root?.render(<PlatformGatewayStatusPanel />));
    expect(container?.textContent).toContain("gateway.refreshStatusFailed");
    expect(container?.textContent).toContain("gateway.defaultGateway");
  });
});
