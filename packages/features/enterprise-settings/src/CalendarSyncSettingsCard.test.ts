import { describe, expect, it, vi } from "vitest";

import { CALENDAR_SYNC_DISCONNECT_CONFIRMATION, confirmCalendarSyncDisconnect } from "./CalendarSyncSettingsCard";

describe("Calendar Sync settings safeguards", () => {
  it("requires confirmation before disconnecting", () => {
    const confirm = vi.fn(() => false);
    expect(confirmCalendarSyncDisconnect(confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledWith(CALENDAR_SYNC_DISCONNECT_CONFIRMATION);
  });
});
