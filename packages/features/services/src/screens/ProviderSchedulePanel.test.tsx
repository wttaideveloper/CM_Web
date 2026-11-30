/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn((options: { queryKey?: readonly unknown[] }) => options.queryKey?.[0] === "provider-services"
    ? { data: [], isPending: false, isError: false, isFetching: false }
    : { data: { items: [], total: 0, page: 1, page_size: 25 }, isPending: false, isError: false, isFetching: false }),
}));
vi.mock("../services/service.service", () => ({
  getAllProviderAssignedServices: vi.fn(async () => []),
}));

import { getProviderTodayDate, shiftProviderDate } from "../provider-services-state";
import ProviderSchedulePanel from "./ProviderSchedulePanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  window.history.replaceState({}, "", "/admin/services");
  root = null;
  container = null;
});

function renderSchedule() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
      root?.render(<ProviderSchedulePanel enterpriseId="enterprise-1" providerUserId="provider-1" />);
  });
}

describe("ProviderSchedulePanel", () => {
  it("supports day navigation and persists safe date/view state in the URL", () => {
    renderSchedule();

    expect((container?.querySelector('input[type="date"]') as HTMLInputElement)?.value).toBe(getProviderTodayDate());

    act(() => {
      (container?.querySelector('button[aria-label="Next day"]') as HTMLButtonElement)?.click();
    });

    expect((container?.querySelector('input[type="date"]') as HTMLInputElement)?.value).toBe(shiftProviderDate(getProviderTodayDate(), 1));
    expect(new URLSearchParams(window.location.search).get("view")).toBe("day");
    expect(new URLSearchParams(window.location.search).get("date")).toBe(shiftProviderDate(getProviderTodayDate(), 1));
  });

  it("moves by a week when week mode is selected", () => {
    renderSchedule();

    act(() => {
      (container?.querySelector('button[aria-pressed="false"]:nth-of-type(3)') as HTMLButtonElement)?.click();
    });
    act(() => {
      (container?.querySelector('button[aria-label="Next week"]') as HTMLButtonElement)?.click();
    });

    expect((container?.querySelector('input[type="date"]') as HTMLInputElement)?.value).toBe(shiftProviderDate(getProviderTodayDate(), 7));
    expect(new URLSearchParams(window.location.search).get("view")).toBe("day");
  });
});
