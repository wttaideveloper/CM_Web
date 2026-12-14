import type { GroupChatMyReportStatus } from "./group-chat/group-chat.types";

/** Returns the account- and tenant-scoped prefix used by member report queries. */
export function groupChatMyReportsQueryKeyPrefix(userScope: string, tenantScope: string): readonly [string, string, string, string] {
  return ["group-chat", "my-reports", userScope, tenantScope];
}

/** Returns the complete cache key for one member report list state. */
export function groupChatMyReportsQueryKey(userScope: string, tenantScope: string, status: GroupChatMyReportStatus | "", page: number): readonly unknown[] {
  return [...groupChatMyReportsQueryKeyPrefix(userScope, tenantScope), status, page];
}

/** Returns the account- and tenant-scoped cache key for one member report detail. */
export function groupChatMyReportDetailQueryKey(userScope: string, tenantScope: string, reportId: string): readonly unknown[] {
  return [...groupChatMyReportsQueryKeyPrefix(userScope, tenantScope), "detail", reportId];
}
