import { describe, expect, it } from "vitest";

import { buildMeetingIntegrationCallbackPath } from "./meeting-integration-callback";

describe("Meeting OAuth callback routing", () => {
  it("preserves only documented callback fields", () => {
    expect(buildMeetingIntegrationCallbackPath({ meeting_provider: "google_meet", meeting_connected: "true", unexpected: "https://example.test" })).toBe("/admin/settings?meeting_provider=google_meet&meeting_connected=true&tab=meetings");
  });

  it("handles failed and empty callbacks safely", () => {
    expect(buildMeetingIntegrationCallbackPath({ meeting_provider: ["zoom"], meeting_connected: ["false", "true"] })).toBe("/admin/settings?meeting_provider=zoom&meeting_connected=false&tab=meetings");
    expect(buildMeetingIntegrationCallbackPath({})).toBe("/admin/settings");
  });
});
