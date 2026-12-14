import assert from "node:assert/strict";
import test from "node:test";

import { getUnifiedCalendarEntryDateKeys, normalizeUnifiedCalendarFeed } from "./unified-calendar.models.ts";

const serviceEntry = {
  id: "slot-1",
  module: "service",
  kind: "booking_slot",
  title: "Consultation",
  subtitle: null,
  starts_at: "2026-12-01T03:30:00Z",
  ends_at: "2026-12-01T04:30:00Z",
  timezone: "Asia/Kolkata",
  source_timezone: "Asia/Kolkata",
  status: "confirmed",
  color_key: "service",
  delivery_mode: "virtual",
  enterprise_id: "enterprise-1",
  provider_id: "provider-1",
  provider_name: "Provider",
  attendees: { registered: 1, capacity: 4, pending_payment: 0, available: 3 },
  meeting: { available: true, link_ready: false },
  service_id: "service-1",
  booking_ids: ["booking-1"],
  reference: "SB-1",
  customer_name: "Customer",
  payment_status: "paid",
  event_id: null,
  session_id: null,
  training_id: null,
  detail_path: "/admin/services/bookings?booking_id=booking-1",
};

function feed(items = [serviceEntry]) {
  return {
    items,
    total: items.length,
    date_from: "2026-12-01",
    date_to: "2026-12-07",
    timezone: "Asia/Kolkata",
    range_starts_at: "2026-11-30T18:30:00Z",
    range_ends_at: "2026-12-07T18:30:00Z",
    modules: ["service"],
    scope: "business",
    legend: [{ key: "service", label: "Services" }],
  };
}

const trainingPeriod = {
  ...serviceEntry,
  id: "training:training-1",
  module: "training",
  kind: "training",
  title: "Annual Training",
  starts_at: "2026-12-31T09:00:00+05:30",
  ends_at: "2027-01-02T17:00:00+05:30",
  service_id: null,
  booking_ids: [],
  event_id: null,
  session_id: null,
  training_id: "training-1",
  detail_path: "/admin/trainings/training-1",
};

test("normalizes Service, Event and Training identities and attendee counts", () => {
  const event = { ...serviceEntry, id: "event-session-1", module: "event", kind: "event", service_id: null, booking_ids: [], event_id: "event-1", session_id: null, training_id: null, detail_path: "/api/v1/events/event-1" };
  const training = { ...serviceEntry, id: "training-session-1", module: "training", kind: "session", service_id: null, booking_ids: null, event_id: null, session_id: "session-2", training_id: "training-1", detail_path: "/admin/trainings/training-1" };
  const result = normalizeUnifiedCalendarFeed({ ...feed([serviceEntry, event, training]), total: 3, modules: ["service", "event", "training"] });
  assert.equal(result.items[0].attendees.available, 3);
  assert.deepEqual(result.items[1].booking_ids, []);
  assert.equal(result.items[1].session_id, null);
  assert.equal(result.items[2].training_id, "training-1");
});

test("accepts an overall Training period without a session identifier", () => {
  const result = normalizeUnifiedCalendarFeed({
    ...feed([trainingPeriod]),
    modules: ["training"],
    legend: [{ key: "training", label: "Training" }],
  });
  assert.equal(result.items[0].training_id, "training-1");
  assert.equal(result.items[0].session_id, null);
  assert.deepEqual(getUnifiedCalendarEntryDateKeys(trainingPeriod, "Asia/Kolkata"), ["2026-12-31", "2027-01-01", "2027-01-02"]);
});

test("normalizes a mixed response with aggregate Trainings, Events and Service Bookings", () => {
  const services = Array.from({ length: 4 }, (_, index) => ({ ...serviceEntry, id: `service:${index}`, service_id: `service-${index}`, booking_ids: [`booking-${index}`] }));
  const events = Array.from({ length: 5 }, (_, index) => ({
    ...serviceEntry,
    id: `event:${index}`,
    module: "event",
    kind: "event",
    service_id: null,
    booking_ids: [],
    event_id: `event-${index}`,
    training_id: null,
    detail_path: `/admin/events/event-${index}`,
  }));
  const trainings = Array.from({ length: 3 }, (_, index) => ({ ...trainingPeriod, id: `training:${index}`, training_id: `training-${index}`, detail_path: `/admin/trainings/training-${index}` }));
  const result = normalizeUnifiedCalendarFeed({
    ...feed([...trainings, ...events, ...services]),
    date_to: "2027-01-07",
    range_ends_at: "2027-01-07T18:30:00Z",
    total: 12,
    modules: ["training", "event", "service"],
    legend: [{ key: "training", label: "Training" }, { key: "event", label: "Events" }, { key: "service", label: "Services" }],
  });
  assert.equal(result.items.filter((item) => item.module === "training").length, 3);
  assert.equal(result.items.filter((item) => item.module === "event").length, 5);
  assert.equal(result.items.filter((item) => item.module === "service").length, 4);
  assert.ok(result.items.filter((item) => item.module === "training").every((item) => item.session_id === null));
});

test("normalizes assigned aggregate Events and Event sessions with linked speaker identity", () => {
  const aggregateEvent = {
    ...serviceEntry,
    id: "event:event-1",
    module: "event",
    kind: "event",
    service_id: null,
    booking_ids: [],
    event_id: "event-1",
    session_id: null,
    provider_id: "provider-1",
    provider_name: "Provider",
    training_id: null,
    starts_at: "2026-12-01T23:30:00Z",
    ends_at: "2026-12-02T01:30:00Z",
    detail_path: "/api/v1/events/event-1",
  };
  const eventSession = {
    ...aggregateEvent,
    id: "event:event-1:session-1",
    kind: "event_session",
    session_id: "session-1",
    starts_at: "2026-12-02T03:30:00Z",
    ends_at: "2026-12-02T04:30:00Z",
    detail_path: "/api/v1/events/event-1/sessions/session-1",
  };
  const result = normalizeUnifiedCalendarFeed({
    ...feed([aggregateEvent, eventSession]),
    timezone: "America/New_York",
    range_starts_at: "2026-12-01T05:00:00Z",
    range_ends_at: "2026-12-07T05:00:00Z",
    total: 2,
    modules: ["event"],
    scope: "assigned",
    legend: [{ key: "event", label: "Events" }],
  });

  assert.equal(result.scope, "assigned");
  assert.equal(result.items[0].kind, "event");
  assert.equal(result.items[1].kind, "event_session");
  assert.deepEqual(getUnifiedCalendarEntryDateKeys(result.items[1], "America/New_York"), ["2026-12-01"]);
});

test("normalizes the confirmed two-entry Enterprise response shape", () => {
  const service = {
    ...serviceEntry,
    id: "service_booking:4b1e8168-13e6-453b-9714-fabf84f79738",
    kind: "service_appointment",
    starts_at: "2026-11-30T10:00:00+05:30",
    ends_at: "2026-11-30T11:00:00+05:30",
    status: "no_show",
    service_id: "248de276-20dd-4fe9-be05-e687e596ff63",
    booking_ids: ["4b1e8168-13e6-453b-9714-fabf84f79738"],
    detail_path: "/api/v1/service-bookings/4b1e8168-13e6-453b-9714-fabf84f79738",
  };
  const event = {
    ...serviceEntry,
    id: "event:2306b9f8-c95a-40a2-89d3-f156ef9a777b",
    module: "event",
    kind: "event",
    starts_at: "2026-12-19T06:00:00+05:30",
    ends_at: "2026-12-21T00:00:00+05:30",
    service_id: null,
    booking_ids: [],
    event_id: "2306b9f8-c95a-40a2-89d3-f156ef9a777b",
    session_id: null,
    provider_id: null,
    provider_name: null,
    training_id: null,
    meeting: { online: true, link_ready: true, link_source: null },
    detail_path: "/api/v1/events/2306b9f8-c95a-40a2-89d3-f156ef9a777b",
  };
  const result = normalizeUnifiedCalendarFeed({
    ...feed([service, event]),
    total: 2,
    date_from: "2026-11-30",
    date_to: "2027-01-03",
    range_starts_at: "2026-11-30T00:00:00+05:30",
    range_ends_at: "2027-01-04T00:00:00+05:30",
    modules: ["service", "event", "training"],
  });
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].id, service.id);
  assert.equal(result.items[0].status, "no_show");
  assert.deepEqual(result.items[0].booking_ids, ["4b1e8168-13e6-453b-9714-fabf84f79738"]);
  assert.equal(result.items[1].id, event.id);
  assert.equal(result.items[1].session_id, null);
  assert.equal(result.items[1].meeting?.link_source, null);
  assert.deepEqual(result.items[1].attendees, event.attendees);
  assert.deepEqual(getUnifiedCalendarEntryDateKeys(event, "Asia/Kolkata"), ["2026-12-19", "2026-12-20"]);
});

test("keeps daytime cross-midnight entries on both occupied dates", () => {
  assert.deepEqual(getUnifiedCalendarEntryDateKeys({ starts_at: "2026-12-19T23:00:00+05:30", ends_at: "2026-12-20T02:00:00+05:30" }, "Asia/Kolkata"), ["2026-12-19", "2026-12-20"]);
});

test("rejects incomplete identities, mismatched totals and malformed entries", () => {
  assert.throws(() => normalizeUnifiedCalendarFeed({ ...feed(), total: 2 }));
  assert.throws(() => normalizeUnifiedCalendarFeed({ ...feed(), items: [{ ...serviceEntry, service_id: null }], total: 1 }));
  assert.throws(() => normalizeUnifiedCalendarFeed({ ...feed(), items: [{ ...serviceEntry, ends_at: serviceEntry.starts_at }], total: 1 }));
  assert.throws(() => normalizeUnifiedCalendarFeed({ ...feed([trainingPeriod]), items: [{ ...trainingPeriod, training_id: null }], total: 1, modules: ["training"], legend: [{ key: "training", label: "Training" }] }), /Training entry identity is missing/);
  assert.throws(() => normalizeUnifiedCalendarFeed({ ...feed(), scope: "unknown" }));
});
