/** Default display timezone used by the application's calendar views. */
export const CALENDAR_SYNC_DISPLAY_TIME_ZONE = "Asia/Kolkata";

/**
 * Formats a Calendar Sync timestamp in the application's calendar timezone.
 * Calendar Sync history records do not carry a per-record timezone, so a
 * browser-local fallback would make the same backend timestamp display
 * differently for different users.
 */
export function formatCalendarSyncTimestamp(value: string | null): string {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: CALENDAR_SYNC_DISPLAY_TIME_ZONE,
    }).format(date);
}
