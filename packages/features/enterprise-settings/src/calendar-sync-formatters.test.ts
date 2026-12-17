import { describe, expect, it } from "vitest";

import {
  formatCalendarSyncTimestamp,
  formatEnterpriseSettingsTimestamp,
} from "./calendar-sync-formatters";

const TEST_TIME_ZONE = "Asia/Kolkata";

function expectedDisplay(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TEST_TIME_ZONE,
  }).format(new Date(value));
}

function expectedClock(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TEST_TIME_ZONE,
  }).format(new Date(value));
}

function expectedDateParts(value: string): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: TEST_TIME_ZONE,
    })
      .formatToParts(new Date(value))
      .filter(({ type }) => type === "day" || type === "month" || type === "year")
      .map(({ type, value: partValue }) => [type, partValue]),
  );
}

describe("Calendar Sync timestamp formatting", () => {
  it("treats a timezone-less UTC timestamp as 14:38 in Asia/Kolkata", () => {
    const value = "2026-12-03T09:08:00";
    const formatted = formatEnterpriseSettingsTimestamp(value, TEST_TIME_ZONE);

    expect(formatted).toBe(expectedDisplay(`${value}Z`));
    expect(expectedClock(`${value}Z`)).toBe("14:38");
  });

  it("preserves an explicit offset without double-converting it", () => {
    const value = "2026-12-03T09:08:00+05:30";

    expect(formatEnterpriseSettingsTimestamp(value, TEST_TIME_ZONE)).toBe(
      expectedDisplay(value),
    );
    expect(expectedClock(value)).toBe("09:08");
  });

  it("preserves the next local date when UTC conversion crosses midnight", () => {
    const value = "2026-12-03T23:45:00";
    const formatted = formatCalendarSyncTimestamp(value, TEST_TIME_ZONE);

    expect(formatted).toBe(expectedDisplay(`${value}Z`));
    expect(expectedClock(`${value}Z`)).toBe("05:15");
    expect(expectedDateParts(`${value}Z`)).toEqual({ day: "04", month: "12", year: "2026" });
  });

  it("preserves empty and invalid values without inventing a timestamp", () => {
    expect(formatCalendarSyncTimestamp(null)).toBe("Not provided");
    expect(formatCalendarSyncTimestamp("not-a-timestamp")).toBe("not-a-timestamp");
  });
});
