import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildCalendarSyncInvitesUrl,
  buildCalendarSyncItemsUrl,
  buildCalendarSyncStatusUrl,
  calendarSyncErrorMessage,
  connectCalendarProvider,
  disconnectCalendarSync,
  getCalendarSyncItems,
  getCalendarSyncInvites,
  getCalendarSyncStatus,
  isSafeCalendarAuthorizationUrl,
  resyncCalendar,
  updateCalendarSyncSettings,
} from "./calendar-sync.service";

const statusResponse = {
  connected: false,
  provider: null,
  provider_label: null,
  status: "disconnected",
  account_email: null,
  account_name: null,
  calendar_id: null,
  calendar_name: null,
  last_error: null,
  connected_at: null,
  customer_invitations: false,
  providers: [],
  synced: 0,
  failed: 0,
  missing_externally: 0,
};

describe("Calendar Sync service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("builds allowlisted status, item and invitation URLs", () => {
    expect(buildCalendarSyncStatusUrl()).toBe("/api/v1/calendar-sync/status");
    expect(buildCalendarSyncStatusUrl("11111111-1111-4111-8111-111111111111")).toContain("tenant_id=11111111-1111-4111-8111-111111111111");
    expect(buildCalendarSyncItemsUrl({ status: "failed", page: 2, pageSize: 200 })).toContain("/items?status=failed&page=2&page_size=200");
    expect(buildCalendarSyncInvitesUrl({ status: "sent", page: 1, pageSize: 50 })).toContain("/invites?status=sent&page=1&page_size=50");
    expect(() => buildCalendarSyncStatusUrl("not-a-uuid")).toThrow();
    expect(() => buildCalendarSyncItemsUrl({ status: "unknown" })).toThrow();
    expect(() => buildCalendarSyncInvitesUrl({ pageSize: 201 })).toThrow();
  });

  it("sends documented methods and only changed settings fields", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(statusResponse), { status: 200, headers: { "content-type": "application/json" } }));
    await updateCalendarSyncSettings({ calendar_id: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/calendar-sync/settings", expect.objectContaining({ method: "PUT", credentials: "include", body: JSON.stringify({ calendar_id: null }) }));
    await connectCalendarProvider("google").catch(() => undefined);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/calendar-sync/connect/google", expect.objectContaining({ method: "POST" }));
    await connectCalendarProvider("microsoft").catch(() => undefined);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/calendar-sync/connect/microsoft", expect.objectContaining({ method: "POST" }));
  });

  it("passes documented resync parameters and normalizes GET responses", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(statusResponse), { status: 200 }));
    await getCalendarSyncStatus();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/calendar-sync/status", expect.objectContaining({ method: "GET", credentials: "include" }));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ created: 1, updated: 0, removed: 0, failed: 0, skipped: 0 }), { status: 200 }));
    expect(await resyncCalendar(60)).toEqual({ created: 1, updated: 0, removed: 0, failed: 0, skipped: 0 });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/calendar-sync/resync?days=60", expect.objectContaining({ method: "POST" }));
    expect(() => resyncCalendar(0)).toThrow();
  });

  it("normalizes a populated synchronization history response returned by the backend", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      items: [{
        id: "44444444-4444-4444-8444-444444444444",
        resource_type: "event",
        resource_id: "55555555-5555-4555-8555-555555555555",
        scope: null,
        title: "Google Calendar event",
        starts_at: "2026-12-03T10:00:00+05:30",
        provider: "google",
        external_id: "google-event-1",
        status: "synced",
        attempts: 0,
        last_error: null,
        synced_at: "2026-12-03T04:30:00Z",
        updated_at: "2026-12-03T04:30:00Z",
      }],
      total: 1,
      page: 1,
      page_size: 50,
    }), { status: 200 }));

    await expect(getCalendarSyncItems({ page: 1, pageSize: 50 })).resolves.toMatchObject({
      total: 1,
      items: [{ resource_type: "event", scope: null, status: "synced", attempts: 0, last_error: null }],
    });
  });

  it("normalizes a populated invitation history response with nullable scope", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      items: [
        {
          id: "66666666-6666-4666-8666-666666666666",
          recipient_email: "customer@example.com",
          method: "REQUEST",
          sequence: 1,
          resource_type: "service_booking",
          resource_id: "77777777-7777-4777-8777-777777777777",
          scope: null,
          status: "sent",
          attempts: 0,
          last_error: null,
          sent_at: "2026-12-03T04:30:00Z",
          created_at: "2026-12-03T04:29:00Z",
        },
        {
          id: "88888888-8888-4888-8888-888888888888",
          recipient_email: "customer@example.com",
          method: "CANCEL",
          sequence: 2,
          resource_type: "service_booking",
          resource_id: "77777777-7777-4777-8777-777777777777",
          scope: null,
          status: "sent",
          attempts: 0,
          last_error: null,
          sent_at: null,
          created_at: "2026-12-03T04:31:00Z",
        },
      ],
      total: 2,
      page: 1,
      page_size: 50,
    }), { status: 200 }));

    await expect(getCalendarSyncInvites({ page: 1, pageSize: 50 })).resolves.toMatchObject({
      total: 2,
      items: [
        { method: "REQUEST", scope: null, last_error: null },
        { method: "CANCEL", scope: null, sent_at: null },
      ],
    });
  });

  it("uses DELETE for the documented disconnect endpoint", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(statusResponse), { status: 200 }));
    await disconnectCalendarSync();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/calendar-sync/connection", expect.objectContaining({ method: "DELETE", credentials: "include" }));
  });

  it("rejects unsafe authorization URLs and maps backend errors", async () => {
    expect(isSafeCalendarAuthorizationUrl("https://accounts.example.com/oauth")).toBe(true);
    expect(isSafeCalendarAuthorizationUrl("http://accounts.example.com/oauth")).toBe(false);
    expect(isSafeCalendarAuthorizationUrl("https://user:pass@accounts.example.com/oauth")).toBe(false);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ code: "PROVIDER_NOT_SET_UP", detail: "Not configured" }), { status: 409 }));
    await expect(connectCalendarProvider("google")).rejects.toMatchObject({ status: 409, code: "PROVIDER_NOT_SET_UP" });
    expect(calendarSyncErrorMessage({ status: 403 })).toBe("Calendar Sync is unavailable.");
  });
});
