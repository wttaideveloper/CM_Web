export const PLATFORM_MEETING_PROVIDER_DISABLE_CONFIRMATION =
  "Disable this Meeting Provider? New business connections and new meeting generation will be prevented. Existing generated meeting links will continue working, and connected businesses will be notified.";

/** Keeps the destructive provider-disable confirmation explicit and testable. */
export function confirmDisablePlatformMeetingProvider(confirm: (message: string) => boolean): boolean {
  return confirm(PLATFORM_MEETING_PROVIDER_DISABLE_CONFIRMATION);
}
