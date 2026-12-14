import { describe, expect, it, vi } from "vitest";

import { confirmDisablePlatformMeetingProvider, PLATFORM_MEETING_PROVIDER_DISABLE_CONFIRMATION } from "../lib/platform-meeting-provider-controls";

describe("Super Admin Meeting Provider controls", () => {
  it("requires confirmation before disabling a provider", () => {
    const confirm = vi.fn(() => false);
    expect(confirmDisablePlatformMeetingProvider(confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledWith(PLATFORM_MEETING_PROVIDER_DISABLE_CONFIRMATION);
  });
});
