/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";
import { getUnifiedCalendarEntryDateRange, getUnifiedCalendarEntryDisplayDateKeys, getUnifiedCalendarOverview, safeDetailPath, UnifiedCalendarPanel } from "./UnifiedCalendarPanel";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
const navigation = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), searchParams: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/calendar", useRouter: () => ({ replace: navigation.replace, push: navigation.push }), useSearchParams: () => navigation.searchParams }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const entry = {
  id: "service-entry-1", module: "service" as const, kind: "booking_slot", title: "Consultation", subtitle: null,
  starts_at: "2026-12-01T03:30:00Z", ends_at: "2026-12-01T04:30:00Z", timezone: "Asia/Kolkata", source_timezone: "Asia/Kolkata",
  status: "confirmed", color_key: "service", delivery_mode: "virtual", enterprise_id: "enterprise-1", provider_id: "provider-1", provider_name: "Provider",
  attendees: { registered: 1, capacity: 4, pending_payment: 0, available: 3 }, meeting: null, service_id: "service-1", booking_ids: ["booking-1"], reference: "SB-1", customer_name: "Customer", payment_status: "paid", event_id: null, session_id: null, training_id: null, detail_path: "/admin/services/bookings?booking_id=booking-1",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  navigation.replace.mockReset();
  navigation.push.mockReset();
  navigation.searchParams = new URLSearchParams();
  vi.mocked(useQuery).mockReturnValue({ data: { items: [entry], total: 1, date_from: "2026-12-01", date_to: "2026-12-06", timezone: "Asia/Kolkata", range_starts_at: "2026-11-30T18:30:00Z", range_ends_at: "2026-12-06T18:30:00Z", modules: ["service"], scope: "business", legend: [{ key: "service", label: "Services" }] }, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() } as never);
});

afterEach(() => { if (root) act(() => root?.unmount()); container?.remove(); root = null; container = null; vi.useRealTimers(); vi.clearAllMocks(); });

async function renderPanel() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root?.render(<UnifiedCalendarPanel role="enterprise" enterpriseId="enterprise-1" serviceOptions={[{ id: "service-1", service_name: "Consultation" } as never]} providerOptions={[]} />); });
}

describe("UnifiedCalendarPanel", () => {
  it("renders provider-load errors and refetches transient failures", async () => {
    const retry = vi.fn();
    await act(async () => {
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      root.render(
        <UnifiedCalendarPanel
          role="enterprise"
          enterpriseId="enterprise-1"
          serviceOptions={[]}
          providerOptions={[]}
          providerOptionsLoadFailed
          providerOptionsErrorCode="PROVIDER_CHECK_UNAVAILABLE"
          onRetryProviderOptions={retry}
        />,
      );
    });

    expect(container?.textContent).toContain("services.providerCheckUnavailable");
    const retryButton = Array.from(container?.querySelectorAll("button") ?? [])
      .find((button) => button.textContent === "services.retryEligibleProviders");
    expect(retryButton).toBeInstanceOf(HTMLButtonElement);
    await act(async () => (retryButton as HTMLButtonElement).click());
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("renders suspended and not-approved provider states without retry", async () => {
    for (const code of ["PROVIDER_SUSPENDED", "PROVIDER_NOT_APPROVED"]) {
      await act(async () => {
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
        root.render(
          <UnifiedCalendarPanel
            role="enterprise"
            enterpriseId="enterprise-1"
            serviceOptions={[]}
            providerOptions={[]}
            providerOptionsLoadFailed
            providerOptionsErrorCode={code}
            onRetryProviderOptions={vi.fn()}
          />,
        );
      });
      expect(container?.textContent).not.toContain("services.retryEligibleProviders");
    }
  });

  it("renders authorized entries and keeps filters/navigation in URL state", async () => {
    await renderPanel();
    expect(container?.textContent).toContain("Consultation");
    const filterToggle = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Show Filters") as HTMLButtonElement;
    expect(filterToggle.getAttribute("aria-expanded")).toBe("false");
    await act(async () => filterToggle.click());
    const day = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Day");
    await act(async () => (day as HTMLButtonElement).click());
    expect(navigation.replace).toHaveBeenCalledWith(expect.stringContaining("view=day"), { scroll: false });
    const status = container?.querySelectorAll("select")[1] as HTMLSelectElement;
    Object.defineProperty(status, "value", { value: "confirmed", configurable: true });
    await act(async () => status.dispatchEvent(new Event("change", { bubbles: true })));
    expect(navigation.replace).toHaveBeenCalledWith(expect.stringContaining("status=confirmed"), { scroll: false });
  });

  it("collapses filters by default and preserves active values when toggled", async () => {
    navigation.searchParams = new URLSearchParams("module=service&status=confirmed&include_cancelled=true");
    await renderPanel();
    const filterToggle = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Show Filters") as HTMLButtonElement;
    expect(filterToggle.getAttribute("aria-expanded")).toBe("false");
    expect(container?.textContent).toContain("3 active");
    expect(container?.querySelectorAll("select")).toHaveLength(0);
    await act(async () => filterToggle.click());
    expect((container?.querySelectorAll("select")[0] as HTMLSelectElement).value).toBe("service");
    expect((container?.querySelectorAll("select")[1] as HTMLSelectElement).value).toBe("confirmed");
    expect((container?.querySelector("input[type=checkbox]") as HTMLInputElement).checked).toBe(true);
    expect(filterToggle.textContent).toBe("Hide Filters");
    await act(async () => filterToggle.click());
    expect(container?.querySelectorAll("select")).toHaveLength(0);
  });

  it("shows the viewed period, timezone-aware Today and adjacent-month styling", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T06:00:00Z"));
    navigation.searchParams = new URLSearchParams("date=2026-12-01&view=month");
    await renderPanel();
    expect(container?.textContent).toContain("December 2026");
    expect(container?.querySelector('button[aria-current="date"]')?.getAttribute("aria-label")).toBe("Thursday, December 3, 2026");
    expect(container?.querySelector('[data-calendar-date="2026-11-30"]')?.getAttribute("data-adjacent")).toBe("true");
    expect(container?.querySelector('[data-calendar-date="2026-12-01"]')?.getAttribute("data-adjacent")).toBe("false");
    const week = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Week") as HTMLButtonElement;
    await act(async () => week.click());
    expect(container?.textContent).toContain("Nov 30 – Dec 6, 2026");
  });

  it("does not send Provider identity filters and includes assigned Event module options", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => { root?.render(<UnifiedCalendarPanel role="provider" providerUserId="provider-1" serviceOptions={[]} />); });
    const filterToggle = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Show Filters") as HTMLButtonElement;
    await act(async () => filterToggle.click());
    expect(Array.from(container?.querySelectorAll("option") ?? []).map((option) => option.textContent)).toContain("Event");
  });

  it("renders assigned aggregate Events and Event sessions with the response timezone", async () => {
    const aggregateEvent = {
      ...entry,
      id: "event:event-1",
      module: "event" as const,
      kind: "event",
      title: "Assigned Event",
      starts_at: "2026-12-01T23:30:00Z",
      ends_at: "2026-12-02T01:30:00Z",
      service_id: null,
      booking_ids: [],
      event_id: "event-1",
      session_id: null,
      provider_id: "provider-1",
      provider_name: "Provider",
      training_id: null,
      detail_path: "/api/v1/events/event-1",
    };
    const eventSession = {
      ...aggregateEvent,
      id: "event:event-1:session-1",
      kind: "event_session",
      title: "Assigned session",
      starts_at: "2026-12-02T03:30:00Z",
      ends_at: "2026-12-02T04:30:00Z",
      session_id: "session-1",
      detail_path: "/api/v1/events/event-1/sessions/session-1",
    };
    vi.mocked(useQuery).mockReturnValue({ data: { items: [aggregateEvent, eventSession], total: 2, date_from: "2026-12-01", date_to: "2026-12-06", timezone: "America/New_York", range_starts_at: "2026-12-01T05:00:00Z", range_ends_at: "2026-12-07T05:00:00Z", modules: ["event"], scope: "assigned", legend: [{ key: "event", label: "Events" }] }, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() } as never);
    navigation.searchParams = new URLSearchParams("date=2026-12-01&view=day");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => { root?.render(<UnifiedCalendarPanel role="provider" providerUserId="provider-1" serviceOptions={[]} />); });

    expect(container?.textContent).toContain("Assigned Event");
    expect(container?.textContent).toContain("Assigned session");
    expect(container?.textContent).toContain("6:30 PM");
    expect(container?.textContent).not.toContain("America/New_York");
    expect(safeDetailPath(eventSession)).toBe("/admin/events/event-1?session_id=session-1");
  });

  it("maps API detail paths to authorized frontend detail routes", async () => {
    const eventEntry = { ...entry, id: "event:2306b9f8-c95a-40a2-89d3-f156ef9a777b", module: "event" as const, kind: "event", title: "Event entry", service_id: null, booking_ids: [], event_id: "2306b9f8-c95a-40a2-89d3-f156ef9a777b", session_id: null, training_id: null, provider_id: null, provider_name: null, meeting: { online: true, link_ready: true, link_source: null }, detail_path: "/api/v1/events/2306b9f8-c95a-40a2-89d3-f156ef9a777b" };
    vi.mocked(useQuery).mockReturnValue({ data: { items: [entry, eventEntry], total: 2, date_from: "2026-12-01", date_to: "2026-12-06", timezone: "Asia/Kolkata", range_starts_at: "2026-11-30T18:30:00Z", range_ends_at: "2026-12-06T18:30:00Z", modules: ["service", "event"], scope: "business", legend: [{ key: "service", label: "Services" }, { key: "event", label: "Events" }] }, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() } as never);
    await renderPanel();
    const eventButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent?.includes("Event entry")) as HTMLButtonElement;
    await act(async () => eventButton.click());
    expect(navigation.push).toHaveBeenCalledWith("/admin/events/2306b9f8-c95a-40a2-89d3-f156ef9a777b");
  });

  it("preserves Training Details navigation for aggregate and session entries", () => {
    const trainingEntry = {
      ...entry,
      id: "training:training-1",
      module: "training" as const,
      kind: "training",
      service_id: null,
      booking_ids: [],
      event_id: null,
      session_id: null,
      training_id: "training-1",
      detail_path: "/admin/trainings/training-1",
    };
    expect(safeDetailPath(trainingEntry)).toBe("/admin/trainings/training-1");
    expect(safeDetailPath({ ...trainingEntry, detail_path: null })).toBe("/admin/trainings/training-1");
    expect(safeDetailPath({ ...trainingEntry, detail_path: null, session_id: "session-1" })).toBe("/admin/trainings/training-1?session_id=session-1");
  });

  it("shows aggregate Trainings only at start and end milestones while preserving session dates", () => {
    const aggregate = {
      ...entry,
      module: "training" as const,
      kind: "training",
      starts_at: "2026-11-30T09:00:00+05:30",
      ends_at: "2026-12-10T00:00:00+05:30",
      service_id: null,
      booking_ids: [],
      event_id: null,
      session_id: null,
      training_id: "training-period",
      detail_path: "/admin/trainings/training-period",
    };
    const session = {
      ...aggregate,
      id: "training-session-1",
      kind: "session",
      starts_at: "2026-12-05T10:00:00+05:30",
      ends_at: "2026-12-05T12:00:00+05:30",
      session_id: "session-1",
    };
    expect(getUnifiedCalendarEntryDisplayDateKeys(aggregate, "Asia/Kolkata")).toEqual(["2026-11-30", "2026-12-10"]);
    expect(getUnifiedCalendarEntryDisplayDateKeys(session, "Asia/Kolkata")).toEqual(["2026-12-05"]);
    expect(getUnifiedCalendarEntryDisplayDateKeys({ ...aggregate, starts_at: "2026-12-01T09:00:00+05:30", ends_at: "2027-01-03T17:00:00+05:30" }, "Asia/Kolkata")).toEqual(["2026-12-01", "2027-01-03"]);
  });

  it("shows aggregate Event milestones, preserves Event sessions, and leaves Service Bookings unchanged", () => {
    const aggregateEvent = {
      ...entry,
      id: "event-period-1",
      module: "event" as const,
      kind: "event",
      starts_at: "2026-12-01T09:00:00+05:30",
      ends_at: "2026-12-10T00:00:00+05:30",
      service_id: null,
      booking_ids: [],
      event_id: "event-period-1",
      session_id: null,
      training_id: null,
      detail_path: "/admin/events/event-period-1",
    };
    const eventSession = { ...aggregateEvent, id: "event-session-1", kind: "event_session", starts_at: "2026-12-05T10:00:00+05:30", ends_at: "2026-12-05T12:00:00+05:30", session_id: "session-1" };
    expect(getUnifiedCalendarEntryDisplayDateKeys(aggregateEvent, "Asia/Kolkata")).toEqual(["2026-12-01", "2026-12-10"]);
    expect(getUnifiedCalendarEntryDisplayDateKeys(eventSession, "Asia/Kolkata")).toEqual(["2026-12-05"]);
    expect(getUnifiedCalendarEntryDisplayDateKeys(entry, "Asia/Kolkata")).toEqual(["2026-12-01"]);
    expect(getUnifiedCalendarEntryDateRange(aggregateEvent, "Asia/Kolkata")).toBe("Dec 1, 2026 – Dec 10, 2026");
  });

  it("classifies only loaded aggregate Event and Training periods for the overview", () => {
    const ongoingEvent = { ...entry, id: "event-ongoing", module: "event" as const, kind: "event", title: "Ongoing Event", starts_at: "2026-12-01T09:00:00+05:30", ends_at: "2026-12-10T17:00:00+05:30", service_id: null, booking_ids: [], event_id: "event-ongoing", session_id: null, training_id: null, detail_path: "/admin/events/event-ongoing" };
    const ongoingTraining = { ...entry, id: "training-ongoing", module: "training" as const, kind: "training", title: "Ongoing Training", starts_at: "2026-12-03T09:00:00+05:30", ends_at: "2026-12-20T17:00:00+05:30", service_id: null, booking_ids: [], event_id: null, session_id: null, training_id: "training-ongoing", detail_path: "/admin/trainings/training-ongoing" };
    const upcomingEvent = { ...ongoingEvent, id: "event-upcoming", title: "Upcoming Event", starts_at: "2026-12-06T09:00:00+05:30", ends_at: "2026-12-07T17:00:00+05:30", event_id: "event-upcoming", detail_path: "/admin/events/event-upcoming" };
    const upcomingTraining = { ...ongoingTraining, id: "training-upcoming", title: "Upcoming Training", starts_at: "2026-12-08T09:00:00+05:30", ends_at: "2026-12-09T17:00:00+05:30", training_id: "training-upcoming", detail_path: "/admin/trainings/training-upcoming" };
    const endedEvent = { ...ongoingEvent, id: "event-ended", title: "Ended Event", starts_at: "2026-12-01T09:00:00+05:30", ends_at: "2026-12-04T00:00:00+05:30", event_id: "event-ended", detail_path: "/admin/events/event-ended" };
    const session = { ...upcomingEvent, id: "event-session", kind: "event_session", title: "Session only", session_id: "session-1" };
    const overview = getUnifiedCalendarOverview([ongoingEvent, ongoingTraining, upcomingEvent, upcomingTraining, endedEvent, session, entry], "2026-12-05", "Asia/Kolkata");
    expect(overview.ongoing.map((item) => item.title)).toEqual(["Ongoing Event", "Ongoing Training"]);
    expect(overview.upcoming.map((item) => item.title)).toEqual(["Upcoming Event", "Upcoming Training"]);
    expect(getUnifiedCalendarOverview([], "2026-12-05", "Asia/Kolkata")).toEqual({ ongoing: [], upcoming: [] });
  });

  it("renders overlapping aggregate and session Training records without daily repetition", async () => {
    navigation.searchParams = new URLSearchParams("date=2026-12-01&view=month");
    const aggregate = {
      ...entry,
      id: "training-period-1",
      module: "training" as const,
      kind: "training",
      title: "Training period",
      starts_at: "2026-12-01T09:00:00+05:30",
      ends_at: "2026-12-10T17:00:00+05:30",
      service_id: null,
      booking_ids: [],
      event_id: null,
      session_id: null,
      training_id: "training-period-1",
      detail_path: "/admin/trainings/training-period-1",
    };
    const session = {
      ...aggregate,
      id: "training-session-1",
      kind: "session",
      title: "Scheduled session",
      starts_at: "2026-12-01T10:00:00+05:30",
      ends_at: "2026-12-01T12:00:00+05:30",
      session_id: "session-1",
    };
    vi.mocked(useQuery).mockReturnValue({ data: { items: [aggregate, session], total: 2, date_from: "2026-11-30", date_to: "2027-01-03", timezone: "Asia/Kolkata", range_starts_at: "2026-11-29T18:30:00Z", range_ends_at: "2027-01-03T18:30:00Z", modules: ["training"], scope: "business", legend: [{ key: "training", label: "Training" }] }, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() } as never);
    await renderPanel();

    expect(container?.querySelector('[data-calendar-date="2026-12-01"]')?.textContent).toContain("Training period");
    expect(container?.querySelector('[data-calendar-date="2026-12-01"]')?.textContent).toContain("Scheduled session");
    expect(container?.querySelector('[data-calendar-date="2026-12-05"]')?.textContent).not.toContain("Training period");
    expect(container?.querySelector('[data-calendar-date="2026-12-10"]')?.textContent).toContain("Ends");
  });

  it("uses date-specific continuation labels and excludes midnight end dates", async () => {
    navigation.searchParams = new URLSearchParams("date=2026-12-19&view=month");
    const multiDayEvent = { ...entry, id: "event-multi-day", module: "event" as const, kind: "event_session", title: "Multi-day Event", starts_at: "2026-12-19T06:00:00+05:30", ends_at: "2026-12-21T02:00:00+05:30", service_id: null, booking_ids: [], event_id: "event-multi-day", session_id: "session-multi-day", detail_path: "/admin/events/event-multi-day" };
    const midnightEvent = { ...entry, id: "event-midnight", module: "event" as const, kind: "event_session", title: "Midnight Event", starts_at: "2026-12-19T08:00:00+05:30", ends_at: "2026-12-21T00:00:00+05:30", service_id: null, booking_ids: [], event_id: "event-midnight", session_id: "session-midnight", detail_path: "/admin/events/event-midnight" };
    vi.mocked(useQuery).mockReturnValue({ data: { items: [multiDayEvent, midnightEvent], total: 2, date_from: "2026-11-30", date_to: "2027-01-03", timezone: "Asia/Kolkata", range_starts_at: "2026-11-29T18:30:00Z", range_ends_at: "2027-01-03T18:30:00Z", modules: ["event"], scope: "business", legend: [{ key: "event", label: "Events" }] }, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() } as never);

    await renderPanel();

    expect(container?.querySelector('[data-calendar-date="2026-12-19"]')?.textContent).toContain("Starts 6:00 AM");
    expect(container?.querySelector('[data-calendar-date="2026-12-20"]')?.textContent).toContain("Continues");
    expect(container?.querySelector('[data-calendar-date="2026-12-21"]')?.textContent).toContain("Ends 2:00 AM");
    expect(container?.querySelector('[data-calendar-date="2026-12-21"]')?.textContent).not.toContain("Midnight Event");
  });
});
