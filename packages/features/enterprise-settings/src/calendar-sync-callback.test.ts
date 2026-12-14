import { describe, expect, it } from "vitest";

import { buildCalendarSyncCallbackPath } from "./calendar-sync-callback";

describe("Calendar Sync OAuth callback routing", () => {
  it("preserves only documented callback fields", () => {
    expect(buildCalendarSyncCallbackPath({
      calendar_provider: "google",
      calendar_connected: "true",
      reason: "connected",
      redirect: "https://unexpected.example",
    })).toBe("/admin/settings?calendar_provider=google&calendar_connected=true&reason=connected&tab=calendar");
  });

  it("handles repeated values and an empty callback safely", () => {
    expect(buildCalendarSyncCallbackPath({ calendar_provider: ["microsoft", "google"], calendar_connected: ["false"] })).toBe("/admin/settings?calendar_provider=microsoft&calendar_connected=false&tab=calendar");
    expect(buildCalendarSyncCallbackPath({})).toBe("/admin/settings");
  });
});
