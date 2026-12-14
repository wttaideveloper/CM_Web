import { GROUP_CHAT_LIFECYCLE_NOTIFICATION_COPY, GROUP_CHAT_REPORT_NOTIFICATION_COPY } from "./i18n/group-chat-notifications.en";

const GROUP_MESSAGE_CATEGORY = "group_message";
const GROUP_REACTION_CATEGORY = "group_reaction";
const GROUP_REPORT_FILED_CATEGORY = "group_report_filed";
const GROUP_REPORT_STATUS_CATEGORY = "group_report_status";
const GROUP_CLOSED_CATEGORY = "group_closed";
const GROUP_REOPENED_CATEGORY = "group_reopened";
const GROUP_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GENERIC_GROUP_MESSAGE_LABELS = new Set(["new message", "event: new message", "group message"]);
const GROUP_REPORT_STATUSES = new Set(["open", "reviewing", "resolved", "dismissed"]);

/** The notification fields used by the shared Group Chat formatter. */
export interface GroupChatNotificationInput {
  notification_type?: string | null;
  category?: string | null;
  title?: string | null;
  body?: string | null;
  message?: string | null;
  metadata?: Record<string, unknown> | null;
  data?: Record<string, unknown> | null;
}

/** Display-safe Group Chat notification details derived only from backend fields. */
export interface GroupChatNotificationDetails {
  title: string;
  message: string;
  groupName: string | null;
  contextLabel: "Event Group" | "Training Group" | "Group";
  senderName: string | null;
  attachmentLabel: string | null;
}

function readNotificationValue(
  metadata: Record<string, unknown>,
  data: Record<string, unknown>,
  ...keys: readonly string[]
): string | null {
  for (const key of keys) {
    const metadataValue = readNonEmptyString(metadata[key]);
    if (metadataValue) return metadataValue;
    const dataValue = readNonEmptyString(data[key]);
    if (dataValue) return dataValue;
  }
  return null;
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function normalizeDisplayText(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.length > 160 ? `${normalized.slice(0, 157)}...` : normalized;
}

function isGenericGroupMessageLabel(value: string | null): boolean {
  return value ? GENERIC_GROUP_MESSAGE_LABELS.has(value.toLocaleLowerCase()) : false;
}

function readGroupMessageCategory(notification: GroupChatNotificationInput, metadata: Record<string, unknown>, data: Record<string, unknown>): string | null {
  return [
    notification.category,
    metadata.category,
    data.category,
    metadata.type,
    data.type,
    notification.notification_type,
  ].map(readNonEmptyString).find((value): value is string => value !== null)?.toLocaleLowerCase() ?? null;
}

function getAttachmentLabel(value: unknown): string | null {
  const attachmentType = readNonEmptyString(value)?.toLocaleLowerCase();
  if (!attachmentType || attachmentType === "none" || attachmentType === "text") return null;
  if (attachmentType === "image") return "Image attachment";
  if (attachmentType === "audio" || attachmentType === "voice") return "Audio attachment";
  if (attachmentType === "video") return "Video attachment";
  if (attachmentType === "document" || attachmentType === "file") return "Document attachment";
  return "Attachment";
}

function getGroupContextLabel(metadata: Record<string, unknown>, data: Record<string, unknown>): "Event Group" | "Training Group" | "Group" {
  const nestedGroup = [metadata.group, data.group].find((value): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)) ?? {};
  const contextType = [
    metadata.context_type,
    metadata.contextType,
    metadata.group_context_type,
    metadata.groupContextType,
    data.context_type,
    data.contextType,
    data.group_context_type,
    data.groupContextType,
    nestedGroup.context_type,
    nestedGroup.contextType,
  ].map(readNonEmptyString).find((value): value is string => value !== null)?.toLocaleLowerCase();
  if (contextType === "event") return "Event Group";
  if (contextType === "training") return "Training Group";
  return "Group";
}

function isGroupLifecycleCategory(category: string | null): category is "group_closed" | "group_reopened" {
  return category === GROUP_CLOSED_CATEGORY || category === GROUP_REOPENED_CATEGORY;
}

function readSafeGroupName(metadata: Record<string, unknown>, data: Record<string, unknown> = {}): string | null {
  const candidate = normalizeDisplayText(readNotificationValue(metadata, data, "group_name", "groupName"));
  return candidate && !GROUP_ID_PATTERN.test(candidate) ? candidate : null;
}

function formatGroupLifecycleNotificationDetails(
  category: "group_closed" | "group_reopened",
  metadata: Record<string, unknown>,
): GroupChatNotificationDetails {
  const groupName = readSafeGroupName(metadata);
  const copy = category === GROUP_CLOSED_CATEGORY
    ? GROUP_CHAT_LIFECYCLE_NOTIFICATION_COPY.closed
    : GROUP_CHAT_LIFECYCLE_NOTIFICATION_COPY.reopened;

  return {
    title: groupName ? copy.titleWithName(groupName) : copy.fallbackTitle,
    message: copy.message,
    groupName,
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  };
}

function formatGroupReportNotificationDetails(
  metadata: Record<string, unknown>,
  data: Record<string, unknown>,
): GroupChatNotificationDetails {
  const groupName = readSafeGroupName(metadata, data);
  const about = readNotificationValue(metadata, data, "about")?.toLocaleLowerCase();
  const copy = about === "group"
    ? GROUP_CHAT_REPORT_NOTIFICATION_COPY.group
    : about === "message"
      ? GROUP_CHAT_REPORT_NOTIFICATION_COPY.message
      : GROUP_CHAT_REPORT_NOTIFICATION_COPY.generic;

  return {
    title: groupName ? copy.titleWithName(groupName) : copy.fallbackTitle,
    message: copy.message,
    groupName,
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  };
}

function isExactNotificationCategory(notification: GroupChatNotificationInput, category: string): boolean {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  return [notification.category, metadata.category, data.category]
    .map(readNonEmptyString)
    .some((value) => value?.toLocaleLowerCase() === category);
}

function formatGroupReportStatusNotificationDetails(
  notification: GroupChatNotificationInput,
  metadata: Record<string, unknown>,
  data: Record<string, unknown>,
): GroupChatNotificationDetails {
  const groupName = readSafeGroupName(metadata, data);
  const title = normalizeDisplayText(readNonEmptyString(notification.title)) ?? "Report status updated";
  const message = normalizeDisplayText(readNonEmptyString(notification.message) ?? readNonEmptyString(notification.body))
    ?? "Your submitted report status was updated.";

  return {
    title,
    message,
    groupName,
    contextLabel: "Group",
    senderName: null,
    attachmentLabel: null,
  };
}

function getGroupReportStatusTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  if (!isExactNotificationCategory(notification, GROUP_REPORT_STATUS_CATEGORY) || !messagesRoute.startsWith("/")) return null;

  const metadata = notification.metadata ?? {};
  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  if (pathname !== "/admin/messages") return null;

  const params = new URLSearchParams(existingQuery ?? "");
  [
    "conversationId",
    "mode",
    "groupId",
    "messageId",
    "groupSearch",
    "groupPage",
    "contextType",
    "contextId",
    "invitationTab",
    "invitationId",
    "sentStatus",
    "sentGroupId",
    "sentRecipientId",
    "submittedReportStatus",
    "submittedReportPage",
    "submittedReportId",
    "report",
  ].forEach((key) => params.delete(key));
  params.set("tab", "groups");
  params.set("mode", "submitted-reports");

  const status = readNonEmptyString(metadata.status)?.toLocaleLowerCase();
  if (status && GROUP_REPORT_STATUSES.has(status)) params.set("submittedReportStatus", status);

  const reportId = readNonEmptyString(metadata.report_id);
  if (reportId && GROUP_ID_PATTERN.test(reportId)) params.set("submittedReportId", reportId);

  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

function getGroupReportTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  if (readGroupMessageCategory(notification, metadata, data) !== GROUP_REPORT_FILED_CATEGORY || !messagesRoute.startsWith("/")) return null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  // Compliance Reports is currently an Enterprise-only Messages view. Keeping this
  // route guard prevents a report notification from creating an unsupported Provider
  // or platform destination while preserving the existing generic fallback there.
  if (pathname !== "/admin/messages") return null;

  const params = new URLSearchParams(existingQuery ?? "");
  [
    "conversationId",
    "mode",
    "groupId",
    "messageId",
    "groupSearch",
    "groupPage",
    "contextType",
    "contextId",
    "invitationTab",
    "invitationId",
    "sentStatus",
    "sentGroupId",
    "sentRecipientId",
    "submittedReportStatus",
    "submittedReportPage",
    "submittedReportId",
    "report",
  ].forEach((key) => params.delete(key));
  params.set("tab", "compliance-reports");

  const reportId = readNotificationValue(metadata, data, "report_id");
  if (reportId && UUID_PATTERN.test(reportId)) params.set("report", reportId);

  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

function getGroupInvitationTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  const isInvitation = [notification.notification_type, notification.category, metadata.type, metadata.category, data.type, data.category]
    .map(readNonEmptyString)
    .some((value) => value?.toLocaleLowerCase() === "group_invitation");
  if (!isInvitation || !messagesRoute.startsWith("/")) return null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  const params = new URLSearchParams(existingQuery ?? "");
  const groupId = readNotificationValue(metadata, data, "group_id", "groupId", "conversation_id", "conversationId");
  const invitationId = readNotificationValue(metadata, data, "invitation_id", "invitationId");
  params.set("tab", "groups");
  params.set("mode", "invitations");
  if (groupId) params.set("groupId", groupId);
  else params.delete("groupId");
  if (invitationId) params.set("invitationId", invitationId);
  else params.delete("invitationId");
  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

function getAcceptedGroupInvitationTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  const category = (readNonEmptyString(notification.category) ?? readNotificationValue(metadata, data, "category"))?.toLocaleLowerCase();
  const action = readNotificationValue(metadata, data, "action")?.toLocaleLowerCase();
  const entityType = readNotificationValue(metadata, data, "entity_type")?.toLocaleLowerCase();
  if (category !== "group_invitation_accepted" || action !== "accepted" || entityType !== "group" || !messagesRoute.startsWith("/")) return null;

  const groupId = readNotificationValue(metadata, data, "conversation_id", "entity_id");
  if (!groupId || !GROUP_ID_PATTERN.test(groupId)) return null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  const params = new URLSearchParams(existingQuery ?? "");
  params.set("tab", "groups");
  params.delete("mode");
  params.set("groupId", groupId);
  params.delete("invitationId");
  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

function getDeclinedGroupInvitationTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  const category = readNonEmptyString(notification.category) ?? readNotificationValue(metadata, data, "category");
  const action = readNotificationValue(metadata, data, "action");
  const entityType = readNotificationValue(metadata, data, "entity_type");
  if (category !== "group_invitation_declined" || action !== "declined" || entityType !== "group" || !messagesRoute.startsWith("/")) return null;

  const groupId = readNotificationValue(metadata, data, "conversation_id", "entity_id");
  const recipientId = readNotificationValue(metadata, data, "member_user_id");
  const validGroupId = groupId && GROUP_ID_PATTERN.test(groupId) ? groupId : null;
  const validRecipientId = recipientId && GROUP_ID_PATTERN.test(recipientId) ? recipientId : null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  const params = new URLSearchParams(existingQuery ?? "");
  params.set("tab", "groups");
  params.set("mode", "invitations");
  params.set("invitationTab", "sent");
  params.set("sentStatus", "declined");
  if (validGroupId) params.set("sentGroupId", validGroupId);
  else params.delete("sentGroupId");
  if (validGroupId && validRecipientId) params.set("sentRecipientId", validRecipientId);
  else params.delete("sentRecipientId");
  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

function isGroupReactionNotification(
  notification: GroupChatNotificationInput,
  metadata: Record<string, unknown>,
  data: Record<string, unknown>,
): boolean {
  return readGroupMessageCategory(notification, metadata, data) === GROUP_REACTION_CATEGORY
    && readNotificationValue(metadata, data, "entity_type")?.toLocaleLowerCase() === "group_message";
}

function formatGroupReactionNotificationDetails(
  metadata: Record<string, unknown>,
  data: Record<string, unknown>,
): GroupChatNotificationDetails {
  const actorName = normalizeDisplayText(readNotificationValue(metadata, data, "actor_name"));
  const emoji = normalizeDisplayText(readNotificationValue(metadata, data, "emoji"));
  const groupName = normalizeDisplayText(readNotificationValue(metadata, data, "group_name"));
  const messagePreview = normalizeDisplayText(readNotificationValue(metadata, data, "message_preview"));
  const actorLabel = actorName ?? "Someone";
  const groupLabel = groupName ?? "the Group";
  const reactionLabel = emoji ? ` reacted ${emoji}` : " reacted";
  const previewLabel = messagePreview ? `: ${messagePreview}` : ".";

  return {
    title: "Reaction to your message",
    message: `${actorLabel}${reactionLabel} to your message in ${groupLabel}${previewLabel}`,
    groupName,
    contextLabel: getGroupContextLabel(metadata, data),
    senderName: actorName,
    attachmentLabel: null,
  };
}

function getGroupReactionTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  if (!isGroupReactionNotification(notification, metadata, data) || !messagesRoute.startsWith("/")) return null;

  const groupId = readNotificationValue(metadata, data, "conversation_id");
  const messageId = readNotificationValue(metadata, data, "message_id");
  if (!groupId || !messageId || !UUID_PATTERN.test(groupId) || !UUID_PATTERN.test(messageId)) return null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  const params = new URLSearchParams(existingQuery ?? "");
  params.set("tab", "groups");
  params.set("groupId", groupId);
  params.set("messageId", messageId);
  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

function getGroupLifecycleTarget(notification: GroupChatNotificationInput, messagesRoute: string): string | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  const category = readGroupMessageCategory(notification, metadata, data);
  if (!isGroupLifecycleCategory(category) || !messagesRoute.startsWith("/")) return null;

  const groupId = readNotificationValue(metadata, data, "conversation_id", "conversationId");
  if (!groupId || !GROUP_ID_PATTERN.test(groupId)) return null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  const params = new URLSearchParams(existingQuery ?? "");
  params.set("tab", "groups");
  params.set("groupId", groupId);
  [
    "mode",
    "messageId",
    "invitationTab",
    "invitationId",
    "sentStatus",
    "sentGroupId",
    "sentRecipientId",
    "submittedReportStatus",
    "submittedReportPage",
    "submittedReportId",
  ].forEach((key) => params.delete(key));
  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}

/**
 * Formats enriched and legacy Group Chat notifications without performing
 * additional Group or message requests.
 */
export function formatGroupChatNotificationDetails(notification: GroupChatNotificationInput): GroupChatNotificationDetails | null {
  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  const category = readGroupMessageCategory(notification, metadata, data);
  if (isGroupLifecycleCategory(category)) {
    return formatGroupLifecycleNotificationDetails(category, metadata);
  }
  if (isExactNotificationCategory(notification, GROUP_REPORT_STATUS_CATEGORY)) {
    return formatGroupReportStatusNotificationDetails(notification, metadata, data);
  }
  if (category === GROUP_REPORT_FILED_CATEGORY) {
    return formatGroupReportNotificationDetails(metadata, data);
  }
  if (category === GROUP_REACTION_CATEGORY) {
    return isGroupReactionNotification(notification, metadata, data)
      ? formatGroupReactionNotificationDetails(metadata, data)
      : null;
  }
  if (category !== GROUP_MESSAGE_CATEGORY) return null;

  const rawTitle = normalizeDisplayText(readNonEmptyString(notification.title));
  const groupName = rawTitle && !isGenericGroupMessageLabel(rawTitle) ? rawTitle : null;
  const senderName = normalizeDisplayText(readNonEmptyString(metadata.sender_name) ?? readNonEmptyString(data.sender_name));
  const attachmentLabel = getAttachmentLabel(metadata.attachment_type ?? data.attachment_type ?? metadata.message_type ?? data.message_type);
  const backendMessage = normalizeDisplayText(readNonEmptyString(notification.message) ?? readNonEmptyString(notification.body));
  const metadataPreview = normalizeDisplayText(readNonEmptyString(metadata.preview) ?? readNonEmptyString(data.preview));
  const message = [backendMessage, metadataPreview].find((value) => value !== null && !isGenericGroupMessageLabel(value)) ?? attachmentLabel ?? "New message";

  return {
    title: senderName ?? "New message",
    message,
    groupName,
    contextLabel: getGroupContextLabel(metadata, data),
    senderName,
    attachmentLabel,
  };
}

/**
 * Builds the existing Messages route for an authorized Group Chat notification.
 * The workspace resolves authorization and group details; this helper only
 * carries backend-issued identifiers and never uses a display name as identity.
 */
export function getGroupChatNotificationTarget(
  notification: GroupChatNotificationInput,
  messagesRoute: string,
): string | null {
  const acceptedInvitationTarget = getAcceptedGroupInvitationTarget(notification, messagesRoute);
  if (acceptedInvitationTarget) return acceptedInvitationTarget;

  const declinedInvitationTarget = getDeclinedGroupInvitationTarget(notification, messagesRoute);
  if (declinedInvitationTarget) return declinedInvitationTarget;

  const invitationTarget = getGroupInvitationTarget(notification, messagesRoute);
  if (invitationTarget) return invitationTarget;

  const reportStatusTarget = getGroupReportStatusTarget(notification, messagesRoute);
  if (reportStatusTarget) return reportStatusTarget;

  const reportTarget = getGroupReportTarget(notification, messagesRoute);
  if (reportTarget) return reportTarget;

  const lifecycleTarget = getGroupLifecycleTarget(notification, messagesRoute);
  if (lifecycleTarget) return lifecycleTarget;

  const reactionTarget = getGroupReactionTarget(notification, messagesRoute);
  if (reactionTarget) return reactionTarget;

  const metadata = notification.metadata ?? {};
  const data = notification.data ?? {};
  if (readGroupMessageCategory(notification, metadata, data) !== GROUP_MESSAGE_CATEGORY) return null;

  const conversationId = readNotificationValue(metadata, data, "conversation_id", "conversationId");
  if (!conversationId || !messagesRoute.startsWith("/")) return null;

  const routeParts = messagesRoute.split("#");
  const [pathname, existingQuery] = routeParts[0].split("?", 2);
  const params = new URLSearchParams(existingQuery ?? "");
  params.set("tab", "groups");
  params.set("groupId", conversationId);
  const messageId = readNotificationValue(metadata, data, "message_id", "messageId");
  if (messageId) params.set("messageId", messageId);
  return `${pathname}?${params.toString()}${routeParts[1] ? `#${routeParts[1]}` : ""}`;
}
