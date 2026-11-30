import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@ihp/auth", () => ({ authenticatedFetch: vi.fn() }));

import {
  buildPlatformAdminServiceBookingsUrl,
  buildPlatformAdminServiceBookingCountsUrl,
  buildPlatformAdminServiceBookingDetailUrl,
  buildPlatformAdminServiceBookingHistoryUrl,
  buildPlatformAdminServiceBookingSummaryUrl,
  getPlatformAdminServiceBookingCounts,
  normalizePlatformAdminServiceBookingCounts,
  normalizePlatformAdminServiceBookingDetail,
  normalizePlatformAdminServiceBookingHistory,
  normalizePlatformAdminServiceBookingListResponse,
  normalizePlatformAdminServiceBookingSummary,
} from "./platform-service-bookings";
import { authenticatedFetch } from "@ihp/auth";

const booking = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  reference: "SB-1A2B3C4D5E",
  status: "confirmed",
  stage: "confirmed",
  source: "customer",
  payment_status: "paid",
  refund_status: null,
  service_id: "123e4567-e89b-12d3-a456-426614174001",
  service_name: "Wellness consultation",
  provider_id: null,
  provider_name: null,
  enterprise_id: "123e4567-e89b-12d3-a456-426614174002",
  enterprise_name: "Example Enterprise",
  delivery_mode: "virtual",
  starts_at: "2026-11-27T10:00:00+05:30",
  ends_at: "2026-11-27T11:00:00+05:30",
  timezone: "Asia/Kolkata",
  participants: 1,
  amount: 800,
  currency: "INR",
  can_cancel: false,
  cancel_mode: null,
  can_reschedule: false,
  can_join: false,
  can_check_in: false,
  customer: { user_id: null, name: "Customer One", email: null, phone: null },
  created_at: null,
};

describe("Platform Super Admin Service Booking contract", () => {
  beforeEach(() => vi.mocked(authenticatedFetch).mockReset());
  afterEach(() => vi.clearAllMocks());

  it("normalizes the documented paginated list and nullable fields", () => {
    expect(normalizePlatformAdminServiceBookingListResponse({ items: [booking], total: 1, page: 1, page_size: 20 })).toEqual({
      items: [booking], total: 1, page: 1, page_size: 20,
    });
  });

  it("accepts an empty page and rejects malformed records without dropping them", () => {
    expect(normalizePlatformAdminServiceBookingListResponse({ items: [], total: 0, page: 1, page_size: 20 }).items).toEqual([]);
    expect(() => normalizePlatformAdminServiceBookingListResponse({ items: [{ ...booking, stage: "unknown" }], total: 1, page: 1, page_size: 20 })).toThrow(/stage/);
    expect(() => normalizePlatformAdminServiceBookingListResponse({ items: [booking], total: 1, page: 0, page_size: 20 })).toThrow(/pagination/);
  });

  it("serializes the documented filters and preserves server pagination", () => {
    const url = new URL(`http://localhost${buildPlatformAdminServiceBookingsUrl({
      enterprise_id: booking.enterprise_id,
      service_id: booking.service_id,
      provider_id: "123e4567-e89b-12d3-a456-426614174003",
      status: "confirmed,cancelled",
      stage: "confirmed",
      payment_status: "paid",
      refund_status: "completed",
      source: "customer",
      delivery_mode: "virtual",
      q: "wellness",
      date_from: "2026-11-01",
      date_to: "2026-11-30",
      when: "upcoming",
      page: 2,
      page_size: 25,
    })}`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      enterprise_id: booking.enterprise_id,
      service_id: booking.service_id,
      provider_id: "123e4567-e89b-12d3-a456-426614174003",
      status: "confirmed,cancelled",
      stage: "confirmed",
      payment_status: "paid",
      refund_status: "completed",
      source: "customer",
      delivery_mode: "virtual",
      q: "wellness",
      date_from: "2026-11-01",
      date_to: "2026-11-30",
      when: "upcoming",
      page: "2",
      page_size: "25",
    });
  });

  it("preserves dynamic summary stages, empty refunds and named exceptions", () => {
    expect(normalizePlatformAdminServiceBookingSummary({
      total: 6,
      by_stage: { confirmed: 1, expired: 4, future_stage: 1 },
      refunds: {},
      exceptions: { refund_pending: 0, legacy_pending_approval: 2 },
    })).toEqual({
      total: 6,
      by_stage: { confirmed: 1, expired: 4, future_stage: 1 },
      refunds: {},
      exceptions: { refund_pending: 0, legacy_pending_approval: 2 },
    });
    expect(() => normalizePlatformAdminServiceBookingSummary({ total: 6, by_stage: {}, refunds: {} })).toThrow(/summary/);
    expect(() => normalizePlatformAdminServiceBookingSummary({ total: 6, by_stage: { confirmed: -1 }, refunds: {}, exceptions: {} })).toThrow(/count/);
  });

  it("matches bulk Service counts exactly and leaves missing Services absent", () => {
    const firstServiceId = booking.service_id;
    const secondServiceId = "123e4567-e89b-12d3-a456-426614174003";
    expect(normalizePlatformAdminServiceBookingCounts({ items: [
      { service_id: firstServiceId, total: 0, by_stage: {} },
      { service_id: secondServiceId, total: 2, by_stage: { confirmed: 1, expired: 1 } },
    ] })).toEqual({ items: [
      { service_id: firstServiceId, total: 0, by_stage: {} },
      { service_id: secondServiceId, total: 2, by_stage: { confirmed: 1, expired: 1 } },
    ] });
    expect(() => normalizePlatformAdminServiceBookingCounts({ items: [
      { service_id: firstServiceId, total: 1, by_stage: {} },
      { service_id: firstServiceId, total: 1, by_stage: {} },
    ] })).toThrow(/duplicate/);
    expect(() => normalizePlatformAdminServiceBookingCounts({ items: [{ service_id: firstServiceId, total: 1 }] })).toThrow(/malformed/);
  });

  it("serializes summary/count requests, rejects duplicate IDs and preserves failed requests", async () => {
    expect(new URL(`http://localhost${buildPlatformAdminServiceBookingSummaryUrl({ enterprise_id: booking.enterprise_id, date_from: "2026-11-01", date_to: "2026-11-30" })}`).search).toBe(`?enterprise_id=${booking.enterprise_id}&date_from=2026-11-01&date_to=2026-11-30`);
    expect(new URL(`http://localhost${buildPlatformAdminServiceBookingCountsUrl([booking.service_id])}`).searchParams.get("service_ids")).toBe(booking.service_id);
    expect(() => buildPlatformAdminServiceBookingCountsUrl([booking.service_id, booking.service_id])).toThrow(/duplicate/);
    vi.mocked(authenticatedFetch).mockResolvedValue({ ok: false, status: 403, json: async () => ({ detail: "Forbidden" }) } as Response);
    await expect(getPlatformAdminServiceBookingCounts([booking.service_id])).rejects.toMatchObject({ status: 403 });
  });

  it("normalizes detail/history contracts, nullable fields and redacts meeting credentials", () => {
    const detail = normalizePlatformAdminServiceBookingDetail({
      ...booking,
      duration_minutes: 60,
      venue: { name: "Clinic", city: "Bengaluru" },
      meeting: { provider: "Teams", url: "https://meeting.example", passcode: "secret", available: true },
      payment_id: null,
      refund_amount: null,
      cancellation: null,
      cancellation_policy: null,
      cancellation_policy_summary: null,
      hold_expires_at: null,
      notes: null,
      allowed_statuses: null,
      created_by_role: null,
      history: [{ action: "confirmed", from_status: "pending", to_status: "confirmed", actor_role: "admin", actor_name: "Admin", reason: null, at: "2026-11-24T15:17:00+05:30" }],
    });
    expect(detail.duration_minutes).toBe(60);
    expect(detail.meeting).toEqual({ provider: "Teams", available: true });
    expect(detail.meeting).not.toHaveProperty("url");
    expect(detail.meeting).not.toHaveProperty("passcode");
    expect(normalizePlatformAdminServiceBookingHistory([{ action: "created" }])).toEqual([{ action: "created", from_status: null, to_status: null, actor_role: null, actor_name: null, reason: null, at: null }]);
    expect(() => normalizePlatformAdminServiceBookingHistory({ items: [] })).toThrow(/history/);
    expect(buildPlatformAdminServiceBookingDetailUrl(booking.id)).toBe(`/api/platform-super-admin/service-bookings/${booking.id}`);
    expect(buildPlatformAdminServiceBookingHistoryUrl(booking.id)).toBe(`/api/platform-super-admin/service-bookings/${booking.id}/history`);
  });
});
