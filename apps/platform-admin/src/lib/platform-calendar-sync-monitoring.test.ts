import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@ihp/auth", () => ({ authenticatedFetch: vi.fn() }));

import { authenticatedFetch } from "@ihp/auth";
import {
  buildPlatformCalendarSyncItemsUrl,
  buildPlatformCalendarSyncInvitesUrl,
  buildPlatformCalendarSyncOverviewUrl,
  buildPlatformCalendarSyncStatusUrl,
  getPlatformCalendarSyncOverview,
  getPlatformCalendarSyncItems,
  normalizePlatformCalendarSyncItems,
  normalizePlatformCalendarSyncInvites,
  normalizePlatformCalendarSyncOverview,
  normalizePlatformCalendarSyncStatus,
} from "./platform-calendar-sync-monitoring";

const tenantId = "123e4567-e89b-12d3-a456-426614174000";
const timestamp = "2026-12-01T10:08:30.820Z";

describe("Platform Calendar Sync monitoring contract", () => {
  beforeEach(() => vi.mocked(authenticatedFetch).mockReset());
  afterEach(() => vi.clearAllMocks());

  it("normalizes the verified aggregate counts and preserves opaque business records", () => {
    const record = { business_key: "opaque", nested: { status: "connected" } };
    expect(normalizePlatformCalendarSyncOverview({ connections: 2, reconnect_needed: 1, failed_items: 3, businesses: [record] })).toEqual({
      connections: 2,
      reconnect_needed: 1,
      failed_items: 3,
      businesses: [record],
    });
  });

  it("accepts an empty business list and rejects malformed aggregate fields", () => {
    expect(normalizePlatformCalendarSyncOverview({ connections: 0, reconnect_needed: 0, failed_items: 0, businesses: [] }).businesses).toEqual([]);
    expect(() => normalizePlatformCalendarSyncOverview({ connections: -1, reconnect_needed: 0, failed_items: 0, businesses: [] })).toThrow(/connections/);
    expect(() => normalizePlatformCalendarSyncOverview({ connections: 0, reconnect_needed: 0, failed_items: 0, businesses: ["not-an-object"] })).toThrow(/business/);
  });

  it("normalizes nullable tenant status fields and rejects malformed status records", () => {
    const status = normalizePlatformCalendarSyncStatus({
      connected: false,
      provider: null,
      provider_label: null,
      status: "not_connected",
      account_email: null,
      account_name: null,
      calendar_id: null,
      calendar_name: null,
      last_error: null,
      connected_at: null,
      customer_invitations: false,
      providers: [{ provider: "google", label: "Google Calendar", available: true }],
      synced: 0,
      failed: 0,
      missing_externally: 0,
    });
    expect(status.connected).toBe(false);
    expect(status.providers[0]?.provider).toBe("google");
    expect(() => normalizePlatformCalendarSyncStatus({ connected: false, customer_invitations: false, providers: [] })).toThrow(/status/);
  });

  it("normalizes tenant invitation records and preserves nullable failure fields", () => {
    const response = normalizePlatformCalendarSyncInvites({
      items: [
        { id: "invite-1", recipient_email: "customer@example.test", method: "REQUEST", sequence: 1, resource_type: "service_booking", resource_id: "booking-1", scope: null, status: "sent", attempts: 1, last_error: null, sent_at: timestamp, created_at: timestamp },
        { id: "invite-2", recipient_email: "customer@example.test", method: "CANCEL", sequence: 2, resource_type: "service_booking", resource_id: "booking-1", scope: null, status: "sent", attempts: 0, last_error: null, sent_at: null, created_at: timestamp },
      ],
      total: 2,
      page: 1,
      page_size: 50,
    });
    expect(response.items.map((invite) => invite.method)).toEqual(["REQUEST", "CANCEL"]);
    expect(response.items[0]?.scope).toBeNull();
    expect(response.items[1]?.sent_at).toBeNull();
    expect(() => normalizePlatformCalendarSyncInvites({ items: [{ method: "UNKNOWN" }], total: 1, page: 1, page_size: 50 })).toThrow(/invitation/);
  });

  it("accepts a populated synchronization history item with nullable scope and failure fields", () => {
    const response = normalizePlatformCalendarSyncItems({
      items: [{
        id: "44444444-4444-4444-8444-444444444444",
        resource_type: "event",
        resource_id: "55555555-5555-4555-8555-555555555555",
        scope: null,
        title: "Google Calendar event",
        starts_at: timestamp,
        provider: "google",
        external_id: "google-event-1",
        status: "synced",
        attempts: 0,
        last_error: null,
        synced_at: timestamp,
        updated_at: timestamp,
      }],
      total: 1,
      page: 1,
      page_size: 50,
    });

    expect(response.items[0]).toMatchObject({ resource_type: "event", scope: null, status: "synced", attempts: 0, last_error: null });
    expect(() => normalizePlatformCalendarSyncItems({ items: [{ ...response.items[0], scope: "" }], total: 1, page: 1, page_size: 50 })).toThrow(/scope/);
  });

  it("serializes only documented routes and tenant-scoped filters", () => {
    expect(buildPlatformCalendarSyncOverviewUrl()).toBe("/api/platform-super-admin/calendar-sync/admin/overview");
    expect(buildPlatformCalendarSyncStatusUrl(tenantId)).toBe(`/api/platform-super-admin/calendar-sync/status?tenant_id=${tenantId}`);
    expect(buildPlatformCalendarSyncItemsUrl({ tenantId, status: "failed", page: 2, pageSize: 25 })).toBe(`/api/platform-super-admin/calendar-sync/items?tenant_id=${tenantId}&status=failed&page=2&page_size=25`);
    expect(buildPlatformCalendarSyncInvitesUrl({ tenantId, status: "sent" })).toBe(`/api/platform-super-admin/calendar-sync/invites?tenant_id=${tenantId}&status=sent`);
  });

  it("uses the authenticated read path and maps malformed responses to an API error", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ connections: 0, reconnect_needed: 0, failed_items: 0, businesses: [] }), { status: 200 }));
    await expect(getPlatformCalendarSyncOverview()).resolves.toEqual({ connections: 0, reconnect_needed: 0, failed_items: 0, businesses: [] });
    expect(authenticatedFetch).toHaveBeenCalledWith("/api/platform-super-admin/calendar-sync/admin/overview", expect.objectContaining({ method: "GET", credentials: "include" }));

    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 50 }), { status: 200 }));
    await expect(getPlatformCalendarSyncItems({ tenantId })).resolves.toEqual({ items: [], total: 0, page: 1, page_size: 50 });

    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ connections: "0", reconnect_needed: 0, failed_items: 0, businesses: [] }), { status: 200 }));
    await expect(getPlatformCalendarSyncOverview()).rejects.toMatchObject({ status: 502 });
  });
});
