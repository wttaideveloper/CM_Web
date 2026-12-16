import { describe, expect, it } from "vitest";

import {
  formatTrainingDateOnly,
  formatTrainingDateTime,
  formatTrainingDateTimeValue,
  formatTrainingDateTimeWithTime,
  formatTrainingScheduleRange,
  formatTrainingTimeOnly,
} from "./training-date-time";

describe("Training date/time formatting", () => {
  it("formats date-only ISO values without introducing a time", () => {
    expect(formatTrainingDateOnly("2026-11-19")).toBe("19 Nov 2026");
    expect(formatTrainingDateOnly("2026-11-19T00:00:00")).toBe("19 Nov 2026");
  });

  it("formats stored wall-clock values without timezone shifting", () => {
    expect(formatTrainingDateTime("2026-11-19T15:00:00")).toBe("19 Nov 2026 · 3:00 PM");
    expect(formatTrainingDateTime("2026-11-19T15:00:00Z")).toBe("19 Nov 2026 · 3:00 PM");
    expect(formatTrainingDateTime("2026-11-19T15:00:00+05:30")).toBe("19 Nov 2026 · 3:00 PM");
    expect(formatTrainingDateTime("2026-11-19T15:00:00-08:00")).toBe("19 Nov 2026 · 3:00 PM");
  });

  it("formats clock-only values and separates date/time fields", () => {
    expect(formatTrainingTimeOnly("15:00")).toBe("3:00 PM");
    expect(formatTrainingDateTimeWithTime("2026-11-19", "14:59")).toBe("19 Nov 2026 · 2:59 PM");
  });

  it("collapses same-day ranges while preserving different-day ranges", () => {
    expect(formatTrainingScheduleRange({
      startDate: "2026-11-19T15:00:00",
      endDate: "2026-11-19T17:00:00",
    })).toBe("19 Nov 2026 · 3:00 PM – 5:00 PM");
    expect(formatTrainingScheduleRange({
      startDate: "2026-11-19",
      startTime: "15:00",
      endDate: "2026-11-20",
      endTime: "17:00",
    })).toBe("19 Nov 2026 · 3:00 PM – 20 Nov 2026 · 5:00 PM");
  });

  it("renders missing and invalid values cleanly", () => {
    expect(formatTrainingDateTime(null)).toBe("—");
    expect(formatTrainingDateTime(undefined)).toBe("—");
    expect(formatTrainingDateTime("")).toBe("—");
    expect(formatTrainingDateTime("not a date")).toBe("not a date");
    expect(formatTrainingDateTime("2026-02-30")).toBe("—");
  });

  it("formats composite configured values, including schedule objects", () => {
    expect(formatTrainingDateTimeValue({
      start_date: "2026-11-19T15:00:00",
      end_date: "2026-11-19T17:00:00",
    })).toBe("19 Nov 2026 · 3:00 PM – 5:00 PM");
    expect(formatTrainingDateTimeValue({
      startDate: "2026-11-19",
      startTime: "15:00",
    })).toBe("19 Nov 2026 · 3:00 PM");
    expect(formatTrainingDateTimeValue(["2026-11-19", "2026-11-20"])).toBe("19 Nov 2026, 20 Nov 2026");
    expect(formatTrainingDateTimeValue([])).toBe("—");
  });
});
