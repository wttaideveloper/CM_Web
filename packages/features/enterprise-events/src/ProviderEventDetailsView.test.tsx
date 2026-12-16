/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  getEventById: vi.fn(),
  getEventSessions: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useParams: () => ({ eventId: "event-1" }), useSearchParams: () => mocks.searchParams }));
vi.mock("@ihp/auth", () => ({ useAuth: () => ({ userId: "provider-1" }) }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: mocks.getEventById(), isLoading: false, isError: false, refetch: vi.fn() }) }));
vi.mock("./events.service", () => ({ getEventById: mocks.getEventById, getEventSessions: mocks.getEventSessions }));
vi.mock("./EventCalendarDownloadActions", () => ({
  EventCalendarDownloadAction: ({ eventId }: { eventId: string }) => <button type="button">Add to Calendar {eventId}</button>,
  SessionCalendarDownloadAction: ({ sessionId }: { sessionId: string }) => <button type="button">Add session to calendar {sessionId}</button>,
}));
vi.mock("./event-detail-formatters", () => ({
  displayValue: (value: unknown) => value === null || value === undefined || value === "" ? "—" : String(value),
  formatEventDate: (value: string) => value,
  formatEventScheduleDateTime: (value: string) => value,
  formatEventTime: (value: string) => value,
  formatTimeZoneLabel: (value: string) => value,
}));
vi.mock("./event-status", () => ({ getEventStatusBadgeClass: () => "status", getEventStatusLabel: (value: string) => value }));
vi.mock("./event-meeting-link", () => ({ isProtectedMeetingLink: (value: unknown) => value === "protected" }));

import ProviderEventDetailsView from "./ProviderEventDetailsView";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

const event = {
  id: "event-1",
  title: "Provider Event",
  description: "Event description",
  delivery_mode: "Online",
  enterprise_name: "Enterprise One",
  start_date: "2026-09-02T10:00:00Z",
  end_date: "2026-09-02T15:00:00Z",
  time_zone: "Asia/Kolkata",
  status: "published",
  venue: { name: "Main Room", address: "1 Health Street", city: "Pune" },
  location_id: "location-1",
  meeting_provider: "Meet",
  meeting_link: "protected",
  sessions: [
    { id: "session-assigned", session_date: "2026-09-02", title: "Assigned Session", speaker: "Provider One", speaker_user_id: "provider-1", start_time: "10:00", end_time: "11:00", location: "Room 1", meeting_link: null },
    { id: "session-other", session_date: "2026-09-02", title: "Other Session", speaker: "Provider Two", speaker_user_id: "provider-2", start_time: "12:00", end_time: "13:00", location: "Room 2", meeting_link: null },
  ],
} as never;

beforeEach(() => {
  mocks.searchParams = new URLSearchParams("session_id=session-assigned");
  mocks.getEventById.mockReturnValue(event);
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

describe("ProviderEventDetailsView", () => {
  it("renders only assigned sessions and excludes management statistics and actions", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root?.render(<ProviderEventDetailsView />));

    expect(container.textContent).toContain("Assigned Session");
    expect(container.textContent).not.toContain("Other Session");
    expect(container.textContent).not.toContain("Revenue");
    expect(container.textContent).not.toContain("Registrations");
    expect(container.textContent).not.toContain("Send reminder");
    expect(container.textContent).toContain("Selected session");
    expect(container.textContent).toContain("Add to Calendar event-1");
    expect(container.textContent).toContain("Add session to calendar session-assigned");
    expect(mocks.getEventSessions).not.toHaveBeenCalled();
  });

  it("does not reveal an unassigned session requested by Calendar navigation", async () => {
    mocks.searchParams = new URLSearchParams("session_id=session-other");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root?.render(<ProviderEventDetailsView />));

    expect(container.textContent).toContain("The selected session is unavailable.");
    expect(container.textContent).not.toContain("Other Session");
    expect(container.textContent).toContain("Assigned Session");
  });
});
