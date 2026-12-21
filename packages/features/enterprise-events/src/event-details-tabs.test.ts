import { describe, expect, it } from "vitest";
import { isEventMeetingConfigurationEligible, resolveInitialEventDetailsTab, shouldShowEventMeetingConfigurationTab, type EventDetailsTabId } from "./event-details-tabs";

const supportedTabs: readonly EventDetailsTabId[] = ["overview", "meeting-configuration", "details", "sessions", "reviews"];

describe("Event Details meeting tab selection", () => {
  it("offers meeting configuration only to eligible online and hybrid Events", () => {
    expect(isEventMeetingConfigurationEligible("online", true)).toBe(true);
    expect(isEventMeetingConfigurationEligible("hybrid", true)).toBe(true);
    expect(isEventMeetingConfigurationEligible("in_person", true)).toBe(false);
    expect(isEventMeetingConfigurationEligible("online", false)).toBe(false);
  });

  it("defaults eligible Events to Meeting Configuration while preserving supported explicit tabs and ineligible defaults", () => {
    expect(resolveInitialEventDetailsTab(null, true, supportedTabs)).toBe("meeting-configuration");
    expect(resolveInitialEventDetailsTab("sessions", true, supportedTabs)).toBe("sessions");
    expect(resolveInitialEventDetailsTab("reviews", true, supportedTabs)).toBe("reviews");
    expect(resolveInitialEventDetailsTab("meeting-configuration", false, supportedTabs)).toBe("overview");
    expect(resolveInitialEventDetailsTab(null, false, supportedTabs)).toBe("overview");
    expect(resolveInitialEventDetailsTab("unknown", false, supportedTabs)).toBe("overview");
  });

  it("hides meeting management from Events without operational access, including Provider read-only routes", () => {
    expect(shouldShowEventMeetingConfigurationTab(true, true)).toBe(true);
    expect(shouldShowEventMeetingConfigurationTab(false, true)).toBe(false);
    expect(shouldShowEventMeetingConfigurationTab(true, false)).toBe(false);
  });
});
