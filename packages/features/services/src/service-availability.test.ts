import assert from "node:assert/strict";
import test from "node:test";

import {
  formatServiceAvailabilityDate,
  normalizeServiceDetailResponse,
  normalizeServiceGeneratedAvailability,
} from "./service.models.ts";

test("normalizes valid generated availability and preserves slots", () => {
  assert.deepEqual(
    normalizeServiceGeneratedAvailability([
      { day: "Monday", date: "2026-06-22", slots: ["09:00-10:00", "10:00-11:00"] },
    ]),
    [{ day: "Monday", date: "2026-06-22", slots: ["09:00-10:00", "10:00-11:00"] }],
  );
});

test("missing or empty generated availability is safe", () => {
  assert.deepEqual(normalizeServiceGeneratedAvailability(undefined), []);
  assert.deepEqual(normalizeServiceGeneratedAvailability([]), []);
  assert.deepEqual(
    normalizeServiceGeneratedAvailability([{ day: "Tuesday", date: "2026-06-23", slots: [] }]),
    [{ day: "Tuesday", date: "2026-06-23", slots: [] }],
  );
});

test("malformed optional entries are omitted without affecting valid entries", () => {
  assert.deepEqual(
    normalizeServiceGeneratedAvailability([
      null,
      { date: "2026-06-22", slots: ["09:00-10:00"] },
      { day: "Tuesday", date: "not-a-date", slots: ["10:00-11:00"] },
      { day: "Wednesday", date: "2026-06-24", slots: ["11:00-12:00", null, 42] },
    ]),
    [{ day: "Wednesday", date: "2026-06-24", slots: ["11:00-12:00"] }],
  );
});

test("normalizes generated availability while preserving configured weekly schedule", () => {
  const configuredSchedule = [
    { day: "monday", is_available: true, start_time: "09:00", end_time: "18:00", slot_length: "60" },
  ];

  const normalized = normalizeServiceDetailResponse({
    availability_schedule: configuredSchedule,
    availability: [{ day: "Monday", date: "2026-06-22", slots: ["09:00-10:00"] }],
    service_name: "Wellness consultation",
  });

  assert.deepEqual(normalized.availability_schedule, configuredSchedule);
  assert.deepEqual(normalized.availability, [{ day: "Monday", date: "2026-06-22", slots: ["09:00-10:00"] }]);
});

test("preserves nullable advanced availability fields and blocked-period data", () => {
  const blockedPeriods = [{
    start_date: "2026-11-29",
    end_date: "2026-11-29",
    start_time: "09:00",
    end_time: "17:00",
    reason: null,
    backend_reference: "preserve-me",
  }];
  const normalized = normalizeServiceDetailResponse({
    service_name: "Wellness consultation",
    min_notice_minutes: null,
    max_advance_days: 30,
    blocked_periods: blockedPeriods,
  });

  assert.equal(normalized.min_notice_minutes, null);
  assert.equal(normalized.max_advance_days, 30);
  assert.deepEqual(normalized.blocked_periods, blockedPeriods);
});

test("preserves a valid persisted Service banner path during detail normalization", () => {
  const normalized = normalizeServiceDetailResponse({
    service_name: "Yoga class",
    banner_image: "/api/v1/uploads/services/79920555b3ee4756a4bd55258cf214e3.jpg",
  });

  assert.equal(
    normalized.banner_image,
    "/api/v1/uploads/services/79920555b3ee4756a4bd55258cf214e3.jpg",
  );
});

test("removes unsafe detail banner paths instead of inventing a media URL", () => {
  const normalized = normalizeServiceDetailResponse({
    service_name: "Yoga class",
    banner_image: "/api/v1/uploads/services/../private.jpg",
  });

  assert.equal(normalized.banner_image, null);
});

test("formats date-only availability without a timezone shift", () => {
  assert.equal(formatServiceAvailabilityDate("2026-06-22", "en-US"), "Jun 22, 2026");
  assert.equal(formatServiceAvailabilityDate("2026-02-30", "en-US"), null);
  assert.equal(formatServiceAvailabilityDate(undefined), null);
  assert.equal(formatServiceAvailabilityDate(null), null);
});
