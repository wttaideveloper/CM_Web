import assert from "node:assert/strict";
import test from "node:test";

import {
  buildServiceAvailabilitySchedule,
  buildServiceBlockedPeriods,
  blockedPeriodDraftsFromPeriods,
  buildServiceScheduleReviewRows,
  cancellationRulesDraftFromRules,
  createEmptyCancellationRulesDraft,
  formatCancellationRulesSummary,
  hasServiceAvailabilityScheduleChanged,
  parseOptionalMaxParticipants,
  parseNullableNonNegativeInteger,
  validateCancellationRules,
  validateServiceDuration,
  validateMaxParticipants,
  validateMeetingInstructions,
  validateMeetingProvider,
  validateMeetingUrl,
  validateServiceDeliveryMode,
  validateServicePrice,
  validateServiceSchedule,
  validateOptionalNonNegativeInteger,
  validateServiceBlockedPeriods,
  type ServiceScheduleDraft,
} from "./service-validation.ts";

const validWeek: ServiceScheduleDraft[] = [
  { day: "Monday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Sunday", enabled: false, startTime: "", endTime: "", slotLength: "" },
];

test("validates enabled weekly schedules and ignores unavailable days", () => {
  assert.deepEqual(validateServiceSchedule(buildServiceAvailabilitySchedule(validWeek)), {
    isValid: true,
    fieldErrors: {},
  });
});

test("requires schedule values and validates time and slot formats", () => {
  const result = validateServiceSchedule([
    { day: "Monday", is_available: true, start_time: "", end_time: "25:00", slot_length: "0" },
  ]);

  assert.equal(result.isValid, false);
  assert.match(result.fieldErrors.monday, /Start time is required/);
  assert.match(result.fieldErrors.monday, /HH:MM format/);
  assert.match(result.fieldErrors.monday, /positive slot duration/);
});

test("accepts valid working ranges and slot lengths within the working period", () => {
  assert.equal(
    validateServiceSchedule([
      { day: "Monday", is_available: true, start_time: "09:00", end_time: "10:00", slot_length: "60" },
    ]).isValid,
    true,
  );
  assert.equal(
    validateServiceSchedule([
      { day: "Tuesday", is_available: true, start_time: "09:00", end_time: "18:00", slot_length: "45" },
    ]).isValid,
    true,
  );
});

test("rejects equal or reverse working-hour ranges", () => {
  const result = validateServiceSchedule([
    { day: "Monday", is_available: true, start_time: "10:00", end_time: "10:00", slot_length: "30" },
    { day: "Tuesday", is_available: true, start_time: "18:00", end_time: "09:00", slot_length: "30" },
  ]);

  assert.equal(result.isValid, false);
  assert.match(result.fieldErrors.monday, /End time must be later than start time/);
  assert.match(result.fieldErrors.tuesday, /End time must be later than start time/);
});

test("rejects a slot length longer than its working period", () => {
  const result = validateServiceSchedule([
    { day: "Monday", is_available: true, start_time: "09:00", end_time: "10:00", slot_length: "61" },
  ]);

  assert.equal(result.isValid, false);
  assert.match(result.fieldErrors.monday, /Slot length cannot exceed the working period/);
});

test("serializes create and edit schedule state without rewriting values", () => {
  assert.deepEqual(buildServiceAvailabilitySchedule([
    { day: "Monday", enabled: true, startTime: "09:30", endTime: "18:00", slotLength: "45" },
    { day: "Tuesday", enabled: false, startTime: "09:00", endTime: "17:00", slotLength: "60" },
  ]), [
    { day: "monday", is_available: true, start_time: "09:30", end_time: "18:00", slot_length: "45" },
  ]);
});

test("only reports the edit warning when the serialized schedule changes", () => {
  const persisted = buildServiceAvailabilitySchedule(validWeek);

  assert.equal(hasServiceAvailabilityScheduleChanged(persisted, persisted), false);
  assert.equal(
    hasServiceAvailabilityScheduleChanged(persisted, [
      { day: "monday", is_available: true, start_time: "10:00", end_time: "18:00", slot_length: "60" },
    ]),
    true,
  );
  assert.equal(hasServiceAvailabilityScheduleChanged(null, persisted), false);
});

test("builds a complete Monday-to-Sunday review schedule with enabled values", () => {
  assert.deepEqual(buildServiceScheduleReviewRows([
    { day: "Friday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Monday", enabled: true, startTime: "08:30", endTime: "17:15", slotLength: "45" },
    { day: "Sunday", enabled: false, startTime: "", endTime: "", slotLength: "" },
    { day: "Tuesday", enabled: false, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Wednesday", enabled: true, startTime: "10:00", endTime: "16:00", slotLength: "30" },
    { day: "Thursday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Saturday", enabled: false, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  ]), [
    { day: "Monday", enabled: true, startTime: "08:30", endTime: "17:15", slotLength: "45" },
    { day: "Tuesday", enabled: false, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Wednesday", enabled: true, startTime: "10:00", endTime: "16:00", slotLength: "30" },
    { day: "Thursday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Friday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Saturday", enabled: false, startTime: "09:00", endTime: "18:00", slotLength: "60" },
    { day: "Sunday", enabled: false, startTime: "", endTime: "", slotLength: "" },
  ]);
});

test("keeps missing optional review values visible without changing payload serialization", () => {
  const rows = buildServiceScheduleReviewRows([
    { day: "Monday", enabled: true, startTime: "", endTime: "", slotLength: "" },
    { day: "Tuesday", enabled: false, startTime: "", endTime: "", slotLength: "" },
  ]);
  assert.deepEqual(rows[0], { day: "Monday", enabled: true, startTime: "", endTime: "", slotLength: "" });
  assert.deepEqual(rows[1], { day: "Tuesday", enabled: false, startTime: "", endTime: "", slotLength: "" });
});

test("allows blank optional capacity and rejects invalid capacities", () => {
  assert.equal(validateMaxParticipants(""), null);
  assert.equal(validateMaxParticipants("   "), null);
  assert.match(validateMaxParticipants("0") ?? "", /positive whole number/);
  assert.match(validateMaxParticipants("-2") ?? "", /positive whole number/);
  assert.match(validateMaxParticipants("2.5") ?? "", /positive whole number/);
  assert.match(validateMaxParticipants("not-a-number") ?? "", /positive whole number/);
});

test("accepts and parses a valid positive whole-number capacity", () => {
  assert.equal(validateMaxParticipants("25"), null);
  assert.equal(parseOptionalMaxParticipants("25"), 25);
  assert.equal(parseOptionalMaxParticipants(""), undefined);
  assert.equal(parseOptionalMaxParticipants("2.5"), undefined);
});

test("validates service price and duration without changing their payload types", () => {
  assert.equal(validateServicePrice("0"), null);
  assert.equal(validateServicePrice("150.50"), null);
  assert.match(validateServicePrice("") ?? "", /valid service price/);
  assert.match(validateServicePrice("-1") ?? "", /zero or greater/);

  assert.equal(validateServiceDuration("30"), null);
  assert.match(validateServiceDuration("") ?? "", /service duration/);
  assert.match(validateServiceDuration("0") ?? "", /greater than zero/);
  assert.match(validateServiceDuration("-15") ?? "", /greater than zero/);
});

test("validates structured cancellation rules without inventing presets", () => {
  const empty = createEmptyCancellationRulesDraft();
  assert.deepEqual(validateCancellationRules(empty), { isValid: true, isConfigured: false, fieldErrors: {} });

  const configured = validateCancellationRules({
    freeCancellationHours: "24",
    refundPercentBefore: "100",
    refundPercentAfter: "0",
    allowRequestAfterWindow: "true",
  });
  assert.deepEqual(configured.rules, {
    free_cancellation_hours: 24,
    refund_percent_before: 100,
    refund_percent_after: 0,
    allow_request_after_window: true,
  });
  assert.equal(validateCancellationRules({ ...empty, freeCancellationHours: "2161" }).isValid, false);
  assert.equal(validateCancellationRules({ ...empty, refundPercentBefore: "101" }).isValid, false);
  assert.equal(validateCancellationRules({ ...empty, allowRequestAfterWindow: "false" }).isValid, false);
  assert.match(formatCancellationRulesSummary(configured.rules), /24 hours/);
  assert.match(formatCancellationRulesSummary({ free_cancellation_hours: 0, refund_percent_before: 0, refund_percent_after: 0, allow_request_after_window: false }), /0 hours/);
});

test("validates delivery modes and manual meeting fields", () => {
  assert.equal(validateServiceDeliveryMode("virtual"), null);
  assert.match(validateServiceDeliveryMode("zoom") ?? "", /supported/);
  assert.equal(validateMeetingUrl("https://meet.example.test/session"), null);
  assert.match(validateMeetingUrl("not-a-url") ?? "", /valid HTTP/);
  assert.match(validateMeetingProvider("x".repeat(31)) ?? "", /30 characters/);
  assert.match(validateMeetingInstructions("x".repeat(1001)) ?? "", /1000 characters/);
  assert.deepEqual(cancellationRulesDraftFromRules({
    free_cancellation_hours: 12,
    refund_percent_before: 80,
    refund_percent_after: 10,
    allow_request_after_window: false,
  }), {
    freeCancellationHours: "12",
    refundPercentBefore: "80",
    refundPercentAfter: "10",
    allowRequestAfterWindow: "false",
  });
});

test("preserves nullable advanced booking defaults and validates explicit integers", () => {
  assert.equal(validateOptionalNonNegativeInteger("", "Minimum booking notice"), null);
  assert.equal(validateOptionalNonNegativeInteger("0", "Minimum booking notice"), null);
  assert.equal(validateOptionalNonNegativeInteger("60", "Minimum booking notice"), null);
  assert.match(validateOptionalNonNegativeInteger("1.5", "Minimum booking notice") ?? "", /whole number/);
  assert.match(validateOptionalNonNegativeInteger("-1", "Maximum advance booking period") ?? "", /zero or greater/);
  assert.equal(parseNullableNonNegativeInteger(""), null);
  assert.equal(parseNullableNonNegativeInteger("0"), 0);
  assert.equal(parseNullableNonNegativeInteger("60"), 60);
  assert.equal(parseNullableNonNegativeInteger("1.5"), undefined);
});

test("validates explicit blocked periods and serializes edits without dropping stored fields", () => {
  const persisted = blockedPeriodDraftsFromPeriods([{
    start_date: "2026-11-29",
    end_date: "2026-11-29",
    start_time: "09:00",
    end_time: "17:00",
    reason: null,
    backend_reference: "keep-me",
  }]);

  assert.equal(validateServiceBlockedPeriods(persisted).isValid, true);
  assert.deepEqual(buildServiceBlockedPeriods(persisted), [{
    start_date: "2026-11-29",
    end_date: "2026-11-29",
    start_time: "09:00",
    end_time: "17:00",
    reason: null,
    backend_reference: "keep-me",
  }]);

  const edited = { ...persisted[0], startTime: "10:00", reason: "Provider unavailable" };
  assert.deepEqual(buildServiceBlockedPeriods([edited]), [{
    start_date: "2026-11-29",
    end_date: "2026-11-29",
    start_time: "10:00",
    end_time: "17:00",
    reason: "Provider unavailable",
    backend_reference: "keep-me",
  }]);
  assert.deepEqual(buildServiceBlockedPeriods([]), []);
});

test("rejects invalid blocked dates, missing times and reverse same-day ranges", () => {
  const result = validateServiceBlockedPeriods([
    { id: "invalid", startDate: "2026-02-30", endDate: "2026-02-29", startTime: "10:00", endTime: "09:00", reason: "" },
    { id: "reverse", startDate: "2026-11-30", endDate: "2026-11-29", startTime: "09:00", endTime: "10:00", reason: "" },
    { id: "time-reverse", startDate: "2026-11-29", endDate: "2026-11-29", startTime: "10:00", endTime: "09:00", reason: "" },
  ]);
  assert.equal(result.isValid, false);
  assert.match(result.fieldErrors.invalid, /valid start date/);
  assert.match(result.fieldErrors["time-reverse"], /End time must be later/);
  assert.match(result.fieldErrors.reverse, /End date cannot be before start date/);
  assert.equal(validateServiceBlockedPeriods([{ id: "missing", startDate: "2026-11-29", endDate: "2026-11-29", startTime: "", endTime: "", reason: "" }]).isValid, false);
});

test("sends a blocked-period reason exactly as entered without joining other fields", () => {
  const reason = "Provider unavailable — QA test";
  const multilineReason = "Provider unavailable\nQA test";
  const result = buildServiceBlockedPeriods([
    { id: "normal", startDate: "2026-12-03", endDate: "2026-12-03", startTime: "09:00", endTime: "17:00", reason },
    { id: "multiline", startDate: "2026-12-04", endDate: "2026-12-04", startTime: "09:00", endTime: "17:00", reason: multilineReason },
  ]);

  assert.equal(result[0]?.reason, reason);
  assert.equal(result[1]?.reason, multilineReason);
  assert.equal(result[0]?.reason?.includes("Start Date"), false);
  assert.equal(result[0]?.reason?.includes("Field\tValue"), false);
});
