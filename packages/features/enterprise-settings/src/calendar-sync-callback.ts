export type CalendarSyncCallbackParams = Record<string, string | string[] | undefined>;

function firstString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Keeps only backend-documented callback fields before returning to Enterprise Settings. */
export function buildCalendarSyncCallbackPath(incoming: CalendarSyncCallbackParams): string {
  const params = new URLSearchParams();
  let hasCallbackParams = false;
  for (const key of ["calendar_provider", "calendar_connected", "reason"]) {
    const value = firstString(incoming[key]);
    if (value) {
      params.set(key, value);
      hasCallbackParams = true;
    }
  }
  if (hasCallbackParams) params.set("tab", "calendar");
  const query = params.toString();
  return query ? `/admin/settings?${query}` : "/admin/settings";
}
