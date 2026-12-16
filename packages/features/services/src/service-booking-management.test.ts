import assert from "node:assert/strict";
import test from "node:test";

import {
  getServiceBookingEmptyState,
  getServiceBookingPageLabel,
  getServiceBookingPageSummary,
  getServiceBookingStatusLabel,
  getServiceBookingAllowedNextStatuses,
  getServiceBookingApprovalActions,
  getServiceBookingAttendanceStatuses,
  getServiceBookingApprovalState,
  isValidServiceBookingDeclineReason,
  isValidServiceBookingCancellationReason,
  isServiceBookingCancellationApprovalAllowed,
  isServiceBookingCancellationEligible,
  formatServiceBookingEnum,
  formatServiceBookingAppointment,
  serviceBookingColumnKeys,
  serviceBookingStatusFilters,
  isSafeServiceBookingId,
  readServiceBookingIdQueryParam,
} from "./service-booking-management.ts";

test("exposes the supported booking filters and table columns without data", () => {
  assert.deepEqual(serviceBookingStatusFilters, ["all", "upcoming", "completed", "cancelled"]);
  assert.deepEqual(serviceBookingColumnKeys, [
    "reference",
    "customer",
    "service",
    "provider",
    "dateTime",
    "deliveryMode",
    "bookingStatus",
    "paymentStatus",
    "details",
  ]);
  assert.equal(getServiceBookingStatusLabel("upcoming"), "Upcoming");
});

test("uses only backend-provided allowed statuses and removes the current status", () => {
  assert.deepEqual(getServiceBookingAllowedNextStatuses("confirmed", ["confirmed", "completed", "completed", "cancelled"]), ["completed", "cancelled"]);
  assert.deepEqual(getServiceBookingAllowedNextStatuses("confirmed", null), []);
});

test("returns only exact attendance statuses from the backend allowlist", () => {
  assert.deepEqual(
    getServiceBookingAttendanceStatuses("confirmed", ["in_progress", "completed", "no_show", "unknown", "cancelled"]),
    ["in_progress", "completed", "no_show"],
  );
  assert.deepEqual(getServiceBookingAttendanceStatuses("in_progress", ["in_progress", "completed", "no_show"]), ["completed", "no_show"]);
  assert.deepEqual(getServiceBookingAttendanceStatuses("confirmed", ["cancelled", "reschedule"]), []);
  assert.deepEqual(getServiceBookingAttendanceStatuses("confirmed", null), []);
});

test("classifies approval and payment states without treating every pending booking as approval", () => {
  const approval = {
    status: "pending" as const,
    stage: "legacy_pending_approval",
    payment_status: "not_required" as const,
    hold_expires_at: null,
    created_by_role: "customer",
  };
  assert.equal(getServiceBookingApprovalState(approval), "awaiting_approval");
  assert.equal(getServiceBookingApprovalState({ ...approval, payment_status: "paid" }), "awaiting_approval");
  assert.equal(getServiceBookingApprovalState({ ...approval, payment_status: "unpaid", hold_expires_at: "2026-11-24T12:00:00Z" }), "awaiting_payment");
  assert.equal(getServiceBookingApprovalState({ ...approval, created_by_role: "enterprise_admin" }), null);
  assert.equal(getServiceBookingApprovalState({ ...approval, payment_status: "unpaid" }), null);
  assert.equal(getServiceBookingApprovalState({ ...approval, stage: null }), null);
  assert.deepEqual(getServiceBookingApprovalActions({ ...approval, allowed_statuses: ["confirmed", "cancelled"] }), {
    state: "awaiting_approval",
    canApprove: true,
    canDecline: true,
  });
  assert.deepEqual(getServiceBookingApprovalActions({ ...approval, allowed_statuses: ["confirmed"] }), {
    state: "awaiting_approval",
    canApprove: true,
    canDecline: false,
  });
});

test("requires a three-character decline reason", () => {
  assert.equal(isValidServiceBookingDeclineReason("  "), false);
  assert.equal(isValidServiceBookingDeclineReason("No"), false);
  assert.equal(isValidServiceBookingDeclineReason(" No."), true);
});

test("requires a non-empty direct cancellation reason without imposing a length rule", () => {
  assert.equal(isValidServiceBookingCancellationReason(""), false);
  assert.equal(isValidServiceBookingCancellationReason("   "), false);
  assert.equal(isValidServiceBookingCancellationReason("x"), true);
});

test("allows decisions only for pending cancellation requests and blocks paid approval", () => {
  assert.equal(isServiceBookingCancellationEligible("pending", "cancellation_requested"), true);
  assert.equal(isServiceBookingCancellationEligible("approved", "cancellation_requested"), false);
  assert.equal(isServiceBookingCancellationEligible("pending", "confirmed"), false);
  assert.equal(isServiceBookingCancellationApprovalAllowed("not_required"), true);
  assert.equal(isServiceBookingCancellationApprovalAllowed("unpaid"), true);
  assert.equal(isServiceBookingCancellationApprovalAllowed("paid"), false);
  assert.equal(isServiceBookingCancellationApprovalAllowed("partially_refunded"), false);
});

test("returns a backend-blocked empty state without inventing records", () => {
  assert.deepEqual(getServiceBookingEmptyState(), {
    title: "No booking records available",
    description: "No Service Bookings were returned for this enterprise.",
  });
});

test("keeps pagination labels safe without fabricating totals", () => {
  assert.equal(getServiceBookingPageLabel(1), "Page 1");
  assert.equal(getServiceBookingPageLabel(0), "Page 1");
  assert.equal(getServiceBookingPageLabel(2.5), "Page 1");
  assert.equal(getServiceBookingPageSummary(2, 21, 10), "Page 2 of 3");
  assert.equal(formatServiceBookingEnum("cancellation_requested"), "Cancellation Requested");
});

test("formats appointment date, time range and backend timezone", () => {
  const formatted = formatServiceBookingAppointment(
    "2026-11-17T09:00:00+05:30",
    "2026-11-17T10:00:00+05:30",
    "Asia/Kolkata",
  );
  assert.match(formatted, /Nov 17, 2026/);
  assert.match(formatted, /9:00 AM/);
  assert.match(formatted, /10:00 AM/);
  assert.match(formatted, /Asia\/Kolkata/);
});

test("formats provider appointments in the browser-local timezone when requested", () => {
  const formatted = formatServiceBookingAppointment(
    "2026-11-17T09:00:00Z",
    "2026-11-17T10:00:00Z",
    "Asia/Kolkata",
    null,
  );
  const expectedDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date("2026-11-17T09:00:00Z"));
  assert.match(formatted, new RegExp(expectedDate.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(formatted, /Asia\/Kolkata/);
});

test("accepts only safe booking identifiers from the frontend deep-link query", () => {
  assert.equal(isSafeServiceBookingId("booking-1"), true);
  assert.equal(readServiceBookingIdQueryParam("booking-1"), "booking-1");
  assert.equal(readServiceBookingIdQueryParam("../../users/me"), null);
  assert.equal(readServiceBookingIdQueryParam(""), null);
});
