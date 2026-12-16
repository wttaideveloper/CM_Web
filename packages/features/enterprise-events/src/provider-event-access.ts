import { isInternalUserRole } from "@ihp/auth";

import type { EventSessionRecord } from "./events.service";

/** Returns the stable identity of a dedicated session, if the response provides one. */
export function getEventSessionId(session: EventSessionRecord): string | null {
  return "id" in session && typeof session.id === "string" && session.id.trim() ? session.id : null;
}

/** Returns the sessions assigned to the authenticated Provider by global user ID. */
export function getProviderAssignedSessions(
  sessions: readonly EventSessionRecord[],
  providerUserId: string | null | undefined,
): EventSessionRecord[] {
  const normalizedProviderUserId = providerUserId?.trim();
  if (!normalizedProviderUserId) return [];
  return sessions.filter((session) => session.speaker_user_id?.trim() === normalizedProviderUserId);
}

/** Resolves a Calendar session parameter only when it belongs to the Provider's assigned sessions. */
export function getProviderFocusedSessionId(
  requestedSessionId: string | null | undefined,
  assignedSessions: readonly EventSessionRecord[],
): string | null {
  const normalizedRequestedSessionId = requestedSessionId?.trim();
  if (!normalizedRequestedSessionId) return null;
  return assignedSessions.some((session) => getEventSessionId(session) === normalizedRequestedSessionId)
    ? normalizedRequestedSessionId
    : null;
}

/** Returns whether the authenticated tenant role requires the Provider read-only Event experience. */
export function isProviderEventReadOnlyRole(tenantRole: string | null | undefined): boolean {
  return isInternalUserRole(tenantRole);
}
