export type EventDetailsTabId = "overview" | "meeting-configuration" | "details" | "sessions" | "registrations" | "attendance" | "reviews" | "discussion" | "reports" | "orders" | "fulfilment" | "blogs";

/** Returns whether persisted Event meeting controls are available for this delivery mode. */
export function isEventMeetingConfigurationEligible(deliveryMode: string, onlineMeetingEnabled: boolean): boolean {
  const normalized = deliveryMode.trim().toLowerCase();
  return onlineMeetingEnabled && (normalized === "online" || normalized === "hybrid");
}

/** Restricts the Enterprise meeting tab to eligible Events with operational detail access. */
export function shouldShowEventMeetingConfigurationTab(meetingEligible: boolean, hasOperationalDataAccess: boolean): boolean {
  return meetingEligible && hasOperationalDataAccess;
}

/** Keeps an explicit supported tab selection ahead of the eligible Event default. */
export function resolveInitialEventDetailsTab(requestedTab: string | null, meetingEligible: boolean, supportedTabs: readonly EventDetailsTabId[]): EventDetailsTabId {
  if (requestedTab === "meeting-configuration" && !meetingEligible) return "overview";
  if (requestedTab && supportedTabs.includes(requestedTab as EventDetailsTabId)) return requestedTab as EventDetailsTabId;
  return meetingEligible ? "meeting-configuration" : "overview";
}
