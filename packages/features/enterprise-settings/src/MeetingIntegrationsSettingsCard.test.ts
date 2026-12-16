import { describe, expect, it, vi } from "vitest";

import { confirmMeetingProviderDisconnect, MEETING_DISCONNECT_CONFIRMATION } from "./MeetingIntegrationsSettingsCard";

describe("Meeting Integration settings safeguards", () => {
  it("requires confirmation before provider disconnect", () => {
    const confirm = vi.fn(() => false);
    expect(confirmMeetingProviderDisconnect(confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledWith(MEETING_DISCONNECT_CONFIRMATION);
  });
});
