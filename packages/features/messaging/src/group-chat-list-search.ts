import type { GroupChatContextType, GroupChatMembershipStatus, GroupChatSummary } from "./group-chat/group-chat.types";

/** Empty/loading presentation states for the authenticated Group list. */
export type GroupChatListEmptyState = "loading" | "none" | "no-groups" | "no-matches";
export const GROUP_CHAT_SEARCH_DEBOUNCE_MS = 300;

/** Formats only a backend-confirmed Training or Event association for the compact My Groups metadata line. */
export function getGroupChatListContextLabel(group: Pick<GroupChatSummary, "context_type" | "context_id" | "context_name">): string {
  const contextType = group.context_type?.trim().toLowerCase();
  const contextName = group.context_name?.trim();
  const hasConfirmedAssociation = Boolean(group.context_id?.trim() && contextName);
  if (hasConfirmedAssociation && contextType === "training") return `Training: ${contextName}`;
  if (hasConfirmedAssociation && contextType === "event") return `Event: ${contextName}`;
  if (contextType === "training") return "Training Group";
  if (contextType === "event") return "Event Group";
  return "Group";
}

/** Returns the existing conversation and Group list keys refreshed after a successful send. */
export function getGroupChatMessageSendRefreshKeys(groupId: string): readonly (readonly unknown[])[] {
  return [["group-chat", "messages", groupId], ["group-chat", "groups"]];
}

/** Schedules the existing server-side Group search and cancels superseded keystrokes. */
export function scheduleGroupChatSearch(search: string, applySearch: (value: string) => void): () => void {
  const timeout = globalThis.setTimeout(() => applySearch(search.trim()), GROUP_CHAT_SEARCH_DEBOUNCE_MS);
  return () => globalThis.clearTimeout(timeout);
}

/** Resolves whether the current Group list should show loading, results, or an empty message. */
export function resolveGroupChatListEmptyState(input: {
  search: string;
  isPending: boolean;
  isFetching: boolean;
  isPlaceholderData: boolean;
  hasError: boolean;
  hasItems: boolean;
}): GroupChatListEmptyState {
  if (input.isPending && !input.hasItems) return "loading";
  if (input.hasError || input.hasItems || input.isFetching || input.isPlaceholderData) return "none";
  return input.search.trim() ? "no-matches" : "no-groups";
}

/** Builds an account-, tenant-, search-, and page-scoped Group list cache key. */
export function groupChatGroupListQueryKey(userScope: string, tenantScope: string, search: string, page: number, membership: GroupChatMembershipStatus | "all" = "all", contextType = "" as GroupChatContextType | "", contextId = "") {
  return ["group-chat", "groups", userScope, tenantScope, search.trim(), page, membership, ...(contextType || contextId ? [contextType, contextId] : [])] as const;
}

/** Allows stale placeholders only across searches/pages for the same authenticated account and tenant. */
export function canReuseGroupChatListPlaceholder(previousQueryKey: readonly unknown[] | undefined, userScope: string, tenantScope: string, contextType: GroupChatContextType | "" = "", contextId = ""): boolean {
  return previousQueryKey?.[0] === "group-chat" && previousQueryKey[1] === "groups" && previousQueryKey[2] === userScope && previousQueryKey[3] === tenantScope && (previousQueryKey[7] ?? "") === contextType && (previousQueryKey[8] ?? "") === contextId;
}

/** Builds the account- and tenant-scoped key for the unpaginated context filter options. */
export function groupChatContextOptionsQueryKey(userScope: string, tenantScope: string, membership: GroupChatMembershipStatus | "all" = "all", archived = false) {
  return ["group-chat", "context-options", userScope, tenantScope, membership, archived] as const;
}
