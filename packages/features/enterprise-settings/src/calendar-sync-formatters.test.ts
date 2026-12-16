import { describe, expect, it } from "vitest";

import { CALENDAR_SYNC_DISPLAY_TIME_ZONE, formatCalendarSyncTimestamp } from "./calendar-sync-formatters";

describe("Calendar Sync timestamp formatting", () => {
  it("renders backend UTC timestamps in the application calendar timezone", () => {
    const value = "2026-12-03T11:30:00Z";
    const formatted = formatCalendarSyncTimestamp(value);
    const expected = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: CALENDAR_SYNC_DISPLAY_TIME_ZONE,
    }).format(new Date(value));

    expect(formatted).toBe(expected);
    expect(formatted).not.toContain("11:30");
  });

  it("preserves empty and invalid values without inventing a timestamp", () => {
    expect(formatCalendarSyncTimestamp(null)).toBe("Not provided");
    expect(formatCalendarSyncTimestamp("not-a-timestamp")).toBe("not-a-timestamp");
  });
});
