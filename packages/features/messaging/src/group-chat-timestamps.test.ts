import assert from "node:assert/strict";
import test from "node:test";
import { formatGroupChatCalendarDate, formatGroupChatDateOnly, formatGroupChatInvitationReceivedAt, formatGroupChatManagementTimestamp, formatGroupChatMessageTimestamp, getGroupChatMessageDateSeparatorKeys, getGroupChatMessageLocalDateKey } from "./group-chat-timestamps.ts";

test("formats invitation received timestamps in the viewer timezone", () => {
  const expected = new Intl.DateTimeFormat(undefined, { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date("2026-11-12T13:35:00Z"));
  assert.equal(formatGroupChatInvitationReceivedAt("2026-11-12T13:35:00Z", "Asia/Kolkata"), expected);
  assert.equal(formatGroupChatInvitationReceivedAt("2026-11-12T13:35:00+00:00", "Asia/Kolkata"), expected);
});

test("omits invitation received time when the backend timestamp is missing or malformed", () => {
  assert.equal(formatGroupChatInvitationReceivedAt(null, "UTC"), null);
  assert.equal(formatGroupChatInvitationReceivedAt("not-a-date", "UTC"), null);
});

test("formats message timestamps for the viewer's local date and time", () => {
  const display = formatGroupChatMessageTimestamp("2026-11-12T09:30:00Z", "Asia/Kolkata");

  assert.equal(display.valid, true);
  assert.match(display.date, /12 Nov 2026/);
  assert.match(display.compactTime, /3:00/);
  assert.match(display.fullTime, /3:00/);
});

test("converts UTC across local midnight", () => {
  const display = formatGroupChatMessageTimestamp("2026-11-12T23:30:00Z", "Asia/Kolkata");

  assert.match(display.date, /13 Nov 2026/);
  assert.match(display.compactTime, /5:00/);
});

test("preserves an explicit timestamp offset before local formatting", () => {
  const display = formatGroupChatMessageTimestamp("2026-11-12T23:30:00+05:30", "UTC");

  assert.match(display.date, /12 Nov 2026/);
  assert.match(display.compactTime, /6:00/);
});

test("treats the backend timezone-less Group timestamp as UTC", () => {
  const display = formatGroupChatMessageTimestamp("2026-11-12T23:30:00", "Asia/Kolkata");

  assert.match(display.date, /13 Nov 2026/);
  assert.match(display.compactTime, /5:00/);
});

test("handles invalid and missing timestamps without throwing", () => {
  assert.deepEqual(formatGroupChatMessageTimestamp("not-a-date"), {
    fullTime: "not-a-date",
    compactTime: "not-a-date",
    date: "Date unavailable",
    valid: false,
  });
  assert.deepEqual(formatGroupChatMessageTimestamp(null), {
    fullTime: "Time unavailable",
    compactTime: "Time unavailable",
    date: "Date unavailable",
    valid: false,
  });
});

test("formats management timestamps in explicit viewer timezones", () => {
  const value = "2026-11-12T13:35:00Z";
  assert.equal(formatGroupChatManagementTimestamp(value, { timeZone: "Asia/Kolkata" }), new Intl.DateTimeFormat(undefined, { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)));
  assert.equal(formatGroupChatManagementTimestamp(value, { timeZone: "America/New_York" }), new Intl.DateTimeFormat(undefined, { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)));
  assert.equal(formatGroupChatManagementTimestamp(value, { timeZone: "Europe/London" }), new Intl.DateTimeFormat(undefined, { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)));
});

test("formats Audit Trail instants consistently for UTC, explicit offsets, and Backend-naive UTC values", () => {
  const expectedFor = (value: string, timeZone: string) => new Intl.DateTimeFormat(undefined, { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const utcValue = "2026-11-25T06:24:00Z";
  assert.equal(formatGroupChatManagementTimestamp(utcValue, { timeZone: "UTC" }), expectedFor(utcValue, "UTC"));
  assert.equal(formatGroupChatManagementTimestamp(utcValue, { timeZone: "Asia/Kolkata" }), expectedFor(utcValue, "Asia/Kolkata"));
  assert.equal(formatGroupChatManagementTimestamp(utcValue, { timeZone: "America/New_York" }), expectedFor(utcValue, "America/New_York"));
  assert.equal(formatGroupChatManagementTimestamp("2026-11-25T11:54:00+05:30", { timeZone: "UTC" }), expectedFor("2026-11-25T11:54:00+05:30", "UTC"));
  assert.equal(formatGroupChatManagementTimestamp("2026-11-25T06:24:00", { timeZone: "Asia/Kolkata" }), expectedFor(utcValue, "Asia/Kolkata"));
});

test("handles management midnight rollover and daylight-saving transitions", () => {
  assert.match(formatGroupChatManagementTimestamp("2026-11-12T23:30:00Z", { timeZone: "Asia/Kolkata" }), /13 Nov 2026/);
  assert.match(formatGroupChatManagementTimestamp("2026-03-08T07:30:00Z", { timeZone: "America/New_York" }), /3:30/);
});

test("preserves date-only values and rejects invalid management dates", () => {
  assert.match(formatGroupChatDateOnly("2026-11-12", "America/New_York") ?? "", /12 Nov 2026/);
  assert.match(formatGroupChatCalendarDate("2026-11-12", "America/New_York") ?? "", /12 Nov 2026/);
  assert.equal(formatGroupChatDateOnly("2026-02-30", "UTC"), null);
  assert.equal(formatGroupChatCalendarDate("not-a-date", "UTC"), null);
  assert.equal(formatGroupChatManagementTimestamp(null, { missingLabel: "Verification date unavailable" }), "Verification date unavailable");
});

test("creates one separator for consecutive messages on the same local date", () => {
  assert.deepEqual(
    getGroupChatMessageDateSeparatorKeys([
      "2026-11-12T09:00:00Z",
      "2026-11-12T10:00:00Z",
      "2026-11-12T11:00:00Z",
    ], "UTC"),
    ["2026-11-12", null, null],
  );
});

test("creates separators when the local calendar date changes", () => {
  assert.deepEqual(
    getGroupChatMessageDateSeparatorKeys([
      "2026-11-12T23:00:00Z",
      "2026-11-13T01:00:00Z",
      "2026-11-14T01:00:00Z",
    ], "UTC"),
    ["2026-11-12", "2026-11-13", "2026-11-14"],
  );
});

test("uses the viewer timezone when a UTC timestamp crosses midnight", () => {
  assert.equal(getGroupChatMessageLocalDateKey("2026-11-12T23:30:00Z", "Asia/Kolkata"), "2026-11-13");
  assert.deepEqual(
    getGroupChatMessageDateSeparatorKeys([
      "2026-11-12T23:00:00Z",
      "2026-11-12T23:30:00Z",
      "2026-11-13T00:00:00Z",
    ], "Asia/Kolkata"),
    ["2026-11-13", null, null],
  );
});

test("does not duplicate a separator when paginated history adds messages from an existing date", () => {
  const firstPage = ["2026-11-12T09:00:00Z", "2026-11-12T10:00:00Z"];
  const olderPage = ["2026-11-12T08:00:00Z", "2026-11-11T23:00:00Z"];
  assert.deepEqual(
    getGroupChatMessageDateSeparatorKeys([...olderPage.reverse(), ...firstPage], "UTC"),
    ["2026-11-11", "2026-11-12", null, null],
  );
});
