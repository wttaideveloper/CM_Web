import { describe, expect, it } from "vitest";

import { buildAdminServiceBookingsUpstreamPath, validateAdminServiceBookingsQuery } from "./service-booking-proxy.contract";
import { validateAdminServiceBookingSummaryQuery, validateAdminServiceCountsQuery } from "./admin-read.contract";

describe("Super Admin Service Booking proxy contract", () => {
  it("allows the documented Super Admin Service Booking list query", () => {
  const query = new URLSearchParams({
    enterprise_id: "123e4567-e89b-12d3-a456-426614174000",
    service_id: "123e4567-e89b-12d3-a456-426614174001",
    provider_id: "123e4567-e89b-12d3-a456-426614174002",
    status: "confirmed,cancelled", stage: "confirmed", payment_status: "paid", refund_status: "completed",
    source: "customer", delivery_mode: "virtual", q: "wellness", date_from: "2026-11-01", date_to: "2026-11-30",
    when: "upcoming", page: "2", page_size: "25",
  });
    expect(validateAdminServiceBookingsQuery(query)).toBeNull();
    expect(buildAdminServiceBookingsUpstreamPath()).toBe("/api/v1/service-bookings/admin");
  });

  it("rejects unsupported and malformed query values", () => {
    expect(validateAdminServiceBookingsQuery(new URLSearchParams({ booking_id: "booking-1" }))).toMatch(/Unsupported/);
    expect(validateAdminServiceBookingsQuery(new URLSearchParams({ enterprise_id: "not-a-uuid" }))).toMatch(/enterprise_id/);
    expect(validateAdminServiceBookingsQuery(new URLSearchParams({ stage: "pending" }))).toMatch(/stage/);
    expect(validateAdminServiceBookingsQuery(new URLSearchParams({ page_size: "101" }))).toMatch(/page size/);
    expect(validateAdminServiceBookingsQuery(new URLSearchParams({ date_from: "11/01/2026" }))).toMatch(/date_from/);
  });

  it("preserves comma-separated status as an opaque documented string", () => {
    expect(validateAdminServiceBookingsQuery(new URLSearchParams({ status: "pending,confirmed,custom_backend_status" }))).toBeNull();
  });

  it("validates the documented summary filters without assuming response fields", () => {
    expect(validateAdminServiceBookingSummaryQuery(new URLSearchParams({
      enterprise_id: "123e4567-e89b-12d3-a456-426614174000",
      date_from: "2026-11-01",
      date_to: "2026-11-30",
    }))).toBeNull();
    expect(validateAdminServiceBookingSummaryQuery(new URLSearchParams({ status: "confirmed" }))).toMatch(/Unsupported/);
    expect(validateAdminServiceBookingSummaryQuery(new URLSearchParams({ date_from: "11/01/2026" }))).toMatch(/date_from/);
  });

  it("validates the documented bulk Service ID request", () => {
    expect(validateAdminServiceCountsQuery(new URLSearchParams({ service_ids: "service-1,service-2" }))).toBeNull();
    expect(validateAdminServiceCountsQuery(new URLSearchParams())).toMatch(/required/);
    expect(validateAdminServiceCountsQuery(new URLSearchParams({ service_ids: "service-1", page: "1" }))).toMatch(/Unsupported/);
  });
});
