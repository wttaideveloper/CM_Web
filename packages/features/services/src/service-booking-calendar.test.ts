import { describe, expect, it, vi } from "vitest";

import {
  addCalendarDays,
  getCalendarEntryDateKeys,
  getCalendarDateDistance,
  getUpcomingCalendarEntry,
  getServiceBookingCalendarRange,
  moveServiceBookingCalendarDate,
  normalizeServiceBookingCalendarResponse,
} from "./service-booking-calendar.models.ts";
import { buildEnterpriseServiceBookingCalendarUrl, buildProviderServiceBookingCalendarUrl, getEnterpriseServiceBookingCalendar } from "./service-booking-calendar.service";

const entry = {
  module: "service",
  id: "11111111-1111-4111-8111-111111111111",
  reference: "SB-123",
  title: "Wellness consultation",
  service_id: "22222222-2222-4222-8222-222222222222",
  starts_at: "2026-11-30T23:30:00Z",
  ends_at: "2026-12-01T00:30:00Z",
  timezone: "Asia/Kolkata",
  service_timezone: "Asia/Kolkata",
  status: "future_backend_status",
  stage: "confirmed_stage",
  payment_status: "paid",
  provider_id: null,
  provider_name: null,
  customer_name: "Customer",
  participants: 1,
  delivery_mode: "virtual",
  source: "customer",
  rescheduled: false,
  allowed_statuses: ["completed"],
  detail_path: "/admin/services/bookings?booking_id=11111111-1111-4111-8111-111111111111",
};

const response = {
  items: [entry],
  total: 1,
  date_from: "2026-11-30",
  date_to: "2026-12-06",
  timezone: "Asia/Kolkata",
  range_starts_at: "2026-11-29T18:30:00Z",
  range_ends_at: "2026-12-06T18:30:00Z",
};

describe("Service Booking calendar contracts", () => {
it("serializes the calendar range and allowlisted filters", () => {
  const url = buildEnterpriseServiceBookingCalendarUrl({
    enterpriseId: "enterprise/1",
    dateFrom: "2026-11-30",
    dateTo: "2026-12-06",
    timezone: "Asia/Kolkata",
    providerId: "provider-1",
    serviceId: "service-1",
    statuses: ["confirmed", "expired"],
    includeCancelled: true,
  });
  const parsed = new URL(`https://example.test${url}`);
  expect(parsed.pathname).toBe("/api/v1/enterprises/enterprise%2F1/service-bookings/calendar");
  expect(Object.fromEntries(parsed.searchParams)).toEqual({
    date_from: "2026-11-30",
    date_to: "2026-12-06",
    timezone: "Asia/Kolkata",
    provider_id: "provider-1",
    service_id: "service-1",
    status: "confirmed,expired",
    include_cancelled: "true",
  });
});

it("serializes the Provider assigned-calendar contract without provider_id", () => {
  const url = buildProviderServiceBookingCalendarUrl({
    dateFrom: "2026-11-30",
    dateTo: "2026-12-06",
    timezone: "Asia/Kolkata",
    serviceId: "service-1",
    statuses: ["confirmed", "completed"],
    includeCancelled: true,
  });
  const parsed = new URL(`https://example.test${url}`);
  expect(parsed.pathname).toBe("/api/v1/service-bookings/assigned/calendar");
  expect(Object.fromEntries(parsed.searchParams)).toEqual({
    date_from: "2026-11-30",
    date_to: "2026-12-06",
    timezone: "Asia/Kolkata",
    service_id: "service-1",
    status: "confirmed,completed",
    include_cancelled: "true",
  });
  expect(url).not.toContain("provider_id");
});

it("normalizes dynamic backend stages and cross-midnight entries without changing fields", () => {
  const normalized = normalizeServiceBookingCalendarResponse(response);
  expect(normalized.items[0]?.status).toBe("future_backend_status");
  expect(getCalendarEntryDateKeys(normalized.items[0]!, "Asia/Kolkata")).toEqual(["2026-12-01"]);
  expect(normalized.items[0]?.allowed_statuses[0]).toBe("completed");
});

it("uses end-exclusive date occupancy when an appointment ends at local midnight", () => {
  const multiDay = { ...entry, starts_at: "2026-12-19T06:00:00+05:30", ends_at: "2026-12-21T00:00:00+05:30" };
  expect(getCalendarEntryDateKeys(multiDay, "Asia/Kolkata")).toEqual(["2026-12-19", "2026-12-20"]);
});

it("calculates month grids with adjacent dates, leap years and the 62-day limit", () => {
  const range = getServiceBookingCalendarRange("month", "2026-11-15");
  expect(range.dateFrom).toBe("2026-10-26");
  expect(range.dateTo).toBe("2026-12-06");
  expect(addCalendarDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(moveServiceBookingCalendarDate("month", "2026-11-30", 1)).toBe("2026-12-30");
  expect(moveServiceBookingCalendarDate("month", "2026-03-31", -1)).toBe("2026-02-28");
  expect(moveServiceBookingCalendarDate("month", "2028-03-31", -1)).toBe("2028-02-29");
  expect(getCalendarDateDistance(response.date_from, response.date_to)).toBe(6);
});

it("rejects malformed, partial and over-limit calendar responses", () => {
  expect(() => normalizeServiceBookingCalendarResponse({ ...response, total: 2 })).toThrow();
  expect(() => normalizeServiceBookingCalendarResponse({ ...response, items: [{ ...entry, allowed_statuses: null }] })).toThrow();
  expect(() => normalizeServiceBookingCalendarResponse({ ...response, date_to: "2027-02-01" })).toThrow();
  expect(() => normalizeServiceBookingCalendarResponse({ ...response, total: 3001, items: Array.from({ length: 3001 }, () => entry) })).toThrow();
});

it("orders multiple appointments chronologically and selects only an eligible upcoming entry", () => {
  const completed = { ...entry, id: "11111111-1111-4111-8111-111111111114", status: "completed", starts_at: "2026-12-01T08:00:00Z", ends_at: "2026-12-01T09:00:00Z" };
  const active = { ...entry, id: "11111111-1111-4111-8111-111111111113", starts_at: "2026-12-01T10:00:00Z", ends_at: "2026-12-01T12:00:00Z" };
  const later = { ...entry, id: "11111111-1111-4111-8111-111111111112", starts_at: "2026-12-01T13:00:00Z", ends_at: "2026-12-01T14:00:00Z" };
  const now = new Date("2026-12-01T10:30:00Z");

  expect(getUpcomingCalendarEntry([later, completed, active], "2026-12-01", "Asia/Kolkata", now)?.id).toBe(active.id);
  expect(getUpcomingCalendarEntry([active], "2026-11-30", "Asia/Kolkata", now)).toBeNull();
  expect(getUpcomingCalendarEntry([{ ...active, status: "cancelled" }], "2026-12-01", "Asia/Kolkata", now)).toBeNull();
});

it("passes AbortSignal through so superseded range requests can be cancelled", async () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 200, headers: { "content-type": "application/json" } }));
  globalThis.fetch = fetchMock as typeof globalThis.fetch;
  const controller = new AbortController();
  try {
    await getEnterpriseServiceBookingCalendar({ enterpriseId: "enterprise-1", dateFrom: response.date_from, dateTo: response.date_to, timezone: response.timezone }, controller.signal);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ signal: controller.signal });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
});
