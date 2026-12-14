import { redirect } from "next/navigation";

import { buildCalendarSyncCallbackPath, type CalendarSyncCallbackParams } from "@ihp/enterprise-settings";

export default async function CalendarSyncCallbackPage({ searchParams }: { searchParams: Promise<CalendarSyncCallbackParams> }) {
  const incoming = await searchParams;
  redirect(buildCalendarSyncCallbackPath(incoming));
}
