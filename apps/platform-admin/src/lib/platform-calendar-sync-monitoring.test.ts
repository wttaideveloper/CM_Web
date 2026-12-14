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
      items: [{ id: "invite-1", recipient_email: "customer@example.test", method: "REQUEST", sequence: 1, resource_type: "service_booking", resource_id: "booking-1", scope: "business", status: "sent", attempts: 1, last_error: null, sent_at: timestamp, created_at: timestamp }],
      total: 1,
      page: 1,
      page_size: 50,
    });
    expect(response.items[0]?.last_error).toBeNull();
    expect(() => normalizePlatformCalendarSyncInvites({ items: [{ method: "UNKNOWN" }], total: 1, page: 1, page_size: 50 })).toThrow(/invitation/);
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
