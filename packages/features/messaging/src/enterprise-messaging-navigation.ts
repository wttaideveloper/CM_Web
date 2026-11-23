export type MessagingView =
  | "direct"
  | "groups"
  | "compliance-reports"
  | "owner-reassignment"
  | "group-audit"
  | "legal-hold"
  | "secure-message-review";

export const MESSAGING_VIEWS: readonly MessagingView[] = [
  "direct",
  "groups",
  "compliance-reports",
  "owner-reassignment",
  "group-audit",
  "legal-hold",
  "secure-message-review",
];

function isMessagingView(value: string | null): value is MessagingView {
  return value !== null && (MESSAGING_VIEWS as readonly string[]).includes(value);
}

/** Resolves the Messages tab without overriding an explicit supported deep-link target. */
export function resolveMessagingView(searchParams: URLSearchParams): MessagingView {
  const requestedTab = searchParams.get("tab");
  if (isMessagingView(requestedTab)) return requestedTab;

  // Group notifications historically carry groupId/messageId; keep those links useful even
  // when an older producer omitted the explicit tab parameter.
  if (requestedTab === null && searchParams.get("groupId")?.trim()) return "groups";

  return "direct";
}

/** Updates only the Messages tab while preserving all existing query parameters. */
export function buildMessagingViewUrl(pathname: string, currentSearch: string, view: MessagingView): string {
  const params = new URLSearchParams(currentSearch);
  params.set("tab", view);
  return `${pathname}?${params.toString()}`;
}

/** Updates a Messages tab and its existing Group/Audit/Secure Review context. */
export function buildMessagingContextUrl(
  pathname: string,
  currentSearch: string,
  view: MessagingView,
  context: { groupId?: string; messageId?: string; action?: string },
): string {
  const params = new URLSearchParams(currentSearch);
  params.set("tab", view);
  if (context.groupId !== undefined) params.set("groupId", context.groupId);
  if (context.messageId !== undefined) params.set("messageId", context.messageId);
  if (context.action !== undefined) params.set("action", context.action);
  return `${pathname}?${params.toString()}`;
}
