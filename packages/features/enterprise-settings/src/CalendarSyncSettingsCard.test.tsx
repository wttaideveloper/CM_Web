// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({ mutationCalls: [] as Array<ReturnType<typeof vi.fn>> }));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: (options: { queryKey: readonly unknown[] }) => {
    if (options.queryKey[1] === "status") return { data: currentStatus, isPending: false, isError: false, refetch: vi.fn() };
    return { data: undefined, isPending: false, isError: false, refetch: vi.fn() };
  },
  useMutation: () => {
    const mutate = vi.fn();
    harness.mutationCalls.push(mutate);
    return { mutate, isPending: false, isError: false };
  },
}));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("./calendar-sync.service", () => ({
  calendarSyncErrorMessage: () => "Calendar Sync unavailable.",
  connectCalendarProvider: vi.fn(),
  disconnectCalendarSync: vi.fn(),
  getCalendarSyncCalendars: vi.fn(),
  getCalendarSyncInvites: vi.fn(),
  getCalendarSyncItems: vi.fn(),
  getCalendarSyncStatus: vi.fn(),
  isSafeCalendarAuthorizationUrl: () => true,
  resyncCalendar: vi.fn(),
  retryCalendarSyncItem: vi.fn(),
  updateCalendarSyncSettings: vi.fn(),
}));

import { CalendarSyncSettingsCard } from "./CalendarSyncSettingsCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let currentStatus: Record<string, unknown>;
let container: HTMLDivElement;
let root: Root;

function statusFor(provider: string) {
  return {
    connected: true,
    provider,
    provider_label: provider === "google" ? "Google Calendar" : "Microsoft Outlook",
    status: "reconnect_needed",
    account_email: "owner@example.test",
    account_name: "Enterprise Owner",
    calendar_id: "selected-calendar-id",
    calendar_name: "Selected calendar",
    last_error: "Calendar authorization expired.",
    connected_at: "2026-12-21T10:00:00Z",
    customer_invitations: true,
    providers: [
      { provider: "google", label: "Google Calendar", available: true },
      { provider: "microsoft", label: "Microsoft Outlook", available: true },
    ],
    synced: 14,
    failed: 2,
    missing_externally: 1,
  };
}

beforeEach(() => {
  currentStatus = statusFor("google");
  harness.mutationCalls = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Calendar Sync reconnect-needed recovery", () => {
  it.each(["google", "microsoft"]) ("reuses the existing OAuth connect flow for %s without disconnecting", async (provider) => {
    currentStatus = statusFor(provider);
    await act(async () => root.render(createElement(CalendarSyncSettingsCard)));

    expect(container.textContent).toContain("Calendar authorization expired.");
    expect(container.textContent).toContain("Selected calendar");
    expect(container.textContent).toContain("Customer invitationsEnabled");
    const reconnectButton = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Reconnect calendar");
    expect(reconnectButton).toBeDefined();
    await act(async () => reconnectButton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    const invokedMutations = harness.mutationCalls.filter((mutation) => mutation.mock.calls.length > 0);
    expect(invokedMutations).toHaveLength(1);
    expect(invokedMutations[0]).toHaveBeenCalledWith(provider);
  });
});
