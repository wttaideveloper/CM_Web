/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn((options: { queryKey?: readonly unknown[] }) => options.queryKey?.[0] === "provider-services"
    ? { data: [], isPending: false, isError: false, isFetching: false }
    : { data: { items: [], total: 0, page: 1, page_size: 25 }, isPending: false, isError: false, isFetching: false }),
}));
const navigation = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/services",
  useRouter: () => navigation,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("../services/service.service", () => ({
  getAllProviderAssignedServices: vi.fn(async () => []),
}));

import { getProviderTodayDate, shiftProviderDate } from "../provider-services-state";
import { moveServiceBookingCalendarDate } from "../service-booking-calendar.models";
import ProviderSchedulePanel from "./ProviderSchedulePanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  window.history.replaceState({}, "", "/admin/services");
  navigation.push.mockReset();
  root = null;
  container = null;
});

function renderSchedule() {
  navigation.push.mockImplementation((url: string) => {
    const nextUrl = new URL(url, window.location.origin);
    window.history.pushState({}, "", `${nextUrl.pathname}${nextUrl.search}`);
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
      root?.render(<ProviderSchedulePanel enterpriseId="enterprise-1" providerUserId="provider-1" />);
  });
}

describe("ProviderSchedulePanel", () => {
  it("defaults to Month and preserves the schedule tab while navigating", () => {
    window.history.replaceState({}, "", "/admin/services?tab=schedule&fixture=preserved");
    renderSchedule();

    expect(container?.querySelector('button[aria-pressed="true"]')?.textContent).toBe("Month");

    act(() => {
      (container?.querySelector('button[aria-label="Next range"]') as HTMLButtonElement)?.click();
    });

    expect((container?.querySelector('input[type="date"]') as HTMLInputElement)?.value).toBe(moveServiceBookingCalendarDate("month", getProviderTodayDate(), 1));
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("schedule");
    expect(new URLSearchParams(window.location.search).get("fixture")).toBe("preserved");
    expect(new URLSearchParams(window.location.search).get("view")).toBe("month");
    expect(new URLSearchParams(window.location.search).get("date")).toBe(moveServiceBookingCalendarDate("month", getProviderTodayDate(), 1));
  });

  it("moves by a week when week mode is selected", () => {
    renderSchedule();

    act(() => {
      const week = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Week") as HTMLButtonElement;
      week.click();
    });
    act(() => {
      (container?.querySelector('button[aria-label="Next range"]') as HTMLButtonElement)?.click();
    });

    expect((container?.querySelector('input[type="date"]') as HTMLInputElement)?.value).toBe(shiftProviderDate(getProviderTodayDate(), 7));
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("schedule");
    expect(new URLSearchParams(window.location.search).get("view")).toBe("week");
  });
});
