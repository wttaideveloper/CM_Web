import { strict as assert } from "node:assert";
import test from "node:test";

import {
  buildProviderServiceBookingNotificationTarget,
  buildServiceBookingNotificationTarget,
  formatServiceBookingNotificationDetails,
  getServiceBookingNotificationBookingId,
  isServiceBookingNotification,
} from "./service-booking-notification-formatting.ts";
import { formatGroupChatNotificationDetails } from "./group-chat-notification-formatting.ts";
import { resolveNotificationTarget } from "./event-notification-routing.ts";
import { createWorkflowNotificationClient } from "./workflow-notifications.ts";

const bookingMetadata = {
  entity_type: "service_booking",
  entity_id: "booking-1",
  booking_id: "booking-1",
  service_id: "service-1",
  service_name: "Yoga class",
  starts_at: "2026-11-18T10:30:00Z",
  delivery_mode: "in_person",
  status: "pending_approval",
};

test("recognizes only explicit Service Booking entity metadata", () => {
  assert.equal(isServiceBookingNotification({ metadata: bookingMetadata }), true);
  assert.equal(
    isServiceBookingNotification({ metadata: { ...bookingMetadata, entity_type: "event" } }),
    false,
  );
  assert.equal(isServiceBookingNotification({ category: "service_booking", metadata: {} }), false);
  assert.equal(isServiceBookingNotification({ entity_type: "service_booking", booking_id: "booking-2" }), true);
  assert.equal(isServiceBookingNotification({ title: "Booking confirmed", metadata: {} }), false);
});

test("extracts booking_id first and uses entity_id only for a confirmed Service Booking", () => {
  assert.equal(getServiceBookingNotificationBookingId({ metadata: bookingMetadata }), "booking-1");
  assert.equal(
    getServiceBookingNotificationBookingId({ metadata: { entity_type: "service_booking", entity_id: "booking-2" } }),
    "booking-2",
  );
  assert.equal(
    getServiceBookingNotificationBookingId({ metadata: { entity_type: "event", entity_id: "event-1" } }),
    null,
  );
  assert.equal(
    getServiceBookingNotificationBookingId({ metadata: { entity_type: "service_booking", entity_id: "../../users/me" } }),
    null,
  );
});

test("preserves booking metadata and formats the supported display fields", () => {
  const details = formatServiceBookingNotificationDetails({
    title: "New booking requiring approval",
    body: "A customer booked a Service.",
    metadata: bookingMetadata,
  });

  assert.deepEqual(details && {
    title: details.title,
    message: details.message,
    bookingId: details.bookingId,
    serviceId: details.serviceId,
    serviceName: details.serviceName,
    status: details.status,
    deliveryMode: details.deliveryMode,
  }, {
    title: "New booking requiring approval",
    message: "A customer booked a Service.",
    bookingId: "booking-1",
    serviceId: "service-1",
    serviceName: "Yoga class",
    status: "Pending Approval",
    deliveryMode: "In Person",
  });
  assert.match(details?.appointment ?? "", /2026/);
});

test("Service Booking navigation uses the documented management route only", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      metadata: bookingMetadata,
      data: {},
    }, "enterprise"),
    "/admin/services/bookings?booking_id=booking-1",
  );
  assert.equal(
    buildServiceBookingNotificationTarget({ metadata: bookingMetadata }),
    "/admin/services/bookings?booking_id=booking-1",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      metadata: { entity_type: "service_booking", booking_id: "../../users/me" },
      data: {},
    }, "enterprise"),
    "/admin/services/bookings",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      metadata: { entity_type: "service_booking" },
      data: {},
    }, "enterprise"),
    "/admin/services/bookings",
  );
  assert.equal(
    buildServiceBookingNotificationTarget({ metadata: { entity_type: "service_booking" } }),
    "/admin/services/bookings",
  );
});

test("Provider Service Booking notifications use the scoped Provider Services route", () => {
  assert.equal(
    resolveNotificationTarget({ metadata: bookingMetadata }, "provider"),
    "/admin/services?tab=bookings&booking_id=booking-1",
  );
  assert.equal(
    buildProviderServiceBookingNotificationTarget({ metadata: bookingMetadata }),
    "/admin/services?tab=bookings&booking_id=booking-1",
  );
  assert.equal(
    resolveNotificationTarget({ metadata: { entity_type: "service_booking", booking_id: "../../users/me" } }, "provider"),
    "/admin/services?tab=bookings",
  );
  assert.equal(
    resolveNotificationTarget({ metadata: { entity_type: "service_booking" } }, "provider"),
    "/admin/services?tab=bookings",
  );
});

test("missing optional Service Booking metadata stays generic and safe", () => {
  const details = formatServiceBookingNotificationDetails({
    title: "Booking update",
    body: "The booking changed.",
    metadata: { entity_type: "service_booking", starts_at: "not-a-date" },
  });

  assert.equal(details?.serviceName, null);
  assert.equal(details?.status, null);
  assert.equal(details?.appointment, null);
  assert.equal(details?.deliveryMode, null);
  assert.equal(details?.bookingId, null);
});

test("does not repeat booking metadata already present in backend copy", () => {
  const details = formatServiceBookingNotificationDetails({
    title: "Yoga class booking confirmed",
    body: "Your Yoga class booking is confirmed for an in person appointment.",
    metadata: {
      entity_type: "service_booking",
      service_name: "Yoga class",
      delivery_mode: "in_person",
      status: "confirmed",
    },
  });

  assert.equal(details?.serviceName, null);
  assert.equal(details?.deliveryMode, null);
});

test("existing Event booking routing remains distinct from Service Booking routing", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_booking_created",
      metadata: { entity_type: "event", entity_id: "event-1" },
      data: {},
    }, "enterprise"),
    "/admin/events/event-1?tab=registrations",
  );
});

test("existing Training and Group Chat notification formatting remains available", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      metadata: { entity_type: "training", training_id: "training-1", enrollment_id: "enrollment-1" },
      data: {},
      category: "training_enrollment_created",
    }, "enterprise"),
    "/admin/trainings/training-1?tab=enrolments",
  );
  assert.deepEqual(
    formatGroupChatNotificationDetails({
      category: "group_message",
      metadata: { sender_name: "Asha", conversation_id: "group-1" },
      data: {},
      title: "Asha",
      body: "New message",
    })?.senderName,
    "Asha",
  );
});

test("notification history preserves booking metadata and read state", async () => {
  const client = createWorkflowNotificationClient(async () => ({
    items: [{
      id: "notification-booking-1",
      notification_type: "automatic",
      title: "Booking confirmed",
      message: "Your booking was confirmed.",
      is_read: true,
      created_at: "2026-11-17T10:00:00Z",
      metadata: bookingMetadata,
    }],
    pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 },
  }));

  const history = await client.list(1, 20);
  assert.equal(history.items[0]?.is_read, true);
  assert.equal(history.items[0]?.metadata.booking_id, "booking-1");
  assert.equal(history.items[0]?.metadata.entity_type, "service_booking");
});
