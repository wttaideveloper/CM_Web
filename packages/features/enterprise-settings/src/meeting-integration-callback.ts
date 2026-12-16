export type MeetingIntegrationCallbackParams = Record<string, string | string[] | undefined>;

function firstString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Keeps only the documented OAuth callback fields before returning to Enterprise Settings. */
export function buildMeetingIntegrationCallbackPath(incoming: MeetingIntegrationCallbackParams): string {
  const params = new URLSearchParams();
  let hasCallbackParams = false;
  for (const key of ["meeting_provider", "meeting_connected"]) {
    const value = firstString(incoming[key]);
    if (value) {
      params.set(key, value);
      hasCallbackParams = true;
    }
  }
  if (hasCallbackParams) params.set("tab", "meetings");
  const query = params.toString();
  return query ? `/admin/settings?${query}` : "/admin/settings";
}
