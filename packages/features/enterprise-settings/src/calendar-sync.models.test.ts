import { describe, expect, it } from "vitest";

import {
  normalizeCalendarSyncCalendars,
  normalizeCalendarSyncConnectResponse,
  normalizeCalendarSyncInvites,
  normalizeCalendarSyncItems,
  normalizeCalendarSyncResyncResult,
  normalizeCalendarSyncRetryResult,
  normalizeCalendarSyncStatus,
} from "./calendar-sync.models";

const status = {
  connected: true,
  provider: "google",
  provider_label: "Google Calendar",
  status: "connected",
  account_email: "owner@example.com",
  account_name: "Owner",
  calendar_id: "calendar-1",
  calendar_name: "Work",
  last_error: null,
  connected_at: "2026-12-03T08:00:00Z",
  customer_invitations: true,
  providers: [
    { provider: "google", label: "Google Calendar", available: true },
    { provider: "microsoft", label: "Microsoft Outlook", available: false },
  ],
  synced: 4,
  failed: 1,
  missing_externally: 0,
};

const item = {
  id: "11111111-1111-4111-8111-111111111111",
  resource_type: "service_appointment",
  resource_id: "22222222-2222-4222-8222-222222222222",
  scope: "business",
  title: "Wellness consultation",
  starts_at: "2026-12-03T10:00:00+05:30",
  provider: "google",
  external_id: null,
  status: "failed",
  attempts: 2,
  last_error: "Calendar API unavailable",
  synced_at: null,
  updated_at: "2026-12-03T04:30:00Z",
};

const populatedSynchronizationHistoryResponse = {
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
};

const populatedInvitationHistoryResponse = {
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
};

describe("Calendar Sync response contracts", () => {
  it("normalizes a connected status and preserves provider availability", () => {
    expect(normalizeCalendarSyncStatus(status)).toEqual(status);
    expect(normalizeCalendarSyncStatus({ ...status, connected: false, provider: null, status: "disconnected", providers: [] }).providers).toEqual([]);
  });

  it("accepts nullable status account and connection fields", () => {
    const normalized = normalizeCalendarSyncStatus({
      ...status,
      provider: null,
      provider_label: null,
      account_email: null,
      account_name: null,
      calendar_id: null,
      calendar_name: null,
      last_error: null,
      connected_at: null,
      customer_invitations: false,
    });
    expect(normalized.calendar_id).toBeNull();
    expect(normalized.connected_at).toBeNull();
  });

  it("normalizes calendars, sync items and invitation pages", () => {
    expect(normalizeCalendarSyncCalendars([{ id: "primary", name: "Work", primary: true, selected: true }])[0]?.selected).toBe(true);
    expect(normalizeCalendarSyncItems({ items: [item], total: 1, page: 1, page_size: 50 }).items[0]?.external_id).toBeNull();
    expect(normalizeCalendarSyncInvites({
      items: [{
        id: "33333333-3333-4333-8333-333333333333",
        recipient_email: "customer@example.com",
        method: "REQUEST",
        sequence: 1,
        resource_type: "service_appointment",
        resource_id: item.resource_id,
        scope: "business",
        status: "sent",
        attempts: 1,
        last_error: null,
        sent_at: "2026-12-03T04:31:00Z",
        created_at: "2026-12-03T04:30:00Z",
      }],
      total: 1,
      page: 1,
      page_size: 50,
    }).items[0]?.method).toBe("REQUEST");
  });

  it("accepts the populated staging synchronization history shape with nullable item fields", () => {
    const normalized = normalizeCalendarSyncItems(populatedSynchronizationHistoryResponse);
    expect(normalized).toEqual(populatedSynchronizationHistoryResponse);
    expect(normalized.items[0]?.scope).toBeNull();
    expect(normalized.items[0]?.last_error).toBeNull();
  });

  it("accepts populated invitation history with nullable fields and both invitation methods", () => {
    const normalized = normalizeCalendarSyncInvites(populatedInvitationHistoryResponse);
    expect(normalized).toEqual(populatedInvitationHistoryResponse);
    expect(normalized.items.map((invite) => invite.method)).toEqual(["REQUEST", "CANCEL"]);
    expect(normalized.items[0]?.scope).toBeNull();
    expect(normalized.items[1]?.sent_at).toBeNull();
  });

  it("normalizes connect, resync and retry responses", () => {
    expect(normalizeCalendarSyncConnectResponse({ provider: "google", authorization_url: "https://accounts.google.com/oauth", expires_in_seconds: 300 }).expires_in_seconds).toBe(300);
    expect(normalizeCalendarSyncResyncResult({ created: 1, updated: 2, removed: 0, failed: 1, skipped: 3 }).failed).toBe(1);
    expect(normalizeCalendarSyncRetryResult({ item, result: { external_id: "external-1" } }).item.id).toBe(item.id);
  });

  it("rejects malformed envelopes, pagination and fields", () => {
    expect(() => normalizeCalendarSyncStatus({ ...status, synced: -1 })).toThrow();
    expect(() => normalizeCalendarSyncItems({ items: [item], total: -1, page: 1, page_size: 50 })).toThrow();
    expect(() => normalizeCalendarSyncItems({ items: [item], total: 1, page: 0, page_size: 50 })).toThrow();
    expect(() => normalizeCalendarSyncItems({ items: [{ ...item, attempts: -1 }], total: 1, page: 1, page_size: 50 })).toThrow();
    expect(() => normalizeCalendarSyncItems({ items: [{ ...item, scope: "" }], total: 1, page: 1, page_size: 50 })).toThrow(/scope/);
    expect(() => normalizeCalendarSyncInvites({ items: [], total: 0, page: 1, page_size: 50 })).not.toThrow();
    expect(() => normalizeCalendarSyncInvites({ items: [{ ...populatedInvitationHistoryResponse.items[0], scope: "" }], total: 1, page: 1, page_size: 50 })).toThrow(/scope/);
    expect(() => normalizeCalendarSyncInvites({ items: [{ ...item, method: "INVALID" }], total: 1, page: 1, page_size: 50 })).toThrow();
  });
});
