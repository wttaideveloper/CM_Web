import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  acceptServiceBookingReschedule,
  buildServiceBookingRescheduleDecisionUrl,
  buildServiceBookingRescheduleProposalUrl,
  buildServiceBookingReschedulesUrl,
  createServiceBookingRescheduleProposal,
  declineServiceBookingReschedule,
  getServiceBookingReschedules,
  normalizeServiceBookingRescheduleListResponse,
  normalizeServiceBookingDetailResponse,
  serviceBookingRescheduleErrorMessage,
  ServiceBookingApiError,
  withdrawServiceBookingReschedule,
} from "./service-booking.service.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Bad Request",
    json: async () => body,
  } as Response;
}

function reschedule(kind: "customer_request" | "admin_proposal" = "customer_request") {
  return {
    id: "reschedule-1",
    booking_id: "booking-1",
    kind,
    status: "pending",
    old_starts_at: "2026-12-04T09:00:00+05:30",
    old_ends_at: "2026-12-04T10:00:00+05:30",
    new_starts_at: "2026-12-04T10:30:00+05:30",
    new_ends_at: "2026-12-04T11:30:00+05:30",
    reason: "Provider schedule adjustment",
    decision_reason: null,
    requested_by_role: kind === "customer_request" ? "customer" : "enterprise_admin",
    decided_by_role: null,
    hold_expires_at: "2026-12-04T09:30:00+05:30",
    created_at: "2026-12-01T08:00:00Z",
    decided_at: null,
  };
}

test("normalizes customer and admin reschedule records without inventing status values", () => {
  const records = normalizeServiceBookingRescheduleListResponse([reschedule(), reschedule("admin_proposal")]);
  assert.equal(records[0]?.kind, "customer_request");
  assert.equal(records[1]?.kind, "admin_proposal");
  assert.equal(records[0]?.status, "pending");
  assert.equal(records[0]?.decision_reason, null);
  assert.throws(() => normalizeServiceBookingRescheduleListResponse([{ ...reschedule(), kind: "unknown" }]), /malformed item/);
  assert.throws(() => normalizeServiceBookingRescheduleListResponse({ items: [] }), /response is malformed/);
});

test("preserves verified detail rescheduling fields and rejects malformed values", async () => {
  const booking = {
    id: "booking-1",
    status: "confirmed",
    payment_status: "not_required",
    service_id: "service-1",
    service_name: "Consultation",
    provider_id: null,
    provider_name: null,
    enterprise_id: "enterprise-1",
    enterprise_name: "Enterprise",
    delivery_mode: "virtual",
    starts_at: "2026-12-04T09:00:00+05:30",
    ends_at: "2026-12-04T10:00:00+05:30",
    timezone: "Asia/Kolkata",
    participants: 1,
    amount: 0,
    currency: "INR",
    can_cancel: true,
    cancel_mode: "instant",
    can_reschedule: true,
    can_join: false,
    can_check_in: false,
    customer: { user_id: "customer-1", name: "Customer", email: null, phone: null },
    created_at: "2026-12-01T08:00:00Z",
    duration_minutes: 60,
    venue: null,
    meeting: null,
    cancel_blocked_reason: null,
    join_blocked_reason: null,
    cancellation_policy_summary: "No custom rules.",
    cancellation_policy: null,
    hold_expires_at: null,
    cancellation: {},
    payment_id: null,
    qr_payload: null,
    notes: null,
    allowed_statuses: [],
    created_by_role: "customer",
    reschedule_blocked_reason: null,
    reschedule_count: 1,
    active_reschedule: reschedule(),
  };
  const normalizedBooking = normalizeServiceBookingDetailResponse(booking);
  assert.equal(normalizedBooking.reschedule_count, 1);
  assert.equal(normalizedBooking.active_reschedule?.kind, "customer_request");
  assert.equal(normalizedBooking.reschedule_blocked_reason, null);
  globalThis.fetch = (async () => jsonResponse([reschedule()])) as typeof fetch;
  const records = await getServiceBookingReschedules("booking-1");
  assert.equal(records[0]?.id, "reschedule-1");
  assert.throws(() => normalizeServiceBookingRescheduleListResponse([{ ...reschedule(), status: "" }]), /malformed item/);
});

test("builds documented reschedule paths and proposal body", async () => {
  assert.equal(buildServiceBookingReschedulesUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/reschedules");
  assert.equal(buildServiceBookingRescheduleProposalUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/reschedule-proposals");
  assert.equal(buildServiceBookingRescheduleDecisionUrl("reschedule/1", "accept"), "/api/v1/service-bookings/reschedules/reschedule%2F1/accept");

  let request: { url: string; init?: RequestInit } | null = null;
  globalThis.fetch = (async (input, init) => {
    request = { url: String(input), init };
    return jsonResponse({});
  }) as typeof fetch;
  await createServiceBookingRescheduleProposal("booking-1", { new_starts_at: "2026-12-04T10:30:00+05:30", reason: " Provider schedule adjustment " });
  assert.equal(request?.url, "/api/v1/service-bookings/booking-1/reschedule-proposals");
  assert.deepEqual(JSON.parse(String(request?.init?.body)), { new_starts_at: "2026-12-04T10:30:00+05:30", reason: "Provider schedule adjustment" });
  assert.equal(request?.init?.credentials, "include");
});

test("uses optional decision bodies and preserves documented conflict errors", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return jsonResponse({});
  }) as typeof fetch;
  await acceptServiceBookingReschedule("reschedule-1");
  await declineServiceBookingReschedule("reschedule-1", { reason: "Customer requested another day" });
  await withdrawServiceBookingReschedule("reschedule-1");
  assert.equal(requests[0]?.url, "/api/v1/service-bookings/reschedules/reschedule-1/accept");
  assert.equal(requests[0]?.init?.body, undefined);
  assert.deepEqual(JSON.parse(String(requests[1]?.init?.body)), { reason: "Customer requested another day" });
  assert.equal(requests[2]?.url, "/api/v1/service-bookings/reschedules/reschedule-1/withdraw");
  assert.match(serviceBookingRescheduleErrorMessage(new ServiceBookingApiError("Too late", 409, "RESCHEDULE_TOO_LATE")), /too close/i);
  assert.match(serviceBookingRescheduleErrorMessage(new ServiceBookingApiError("Not allowed", 403, "NOT_ALLOWED")), /not authorized/i);
});
