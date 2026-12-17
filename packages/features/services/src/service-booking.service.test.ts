import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  buildServiceBookingDetailUrl,
  buildServiceBookingCancellationApprovalUrl,
  buildServiceBookingCancellationRejectionUrl,
  buildServiceBookingHistoryUrl,
  buildServiceBookingMeetingGenerateUrl,
  buildServiceBookingStatusUrl,
  buildEnterpriseServiceBookingCancellationRequestsUrl,
  buildEnterpriseServiceBookingsUrl,
  buildProviderAssignedServiceBookingsUrl,
  getEnterpriseServiceBookingCancellationRequests,
  getEnterpriseServiceBookings,
  getAllProviderAssignedServiceBookings,
  getProviderAssignedServiceBookings,
  getServiceBookingDetail,
  getServiceBookingHistory,
  generateServiceBookingMeeting,
  approveServiceBookingCancellation,
  normalizeServiceBookingCancellationRequestListResponse,
  normalizeServiceBookingDetailResponse,
  normalizeServiceBookingHistoryResponse,
  normalizeServiceBookingListResponse,
  ServiceBookingApiError,
  serviceBookingMeetingGenerationErrorMessage,
  serviceBookingStatusErrorMessage,
  updateServiceBookingStatus,
  rejectServiceBookingCancellation,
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

function booking(id: string) {
  return {
    id,
    status: "confirmed",
    payment_status: "paid",
    service_id: "service-1",
    service_name: "Wellness consultation",
    provider_id: "provider-1",
    provider_name: "Assigned Provider",
    enterprise_id: "enterprise-1",
    enterprise_name: "Example Enterprise",
    delivery_mode: "in_person",
    starts_at: "2026-11-18T10:00:00+05:30",
    ends_at: "2026-11-18T10:30:00+05:30",
    timezone: "Asia/Kolkata",
    participants: 1,
    amount: 50,
    currency: "USD",
    can_cancel: true,
    cancel_mode: "instant",
    can_reschedule: false,
    can_join: false,
    can_check_in: false,
    customer: {
      user_id: "customer-1",
      name: "Customer One",
      email: "customer@example.test",
      phone: null,
    },
    created_at: "2026-11-16T08:00:00Z",
  };
}

function bookingDetail(id = "booking-1") {
  return {
    ...booking(id),
    duration_minutes: 30,
    venue: {
      name: "Example Clinic",
      line1: "1 Main Street",
      city: "Bengaluru",
      instructions: "Use the east entrance.",
    },
    meeting: null,
    cancel_blocked_reason: null,
    join_blocked_reason: null,
    cancellation_policy_summary: "Free cancellation up to 24 hours before the appointment.",
    cancellation_policy: "Standard policy",
    hold_expires_at: null,
    cancellation: {},
    payment_id: null,
    qr_payload: null,
    notes: "Arrive ten minutes early.",
    history: [
      {
        action: "created",
        from_status: null,
        to_status: "pending",
        actor_role: "customer",
        actor_name: null,
        reason: null,
        at: "2026-11-16T08:00:00Z",
      },
    ],
    allowed_statuses: ["in_progress", "completed", "cancelled"],
    created_by_role: "customer",
    reference: "BK-0001",
    stage: "confirmed",
    source: "customer",
    refund_status: null,
  };
}

function cancellationRequest(id = "request-1") {
  return {
    id,
    booking_id: "booking-1",
    reference: "BK-0001",
    customer: { user_id: "customer-1", name: "Customer One", email: "customer@example.test", phone: null },
    service_id: "service-1",
    service_name: "Wellness consultation",
    provider_id: "provider-1",
    provider_name: "Assigned Provider",
    starts_at: "2026-11-18T10:00:00+05:30",
    ends_at: "2026-11-18T10:30:00+05:30",
    timezone: "Asia/Kolkata",
    reason: "Schedule conflict",
    requested_at: "2026-11-16T08:00:00Z",
    request_status: "pending",
    booking_status: "cancellation_requested",
    payment_status: "paid",
    refund_status: "pending",
  };
}

function liveCancellationBooking(id = "booking-live-1") {
  return {
    id,
    reference: "BK-LIVE-0001",
    status: "cancellation_requested",
    stage: "cancellation_requested",
    service_name: "Wellness consultation",
    provider_name: "Assigned Provider",
    starts_at: "2026-11-18T10:00:00+05:30",
    ends_at: "2026-11-18T10:30:00+05:30",
    timezone: "Asia/Kolkata",
    customer: { user_id: "customer-1", name: "Customer One", email: "customer@example.test", phone: null },
    payment_status: "not_required",
    can_cancel: false,
    refund_status: null,
  };
}

test("serializes the documented enterprise booking filters and scope", () => {
  const url = new URL(`http://localhost${buildEnterpriseServiceBookingsUrl({
    enterpriseId: "enterprise/1",
    search: "customer & service",
    statusFilter: "completed",
    page: 3,
    pageSize: 25,
  })}`);

  assert.equal(url.pathname, "/api/v1/enterprises/enterprise%2F1/service-bookings");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    q: "customer & service",
    status: "completed",
    page: "3",
    page_size: "25",
  });
});

test("maps the upcoming filter to the documented when parameter", () => {
  const url = new URL(`http://localhost${buildEnterpriseServiceBookingsUrl({
    enterpriseId: "enterprise-1",
    statusFilter: "upcoming",
    page: 1,
  })}`);

  assert.equal(url.searchParams.get("when"), "upcoming");
  assert.equal(url.searchParams.has("status"), false);
});

test("serializes provider booking filters without changing the enterprise scope", () => {
  const url = new URL(`http://localhost${buildEnterpriseServiceBookingsUrl({
    enterpriseId: "enterprise-1",
    search: "customer",
    statusFilter: "confirmed",
    serviceId: "service-1",
    paymentStatus: "paid",
    dateFrom: "2026-11-01",
    dateTo: "2026-11-30",
    page: 2,
    pageSize: 10,
  })}`);

  assert.deepEqual(Object.fromEntries(url.searchParams), {
    q: "customer",
    status: "confirmed",
    service_id: "service-1",
    payment_status: "paid",
    date_from: "2026-11-01",
    date_to: "2026-11-30",
    page: "2",
    page_size: "10",
  });
});

test("does not add backend filters for All", () => {
  const url = new URL(`http://localhost${buildEnterpriseServiceBookingsUrl({
    enterpriseId: "enterprise-1",
    statusFilter: "all",
    page: 1,
  })}`);

  assert.equal(url.searchParams.has("q"), false);
  assert.equal(url.searchParams.has("status"), false);
  assert.equal(url.searchParams.has("when"), false);
});

test("builds the Provider-assigned booking collection without an enterprise catalog scope", () => {
  const url = new URL(`http://localhost${buildProviderAssignedServiceBookingsUrl({
    search: "customer",
    statusFilter: "upcoming",
    dateFrom: "2026-11-01",
    dateTo: "2026-11-30",
    page: 2,
    pageSize: 25,
  })}`);

  assert.equal(url.pathname, "/api/v1/service-bookings/assigned");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    q: "customer",
    when: "upcoming",
    date_from: "2026-11-01",
    date_to: "2026-11-30",
    page: "2",
    page_size: "25",
  });
});

test("normalizes booking records and preserves pagination metadata", () => {
  assert.deepEqual(
    normalizeServiceBookingListResponse({
      items: [booking("booking-1")],
      total: 21,
      page: 2,
      page_size: 10,
    }),
    {
      items: [booking("booking-1")],
      total: 21,
      page: 2,
      page_size: 10,
    },
  );
});

test("accepts a valid empty page without fabricating records", () => {
  assert.deepEqual(
    normalizeServiceBookingListResponse({ items: [], total: 0, page: 1, page_size: 10 }),
    { items: [], total: 0, page: 1, page_size: 10 },
  );
});

test("rejects malformed envelopes and booking items", () => {
  assert.throws(
    () => normalizeServiceBookingListResponse({ items: [], total: 0, page: 0, page_size: 10 }),
    /pagination metadata is malformed/,
  );
  assert.throws(
    () => normalizeServiceBookingListResponse({ items: [{ id: "missing-fields" }], total: 1, page: 1, page_size: 10 }),
    /malformed item/,
  );
});

test("passes the enterprise-scoped GET and AbortSignal to the authenticated fetcher", async () => {
  let requestedUrl = "";
  let requestedSignal: AbortSignal | null | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestedSignal = init?.signal;
    return jsonResponse({ items: [], total: 0, page: 1, page_size: 10 });
  }) as typeof fetch;

  const controller = new AbortController();
  await getEnterpriseServiceBookings({
    enterpriseId: "enterprise-1",
    statusFilter: "all",
    page: 1,
  }, controller.signal);

  assert.match(requestedUrl, /\/api\/v1\/enterprises\/enterprise-1\/service-bookings\?/);
  assert.equal(requestedSignal, controller.signal);
});

test("passes the Provider-assigned GET and AbortSignal to the authenticated fetcher", async () => {
  let requestedUrl = "";
  let requestedSignal: AbortSignal | null | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestedSignal = init?.signal;
    return jsonResponse({ items: [], total: 0, page: 1, page_size: 10 });
  }) as typeof fetch;

  const controller = new AbortController();
  await getProviderAssignedServiceBookings({ statusFilter: "all", page: 1 }, controller.signal);

  assert.match(requestedUrl, /\/api\/v1\/service-bookings\/assigned\?/);
  assert.equal(requestedSignal, controller.signal);
});

test("loads every Provider-assigned appointment page for a schedule range", async () => {
  globalThis.fetch = (async (input) => {
    const page = new URL(String(input), "http://localhost").searchParams.get("page");
    return jsonResponse({
      items: [booking(page === "2" ? "booking-2" : "booking-1")],
      total: 2,
      page: Number(page),
      page_size: 1,
    });
  }) as typeof fetch;

  const result = await getAllProviderAssignedServiceBookings({
    statusFilter: "all",
    dateFrom: "2026-11-18",
    dateTo: "2026-11-24",
    page: 1,
    pageSize: 1,
  });

  assert.deepEqual(result.items.map((item) => item.id), ["booking-1", "booking-2"]);
  assert.equal(result.total, 2);
});

test("reports backend failures without changing the request scope", async () => {
  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return jsonResponse({ detail: "Forbidden" }, 403);
  }) as typeof fetch;

  await assert.rejects(
    () => getEnterpriseServiceBookings({ enterpriseId: "enterprise-1", statusFilter: "all", page: 1 }),
    (error: unknown) => error instanceof Error && /Forbidden/.test(error.message),
  );
  assert.match(requestedUrl, /\/api\/v1\/enterprises\/enterprise-1\/service-bookings/);
});

test("keeps out-of-order page responses independent", async () => {
  let resolveFirst: ((response: Response) => void) | undefined;
  let resolveSecond: ((response: Response) => void) | undefined;

  globalThis.fetch = ((input: RequestInfo | URL) => {
    const target = String(input);
    return new Promise<Response>((resolve) => {
      if (target.includes("page=1")) resolveFirst = resolve;
      else resolveSecond = resolve;
    });
  }) as typeof fetch;

  const firstRequest = getEnterpriseServiceBookings({ enterpriseId: "enterprise-1", statusFilter: "all", page: 1 });
  const secondRequest = getEnterpriseServiceBookings({ enterpriseId: "enterprise-1", statusFilter: "all", page: 2 });

  resolveSecond?.(jsonResponse({ items: [booking("second")], total: 2, page: 2, page_size: 1 }));
  resolveFirst?.(jsonResponse({ items: [booking("first")], total: 2, page: 1, page_size: 1 }));

  assert.equal((await secondRequest).items[0]?.id, "second");
  assert.equal((await firstRequest).items[0]?.id, "first");
});

test("builds encoded detail and history paths", () => {
  assert.equal(buildServiceBookingDetailUrl("booking/1"), "/api/v1/service-bookings/booking%2F1");
  assert.equal(buildServiceBookingHistoryUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/history");
  assert.equal(buildServiceBookingMeetingGenerateUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/meeting/generate");
  assert.equal(buildServiceBookingStatusUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/status");
});

test("creates a booking meeting with the documented authenticated POST and no request body", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return jsonResponse({
      booking_id: "booking-1",
      virtual: true,
      status: "created",
      link_source: "generated",
      meeting_link: "https://meet.example.test/booking-1",
      provider: "google_meet",
      provider_label: "Google Meet",
      passcode: null,
      dial_in: null,
      instructions: null,
      auto_generate: true,
      shared_with_slot: false,
      connection_status: "connected",
      last_error: null,
      attempts: 1,
      needs_attention: false,
      generated_at: "2026-12-03T07:41:34.578Z",
      manual_fallback: null,
    });
  }) as typeof fetch;

  const result = await generateServiceBookingMeeting("booking-1");

  assert.equal(result.status, "created");
  assert.equal(requests[0]?.url, "/api/v1/service-bookings/booking-1/meeting/generate");
  assert.equal(requests[0]?.init?.method, "POST");
  assert.equal(requests[0]?.init?.credentials, "include");
  assert.equal(requests[0]?.init?.body, undefined);
});

test("keeps provider failures and manual fallback in the typed generation response", async () => {
  globalThis.fetch = (async () => jsonResponse({
    booking_id: "booking-1",
    virtual: true,
    status: "failed",
    link_source: "none",
    meeting_link: null,
    provider: "google_meet",
    provider_label: "Google Meet",
    passcode: null,
    dial_in: null,
    instructions: null,
    auto_generate: true,
    shared_with_slot: false,
    connection_status: "connected",
    last_error: "Provider authorization expired",
    attempts: 2,
    needs_attention: true,
    generated_at: null,
    manual_fallback: "https://fallback.example.test/booking-1",
  })) as typeof fetch;

  const result = await generateServiceBookingMeeting("booking-1");

  assert.equal(result.status, "failed");
  assert.equal(result.manual_fallback, "https://fallback.example.test/booking-1");
  assert.equal(result.last_error, "Provider authorization expired");
});

test("surfaces disconnected-provider and authorization failures without retrying implicitly", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return jsonResponse({ detail: "Meeting provider needs reconnecting." }, 409);
  }) as typeof fetch;

  await assert.rejects(() => generateServiceBookingMeeting("booking-1"), /needs reconnecting/);
  assert.equal(calls, 1);
  assert.match(serviceBookingMeetingGenerationErrorMessage(new ServiceBookingApiError("Forbidden", 403)), /not authorized/i);
  assert.match(serviceBookingMeetingGenerationErrorMessage(new ServiceBookingApiError("Meeting provider needs reconnecting.", 409)), /needs reconnecting/);
});

test("serializes only the documented enterprise cancellation request pagination", () => {
  const url = new URL(`http://localhost${buildEnterpriseServiceBookingCancellationRequestsUrl({
    enterpriseId: "enterprise/1",
    page: 3,
    pageSize: 25,
  })}`);

  assert.equal(url.pathname, "/api/v1/enterprises/enterprise%2F1/service-bookings/cancellation-requests");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    page: "3",
    page_size: "25",
  });
  assert.equal(url.searchParams.has("q"), false);
  assert.equal(url.searchParams.has("status"), false);
});

test("normalizes cancellation request pagination and rejects malformed data", () => {
  assert.deepEqual(
    normalizeServiceBookingCancellationRequestListResponse({ items: [cancellationRequest()], total: 1, page: 1, page_size: 10 }),
    { items: [cancellationRequest()], total: 1, page: 1, page_size: 10 },
  );
  assert.deepEqual(
    normalizeServiceBookingCancellationRequestListResponse({ items: [], total: 0, page: 1, page_size: 10 }),
    { items: [], total: 0, page: 1, page_size: 10 },
  );
  assert.throws(
    () => normalizeServiceBookingCancellationRequestListResponse({ items: [cancellationRequest()], total: 0, page: 0, page_size: 10 }),
    /pagination metadata is malformed/,
  );
  assert.throws(
    () => normalizeServiceBookingCancellationRequestListResponse({ items: [{ id: "request-1" }], total: 1, page: 1, page_size: 10 }),
    /malformed item/,
  );
});

test("normalizes the live booking-shaped cancellation request without fabricating omitted fields", () => {
  const response = normalizeServiceBookingCancellationRequestListResponse({
    items: [liveCancellationBooking()],
    total: 1,
    page: 1,
    page_size: 10,
  });

  assert.deepEqual(response.items[0], {
    id: "booking-live-1",
    booking_id: "booking-live-1",
    reference: "BK-LIVE-0001",
    customer: { user_id: "customer-1", name: "Customer One", email: "customer@example.test", phone: null },
    service_id: null,
    service_name: "Wellness consultation",
    provider_id: null,
    provider_name: "Assigned Provider",
    starts_at: "2026-11-18T10:00:00+05:30",
    ends_at: "2026-11-18T10:30:00+05:30",
    timezone: "Asia/Kolkata",
    reason: null,
    requested_at: null,
    request_status: "pending",
    booking_status: "cancellation_requested",
    payment_status: "not_required",
    refund_status: null,
    can_cancel: false,
  });
});

test("loads cancellation requests with authenticated enterprise-scoped GET", async () => {
  let requestedUrl = "";
  let requestedSignal: AbortSignal | null | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestedSignal = init?.signal;
    return jsonResponse({ items: [cancellationRequest()], total: 1, page: 1, page_size: 10 });
  }) as typeof fetch;
  const controller = new AbortController();

  const result = await getEnterpriseServiceBookingCancellationRequests({ enterpriseId: "enterprise-1", page: 1 }, controller.signal);

  assert.equal(result.items[0]?.booking_id, "booking-1");
  assert.match(requestedUrl, /\/api\/v1\/enterprises\/enterprise-1\/service-bookings\/cancellation-requests\?/);
  assert.equal(requestedSignal, controller.signal);
});

test("serializes one status update without retry and preserves the backend response", async () => {
  let requestedUrl = "";
  let requestedInit: RequestInit | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestedInit = init;
    return jsonResponse(bookingDetail());
  }) as typeof fetch;

  const result = await updateServiceBookingStatus("booking-1", { status: "completed", reason: "Finished" });

  assert.equal(result.id, "booking-1");
  assert.equal(requestedUrl, "/api/v1/service-bookings/booking-1/status");
  assert.equal(requestedInit?.method, "PATCH");
  assert.deepEqual(JSON.parse(String(requestedInit?.body)), { status: "completed", reason: "Finished" });
  assert.equal(requestedInit?.credentials, "include");
});

test("surfaces status mutation conflicts and does not retry them", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return jsonResponse({ detail: { code: "INVALID_TRANSITION", message: "Transition is no longer allowed." } }, 409);
  }) as typeof fetch;

  await assert.rejects(
    () => updateServiceBookingStatus("booking-1", { status: "completed" }),
    (error: unknown) => error instanceof Error && /Transition is no longer allowed/.test(error.message),
  );
  assert.equal(calls, 1);
});

test("keeps approval conflict messages actionable", () => {
  assert.match(
    serviceBookingStatusErrorMessage(new ServiceBookingApiError("Transition is no longer allowed.", 409, "INVALID_TRANSITION")),
    /Transition is no longer allowed/,
  );
  assert.match(
    serviceBookingStatusErrorMessage(new ServiceBookingApiError("Payment is required.", 409, "PAYMENT_REQUIRED")),
    /Payment is required/,
  );
});

test("serializes approval and rejection bodies without refund overrides", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({ url: String(input), init });
    return jsonResponse(bookingDetail());
  }) as typeof fetch;

  await approveServiceBookingCancellation("booking-1");
  await approveServiceBookingCancellation("booking-1", { reason: "Customer request" });
  await rejectServiceBookingCancellation("booking-1", { reason: "Not eligible" });

  assert.equal(requests[0]?.url, "/api/v1/service-bookings/booking-1/cancellation/approve");
  assert.equal(requests[1]?.url, "/api/v1/service-bookings/booking-1/cancellation/approve");
  assert.equal(requests[2]?.url, "/api/v1/service-bookings/booking-1/cancellation/reject");
  assert.deepEqual(JSON.parse(String(requests[0]?.init?.body)), {});
  assert.deepEqual(JSON.parse(String(requests[1]?.init?.body)), { reason: "Customer request" });
  assert.deepEqual(JSON.parse(String(requests[2]?.init?.body)), { reason: "Not eligible" });
  assert.doesNotMatch(JSON.stringify(requests), /refund_percent/);
});

test("requires three non-whitespace characters for rejection", async () => {
  let called = false;
  globalThis.fetch = (async () => { called = true; return jsonResponse(bookingDetail()); }) as typeof fetch;

  await assert.rejects(() => rejectServiceBookingCancellation("booking-1", { reason: " a " }), /at least 3/);
  assert.equal(called, false);
});

test("builds encoded cancellation decision paths", () => {
  assert.equal(buildServiceBookingCancellationApprovalUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/cancellation/approve");
  assert.equal(buildServiceBookingCancellationRejectionUrl("booking/1"), "/api/v1/service-bookings/booking%2F1/cancellation/reject");
});

test("keeps status error messaging distinct for auth, validation, missing and conflict responses", () => {
  assert.match(serviceBookingStatusErrorMessage(new (class extends Error {})()), /could not be updated/);
  for (const [status, expected] of [[401, "session"], [403, "authorized"], [404, "no longer available"]] as const) {
    assert.match(serviceBookingStatusErrorMessage(new ServiceBookingApiError("Backend error", status)), new RegExp(expected, "i"));
  }
  assert.match(serviceBookingStatusErrorMessage(new ServiceBookingApiError("Invalid reason", 422)), /Invalid reason/);
  assert.match(serviceBookingStatusErrorMessage(new ServiceBookingApiError("Conflict", 409)), /Conflict/);
});

test("normalizes detail fields, optional delivery information and embedded history", () => {
  assert.deepEqual(normalizeServiceBookingDetailResponse(bookingDetail()), bookingDetail());
  assert.deepEqual(
    normalizeServiceBookingDetailResponse({ ...bookingDetail(), meeting: { provider: "Zoom", url: "https://meeting.test" }, venue: null }).meeting,
    { provider: "Zoom", url: "https://meeting.test" },
  );
});

test("preserves expired lifecycle state separately from payment and refund status", () => {
  const response = normalizeServiceBookingDetailResponse({
    ...bookingDetail("booking-expired"),
    status: "expired",
    stage: "expired",
    payment_status: "unpaid",
    refund_status: "pending",
  });

  assert.equal(response.status, "expired");
  assert.equal(response.stage, "expired");
  assert.equal(response.payment_status, "unpaid");
  assert.equal(response.refund_status, "pending");
});

test("keeps free customer confirmation and paid customer pending payment distinct", () => {
  const freeCustomerBooking = normalizeServiceBookingDetailResponse({
    ...bookingDetail("customer-free"),
    created_by_role: "customer",
    status: "confirmed",
    stage: "confirmed",
    payment_status: "not_required",
  });
  const paidCustomerBooking = normalizeServiceBookingDetailResponse({
    ...bookingDetail("customer-paid"),
    created_by_role: "customer",
    status: "pending",
    stage: "pending_payment",
    payment_status: "unpaid",
    hold_expires_at: "2026-11-26T12:00:00Z",
  });

  assert.equal(freeCustomerBooking.status, "confirmed");
  assert.equal(freeCustomerBooking.payment_status, "not_required");
  assert.equal(paidCustomerBooking.status, "pending");
  assert.equal(paidCustomerBooking.stage, "pending_payment");
  assert.equal(paidCustomerBooking.payment_status, "unpaid");
});

test("preserves the confirmed backend history entry for Enterprise booking details", () => {
  const response = normalizeServiceBookingDetailResponse({
    ...bookingDetail("booking-confirmed"),
    history: [{
      action: "created",
      from_status: null,
      to_status: "confirmed",
      actor_role: "admin",
      actor_name: "enterprise admin acc",
      reason: null,
      at: "2026-11-16T17:39:14.933076+05:30",
    }],
  });

  assert.deepEqual(response.history, [{
    action: "created",
    from_status: null,
    to_status: "confirmed",
    actor_role: "admin",
    actor_name: "enterprise admin acc",
    reason: null,
    at: "2026-11-16T17:39:14.933076+05:30",
  }]);
});

test("normalizes empty and malformed history responses", () => {
  assert.deepEqual(normalizeServiceBookingHistoryResponse([]), []);
  assert.deepEqual(
    normalizeServiceBookingHistoryResponse([{ action: "completed" }]),
    [{ action: "completed", from_status: null, to_status: null, actor_role: null, actor_name: null, reason: null, at: null }],
  );
  assert.throws(() => normalizeServiceBookingHistoryResponse({ items: [] }), /history response is malformed/);
  assert.throws(() => normalizeServiceBookingHistoryResponse([{ from_status: "pending" }]), /history contains a malformed item/);
});

test("rejects malformed detail responses without inventing nested data", () => {
  assert.throws(
    () => normalizeServiceBookingDetailResponse({ ...bookingDetail(), duration_minutes: "30" }),
    /detail response is malformed/,
  );
  assert.throws(
    () => normalizeServiceBookingDetailResponse({ ...bookingDetail(), meeting: "not-an-object" }),
    /field meeting is malformed/,
  );
});

test("loads detail and history with the same authenticated GET pattern", async () => {
  const requestedUrls: string[] = [];
  globalThis.fetch = (async (input) => {
    const url = String(input);
    requestedUrls.push(url);
    return url.endsWith("/history")
      ? jsonResponse([{ action: "confirmed", to_status: "confirmed", at: "2026-11-16T09:00:00Z" }])
      : jsonResponse(bookingDetail());
  }) as typeof fetch;

  const [detail, history] = await Promise.all([
    getServiceBookingDetail("booking-1"),
    getServiceBookingHistory("booking-1"),
  ]);

  assert.equal(detail.id, "booking-1");
  assert.equal(history[0]?.action, "confirmed");
  assert.deepEqual(requestedUrls, [
    "/api/v1/service-bookings/booking-1",
    "/api/v1/service-bookings/booking-1/history",
  ]);
});

test("propagates missing-booking authorization errors from detail reads", async () => {
  globalThis.fetch = (async () => jsonResponse({ detail: "Not found" }, 404)) as typeof fetch;

  await assert.rejects(
    () => getServiceBookingDetail("missing-booking"),
    (error: unknown) => error instanceof Error && /Not found/.test(error.message),
  );
});
