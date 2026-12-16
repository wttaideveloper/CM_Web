import { redirect } from "next/navigation";

import { buildMeetingIntegrationCallbackPath, type MeetingIntegrationCallbackParams } from "@ihp/enterprise-settings";

export default async function MeetingIntegrationCallbackPage({ searchParams }: { searchParams: Promise<MeetingIntegrationCallbackParams> }) {
  redirect(buildMeetingIntegrationCallbackPath(await searchParams));
}
