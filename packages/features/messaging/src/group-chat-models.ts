import type { TrainingListItem } from "@ihp/enterprise-trainings";
import type { TenantMember } from "@ihp/enterprise-runtime";
import type { AuthRoles } from "@ihp/auth";
import type { GroupChatDataRequest, GroupChatDataRequestStatus } from "./group-chat/group-chat.types";
import type { CreateGroupChatDataRequestPayload } from "./group-chat/group-chat.types";
import type { CreateGroupChatReportPayload, GroupChatAuditDetailsValue, GroupChatAuditEntry, GroupChatAuditListParams, GroupChatAuditListResponse, GroupChatComplianceReport, GroupChatComplianceReportListParams, GroupChatComplianceReportListResponse, GroupChatComplianceReportStatus, GroupChatComplianceReportUpdateStatus, GroupChatGrievanceOfficer, GroupChatMyReport, GroupChatMyReportListParams, GroupChatMyReportListResponse, GroupChatMyReportStatus, GroupChatMyReportStatusStep, GroupChatMyReportType, GroupChatOriginalMessage, GroupChatReport, GroupChatReportReason, UpdateGroupChatComplianceReportPayload } from "./group-chat/group-chat.types";
import type { ChangeGroupMemberRolePayload, CreateGroupPayload, EditGroupChatMessagePayload, GroupAvatarUploadResponse, GroupChatAttachment, GroupChatAttachmentDisplayMetadata, GroupChatAttachmentType, GroupChatConsentListResponse, GroupChatConsentNotice, GroupChatConsentRecord, GroupChatConsentWithdrawalResponse, GroupChatLeaveResponse, GroupChatInvitation, GroupChatInvitationDetails, GroupChatInvitationResult, GroupChatInvitee, GroupChatLearner as ApiGroupChatLearner, GroupChatLearnerListResponse, GroupChatMember, GroupChatMemberPostingMutePayload, GroupChatMemberRole, GroupChatMessage, GroupChatMessageAttachment, GroupChatMessageHistoryResponse, GroupChatMessageReadStatus, GroupChatMessageReader, GroupChatPagination, GroupChatPermissions, GroupChatProvider as ApiGroupChatProvider, GroupChatProviderListResponse, GroupChatProviderVerificationCandidate, GroupChatReactionDetail, GroupChatReactionDetailsResponse, GroupChatReactionPayload, GroupChatReactionSettings, GroupChatReadSummary, GroupChatReplyReference, GroupChatSentInvitation, GroupChatSentInvitationListResponse, GroupChatSentInvitationMembershipStatus, GroupChatSentInvitationStatus, GroupChatSharedFile, GroupChatSharedFilesResponse, GroupChatSummary, GroupChatVerifiedProvider, GroupChatContextOption, GroupChatContextOptionsResponse, GroupChatHistoryVisibility, GroupChatLegalHoldPayload, GroupChatLegalHoldRequest, HideGroupChatMessagePayload, InviteMembersPayload, RegisterGroupChatVerifiedProviderPayload, ReassignGroupOwnerPayload, ReassignGroupOwnerResponse, ReopenGroupPayload, SendGroupChatAttachmentMessagePayload, SendGroupChatMessagePayload, TransferGroupOwnershipPayload, UpdateGroupDetailsPayload, UpdateGroupSettingsPayload, UpdateGroupPreferencesPayload } from "./group-chat/group-chat.types";

export type GroupChatView = "conversation" | "members" | "settings";

/** Maximum Group name length documented by the shared POST /groups contract. */
export const GROUP_CHAT_NAME_MAX_LENGTH = 120;

/** Maximum Group description length documented by the shared POST /groups contract. */
export const GROUP_CHAT_DESCRIPTION_MAX_LENGTH = 500;

/** Maximum reason length documented by PATCH /groups/{group_id}/settings. */
export const GROUP_CHAT_HISTORY_REASON_MAX_LENGTH = 255;

export type GroupChatHistoryVisibilityValidationError = "visibility_invalid" | "date_required" | "date_invalid" | "reason_too_long";

/** Validates a history visibility timestamp as an explicit, parseable UTC instant. */
export function isValidGroupChatHistoryUtcTimestamp(value: string | null | undefined): boolean {
  const normalized = value?.trim() ?? "";
  return normalized.endsWith("Z") && Number.isFinite(Date.parse(normalized));
}

/** Validates the history setting before a state-changing request is built. */
export function getGroupChatHistoryVisibilityValidationError(input: { visibility: GroupChatHistoryVisibility | string | null | undefined; visibleFromUtc?: string | null; reason?: string | null }): GroupChatHistoryVisibilityValidationError | null {
  if (input.visibility !== "from_join_date" && input.visibility !== "full_history" && input.visibility !== "from_date") return "visibility_invalid";
  if (input.visibility === "from_date" && !isValidGroupChatHistoryUtcTimestamp(input.visibleFromUtc)) return input.visibleFromUtc?.trim() ? "date_invalid" : "date_required";
  if ((input.reason ?? "").trim().length > GROUP_CHAT_HISTORY_REASON_MAX_LENGTH) return "reason_too_long";
  return null;
}

/** Returns whether a requested change is privacy-safe without assuming member join dates. */
export function isPrivacySafeGroupChatHistoryVisibilityChange(input: { currentVisibility: GroupChatHistoryVisibility | null; currentVisibleFromUtc: string | null; nextVisibility: GroupChatHistoryVisibility; nextVisibleFromUtc: string | null }): boolean {
  const current = input.currentVisibility ?? "from_join_date";
  if (current === input.nextVisibility) {
    if (current !== "from_date") return true;
    const currentVisibleFromUtc = input.currentVisibleFromUtc;
    const nextVisibleFromUtc = input.nextVisibleFromUtc;
    if (!isValidGroupChatHistoryUtcTimestamp(currentVisibleFromUtc) || !isValidGroupChatHistoryUtcTimestamp(nextVisibleFromUtc)) return false;
    return Date.parse(nextVisibleFromUtc!) >= Date.parse(currentVisibleFromUtc!);
  }
  if (current === "full_history") return input.nextVisibility === "from_join_date" || input.nextVisibility === "from_date";
  if (current === "from_date" && input.nextVisibility === "from_date") {
    const currentVisibleFromUtc = input.currentVisibleFromUtc;
    const nextVisibleFromUtc = input.nextVisibleFromUtc;
    if (isValidGroupChatHistoryUtcTimestamp(currentVisibleFromUtc) && isValidGroupChatHistoryUtcTimestamp(nextVisibleFromUtc)) return Date.parse(nextVisibleFromUtc!) >= Date.parse(currentVisibleFromUtc!);
  }
  return false;
}

/** Converts an authoritative UTC timestamp to the browser-local datetime-local input value. */
export function formatGroupChatHistoryLocalDateTime(value: string | null): string {
  if (!isValidGroupChatHistoryUtcTimestamp(value)) return "";
  const date = new Date(value!);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Converts a browser-local datetime-local value to an explicit UTC timestamp. */
export function parseGroupChatHistoryLocalDateTime(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) return null;
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hours, minutes, seconds = 0] = timePart.split(":").map(Number);
  const date = new Date(year, month - 1, day, hours, minutes, seconds, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date.getHours() !== hours || date.getMinutes() !== minutes || date.getSeconds() !== seconds) return null;
  return date.toISOString();
}

export type GroupChatDetailsValidationError = "name_required" | "name_too_long" | "description_too_long";

/** A page shape required before a Group name can be treated as fully checked. */
export interface GroupChatNameValidationPage {
  items: readonly Pick<GroupChatSummary, "id" | "name">[];
  pagination: Pick<GroupChatPagination, "page" | "total" | "total_pages">;
}

/** Normalizes the unpaginated, Backend-authorized Training/Event context filter response. */
export function normalizeGroupChatContextOptions(value: unknown): GroupChatContextOptionsResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.total !== "number" || !Number.isInteger(value.total) || value.total < 0) return null;
  const items: GroupChatContextOption[] = [];
  for (const item of value.items) {
    if (!isRecord(item) || (item.context_type !== "training" && item.context_type !== "event") || !isValidGroupChatUuid(readString(item, "context_id") ?? "") || typeof item.group_count !== "number" || !Number.isInteger(item.group_count) || item.group_count < 0) return null;
    items.push({ context_type: item.context_type, context_id: readString(item, "context_id")!, context_name: readString(item, "context_name"), group_count: item.group_count });
  }
  if (value.total < items.length) return null;
  return { items, total: value.total };
}

/** Provides a neutral, non-identifying label when a context name is unavailable. */
export function getGroupChatContextOptionLabel(option: Pick<GroupChatContextOption, "context_type" | "context_name">): string {
  const name = option.context_name?.trim();
  if (name) return name;
  return option.context_type === "training" ? "Training context unavailable" : "Event context unavailable";
}

/** Raised when an authorized Group listing cannot prove that every page was read. */
export class GroupChatNameValidationIncompleteError extends Error {
  constructor() {
    super("The authorized Group list was incomplete, so the name could not be verified.");
    this.name = "GroupChatNameValidationIncompleteError";
  }
}

/** Counts Unicode code points so astral characters are not counted as two characters in the client. */
export function countGroupChatCharacters(value: string): number {
  return Array.from(value).length;
}

/** Validates the name and description values after applying the same trimming as the create payload builders. */
export function validateGroupChatDetails(name: string, description: string): GroupChatDetailsValidationError | null {
  const normalizedName = name.trim();
  const normalizedDescription = description.trim();
  if (!normalizedName) return "name_required";
  if (countGroupChatCharacters(normalizedName) > GROUP_CHAT_NAME_MAX_LENGTH) return "name_too_long";
  if (countGroupChatCharacters(normalizedDescription) > GROUP_CHAT_DESCRIPTION_MAX_LENGTH) return "description_too_long";
  return null;
}

/** Normalizes a Group name for the best-effort, case-insensitive frontend comparison. */
export function normalizeGroupChatNameForComparison(value: string): string {
  return value.trim().toLowerCase();
}

/** Finds a matching Group name while optionally excluding the Group being renamed. */
export function hasDuplicateGroupChatName(groups: readonly Pick<GroupChatSummary, "id" | "name">[], candidateName: string, excludedGroupId?: string | null): boolean {
  const normalizedCandidate = normalizeGroupChatNameForComparison(candidateName);
  if (!normalizedCandidate) return false;
  const normalizedExcludedGroupId = excludedGroupId?.trim() || null;
  return groups.some((group) => group.id !== normalizedExcludedGroupId && normalizeGroupChatNameForComparison(group.name) === normalizedCandidate);
}

/** Loads every page before checking a Group name, rejecting incomplete pagination instead of claiming uniqueness. */
export async function hasDuplicateGroupChatNameAcrossPages(candidateName: string, loadPage: (page: number) => Promise<GroupChatNameValidationPage>, excludedGroupId?: string | null): Promise<boolean> {
  const firstPage = await loadPage(1);
  const total = firstPage.pagination.total;
  const totalPages = firstPage.pagination.total_pages;
  if (!Number.isInteger(total) || total < 0 || !Number.isInteger(totalPages) || totalPages < 1 || firstPage.pagination.page !== 1) throw new GroupChatNameValidationIncompleteError();
  const allGroups = [...firstPage.items];
  for (let page = 2; page <= totalPages; page += 1) {
    const nextPage = await loadPage(page);
    if (nextPage.pagination.page !== page || nextPage.pagination.total !== total || nextPage.pagination.total_pages !== totalPages) throw new GroupChatNameValidationIncompleteError();
    allGroups.push(...nextPage.items);
  }
  if (allGroups.length !== total) throw new GroupChatNameValidationIncompleteError();
  return hasDuplicateGroupChatName(allGroups, candidateName, excludedGroupId);
}

export const GROUP_CHAT_REPORT_REASONS: readonly { value: GroupChatReportReason; label: string }[] = [
  { value: "harassment", label: "Harassment" },
  { value: "privacy", label: "Privacy concern" },
  { value: "health_information", label: "Health information" },
  { value: "spam", label: "Spam" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "safety", label: "Safety concern" },
  { value: "other", label: "Other" },
];
export type GroupRole = "Owner" | "Admin" | "Member";
export type MembershipStatus = "active" | "invited" | "pending" | "removed" | "left" | "declined";
export type ProviderVerificationStatus = "verified" | "unverified" | "unavailable";
export type MemberManagementAction = "make-admin" | "remove-admin" | "remove-member";
/** Actions available in the live Group Chat member-role menu. */
export type GroupChatMemberRoleAction = "make-admin" | "remove-admin";
/** Actions available for active members and pending invitations. */
export type GroupChatMemberAction = GroupChatMemberRoleAction | "remove-member" | "cancel-invitation" | "mute-posting" | "unmute-posting" | "transfer-ownership";
export type GroupChatMemberPostingAction = "mute-posting" | "unmute-posting";

/** Returns whether the authenticated tenant role may enter Event Group creation. */
export function canCreateEventGroup(roles: AuthRoles | null | undefined): boolean {
  if (!roles) return false;
  const roleValues = [roles.tenantRole, ...roles.tenantRbacRoles].map((role) => role.trim().toLowerCase());
  if (roleValues.includes("internal_user")) return false;
  return roleValues.includes("tenant_owner") || roleValues.includes("tenant_admin");
}

export type GroupLearner = {
  id: string;
  name: string;
  email: string;
  status: string;
  eligible: boolean;
};

export type GroupProvider = {
  id: string;
  name: string;
  role: string;
  email: string;
};

export type GroupDraft = {
  training: TrainingListItem | null;
  learners: GroupLearner[];
  providers: GroupProvider[];
  name: string;
  description: string;
  postingPermission: "admins" | "members";
  capacity: number;
};

export type PreviewGroupMember = {
  id: string;
  name: string;
  role: GroupRole;
  kind: "learner" | "provider";
  membershipStatus: MembershipStatus;
  providerVerificationStatus?: ProviderVerificationStatus;
};

export const PREVIEW_GROUP_MEMBERS: PreviewGroupMember[] = [
  { id: "preview-owner", name: "Group owner", role: "Owner", kind: "provider", membershipStatus: "active", providerVerificationStatus: "verified" },
  { id: "preview-provider", name: "Training provider", role: "Member", kind: "provider", membershipStatus: "active", providerVerificationStatus: "unavailable" },
  { id: "preview-verified-provider", name: "Verified provider (preview)", role: "Member", kind: "provider", membershipStatus: "active", providerVerificationStatus: "verified" },
  { id: "preview-learner-one", name: "Enrolled learner", role: "Member", kind: "learner", membershipStatus: "active" },
];

/** Returns the locally previewed actions available to the current group role. */
export function getMemberManagementActions(viewerRole: GroupRole, member: PreviewGroupMember): readonly MemberManagementAction[] {
  if (member.membershipStatus !== "active" || member.role === "Owner") return [];
  if (viewerRole === "Member") return [];
  if (viewerRole === "Admin") return member.role === "Member" ? ["remove-member"] : [];
  if (member.role === "Admin") return ["remove-admin", "remove-member"];
  if (member.kind === "provider" && member.providerVerificationStatus === "verified") return ["make-admin", "remove-member"];
  return ["remove-member"];
}

/** Applies a mock-only membership action without contacting a backend service. */
export function applyPreviewMemberAction(members: readonly PreviewGroupMember[], memberId: string, action: MemberManagementAction): PreviewGroupMember[] {
  if (action === "remove-member") return members.filter((member) => member.id !== memberId);

  return members.map((member) => {
    if (member.id !== memberId || member.role === "Owner") return member;
    return { ...member, role: action === "make-admin" ? "Admin" : "Member" };
  });
}

/** Returns whether the backend has authorized a learner for a future invitation. */
export function isGroupChatLearnerSelectable(learner: ApiGroupChatLearner): boolean {
  return Boolean(learner.user_id && learner.can_invite);
}

/** Returns whether a Provider can be selected as an additional group member. */
export function isGroupChatProviderSelectable(provider: ApiGroupChatProvider): boolean {
  return Boolean(provider.user_id && !provider.is_me);
}

/** Calculates additional member capacity after reserving the group owner slot. */
export function remainingGroupChatMemberSlots(maxMembers: number, selectedCount: number): number {
  return Math.max(0, Math.max(1, maxMembers) - 1 - Math.max(0, selectedCount));
}

/** Summarizes the existing owner-reserved capacity model without changing enforcement. */
export function summarizeGroupChatCapacity(maxMembers: number, selectedCount: number): { maxMembers: number; selectedCount: number; invitationSlotsAvailable: number; ownerReserved: number } {
  const normalizedMaxMembers = Math.max(1, maxMembers);
  const normalizedSelectedCount = Math.max(0, selectedCount);
  return {
    maxMembers: normalizedMaxMembers,
    selectedCount: normalizedSelectedCount,
    invitationSlotsAvailable: remainingGroupChatMemberSlots(normalizedMaxMembers, normalizedSelectedCount),
    ownerReserved: 1,
  };
}

/** Uses the backend total for the current learner query rather than the loaded page length. */
export function getGroupChatAvailableLearnerCount(response: Pick<GroupChatLearnerListResponse, "pagination" | "eligible_total"> | null | undefined): number | null {
  if (!response) return null;
  return response.eligible_total ?? response.pagination.total;
}

/** Uses the backend total for the current Provider query rather than the loaded page length. */
export function getGroupChatAvailableProviderCount(response: Pick<GroupChatProviderListResponse, "pagination"> | null | undefined): number | null {
  return response?.pagination.total ?? null;
}

/** Prevents a previous Training result set from being selected for a newer search. */
export function isGroupChatTrainingSearchResultStale(rawSearch: string, debouncedSearch: string, hasData: boolean, isFetching: boolean, isPlaceholderData: boolean, isError: boolean): boolean {
  if (!hasData) return false;
  return rawSearch.trim() !== debouncedSearch.trim() || isFetching || isPlaceholderData || isError;
}

/** Formats invitation outcome counts without claiming skipped entries were successful. */
export function formatGroupChatInvitationFeedback(kind: "learner" | "Provider", result: GroupChatInvitationResult): string | null {
  const invitedCount = result.invited.length;
  const skippedCount = result.skipped.length;
  const noun = kind === "Provider" ? (invitedCount === 1 ? "Provider" : "Providers") : (invitedCount === 1 ? "learner" : "learners");
  if (invitedCount > 0) {
    const success = `${invitedCount} ${noun} invited successfully.`;
    return skippedCount > 0 ? `${success} ${skippedCount} skipped.` : success;
  }
  if (skippedCount > 0) return `No ${kind === "Provider" ? "Providers" : "learners"} were invited. ${skippedCount} skipped.`;
  return null;
}

/** Identifies the backend status used for an outgoing invitation not yet accepted. */
export function isGroupChatPendingMember(member: Pick<GroupChatMember, "membership_status">): boolean {
  const status = member.membership_status.trim().toLowerCase();
  return status === "invited" || status === "pending";
}

/** Splits a visible member response while keeping removed and unknown statuses out of Active Members. */
export function splitGroupChatMembers(members: readonly GroupChatMember[]): { active: GroupChatMember[]; pending: GroupChatMember[]; excluded: GroupChatMember[] } {
  return members.reduce<{ active: GroupChatMember[]; pending: GroupChatMember[]; excluded: GroupChatMember[] }>((result, member) => {
    const status = member.membership_status.trim().toLowerCase();
    if (status === "active") result.active.push(member);
    else if (isGroupChatPendingMember(member)) result.pending.push(member);
    else result.excluded.push(member);
    return result;
  }, { active: [], pending: [], excluded: [] });
}

/** Returns backend-authorized role actions for one active member. */
export function getGroupChatMemberRoleActions(
  member: GroupChatMember,
  permissions: Pick<GroupChatPermissions, "can_make_admin" | "can_remove_admin">,
  activeMembers: readonly GroupChatMember[],
  ownerUserId: string | null,
): readonly GroupChatMemberRoleAction[] {
  const status = member.membership_status.trim().toLowerCase();
  const role = member.role.trim().toLowerCase();
  const isOwner = role === "owner" || (Boolean(member.user_id) && member.user_id === ownerUserId);
  if (status !== "active" || isOwner || !member.user_id || member.can_manage === false) return [];

  if (role === "admin") return permissions.can_remove_admin === true ? ["remove-admin"] : [];
  if (role !== "member") return [];

  const activeAdminCount = activeMembers.filter((candidate) => candidate.membership_status.trim().toLowerCase() === "active" && candidate.role.trim().toLowerCase() === "admin" && candidate.user_id !== ownerUserId).length;
  if (permissions.can_make_admin !== true || member.can_be_admin !== true || activeAdminCount >= 3) return [];
  return ["make-admin"];
}

/** Returns ownership transfer only for an active, verified Provider in an open group. */
export function getGroupChatMemberOwnershipAction(
  member: GroupChatMember,
  permissions: Pick<GroupChatPermissions, "can_transfer_ownership">,
  ownerUserId: string | null,
  groupStatus: string | null,
  currentUserRole?: string | null,
): "transfer-ownership" | null {
  const status = member.membership_status.trim().toLowerCase();
  const role = member.role.trim().toLowerCase();
  const isOwner = role === "owner" || (Boolean(member.user_id) && member.user_id === ownerUserId);
  const userId = member.user_id;
  const actorIsOwner = currentUserRole === undefined || currentUserRole?.trim().toLowerCase() === "owner";
  if (permissions.can_transfer_ownership !== true || !actorIsOwner || groupStatus?.trim().toLowerCase() !== "open" || status !== "active" || isOwner || !userId || member.can_receive_ownership !== true || member.is_verified_provider === false) return null;
  return "transfer-ownership";
}

/** Returns the conservative removal action for one active member or pending invitation. */
export function getGroupChatMemberRemovalAction(
  member: GroupChatMember,
  permissions: Pick<GroupChatPermissions, "can_remove_members">,
  ownerUserId: string | null,
): "remove-member" | "cancel-invitation" | null {
  const status = member.membership_status.trim().toLowerCase();
  const role = member.role.trim().toLowerCase();
  const isOwner = role === "owner" || (Boolean(member.user_id) && member.user_id === ownerUserId);
  if (permissions.can_remove_members !== true || !member.user_id || member.is_current_user || isOwner) return null;
  if (status === "active") {
    if (role !== "member" || member.can_manage === false) return null;
    return "remove-member";
  }
  if (isGroupChatPendingMember(member) && role !== "admin") return "cancel-invitation";
  return null;
}

/** Returns a posting-mute action only when the backend supplied a known mute state. */
export function getGroupChatMemberPostingAction(
  member: GroupChatMember,
  permissions: Pick<GroupChatPermissions, "can_mute_members">,
  ownerUserId: string | null,
): GroupChatMemberPostingAction | null {
  const status = member.membership_status.trim().toLowerCase();
  const role = member.role.trim().toLowerCase();
  const isOwner = role === "owner" || (Boolean(member.user_id) && member.user_id === ownerUserId);
  if (permissions.can_mute_members !== true || status !== "active" || !member.user_id || member.is_current_user || isOwner || typeof member.posting_muted !== "boolean") return null;
  return member.posting_muted ? "unmute-posting" : "mute-posting";
}

/** Normalizes only the confirmed member posting-mute fields with unknown default semantics. */
export function normalizeGroupChatMemberPostingMute(value: unknown): Pick<GroupChatMember, "posting_muted" | "posting_muted_until"> {
  if (!isRecord(value)) return { posting_muted: null, posting_muted_until: null };
  const postingMuted = typeof value.posting_muted === "boolean" ? value.posting_muted : null;
  const postingMutedUntil = typeof value.posting_muted_until === "string" && value.posting_muted_until.trim() ? value.posting_muted_until.trim() : null;
  return { posting_muted: postingMuted, posting_muted_until: postingMutedUntil };
}

/** Preserves only explicit member eligibility flags; absent or malformed values remain denied. */
export function normalizeGroupChatMemberEligibility(value: unknown): Pick<GroupChatMember, "is_verified_provider" | "can_be_admin" | "can_receive_ownership"> {
  if (!isRecord(value)) return { is_verified_provider: null, can_be_admin: null, can_receive_ownership: null };
  return {
    is_verified_provider: typeof value.is_verified_provider === "boolean" ? value.is_verified_provider : null,
    can_be_admin: typeof value.can_be_admin === "boolean" ? value.can_be_admin : null,
    can_receive_ownership: typeof value.can_receive_ownership === "boolean" ? value.can_receive_ownership : null,
  };
}

/** Builds the documented basic mute body without inventing an expiry or reason. */
export function buildGroupChatMemberMutePayload(): GroupChatMemberPostingMutePayload {
  return {};
}

/** Builds the exact role-change payload and enforces the client-side reason requirement for demotion. */
export function buildChangeGroupMemberRolePayload(role: GroupChatMemberRole, reason = ""): ChangeGroupMemberRolePayload | null {
  if (role === "admin") return { role: "admin" };
  const normalizedReason = reason.trim();
  return normalizedReason ? { role: "member", reason: normalizedReason } : null;
}

/** Builds the exact ownership-transfer request body and rejects missing target IDs. */
export function buildTransferGroupOwnershipPayload(userId: string): TransferGroupOwnershipPayload | null {
  const normalizedUserId = userId.trim();
  return normalizedUserId ? { user_id: normalizedUserId } : null;
}

/** Builds the validated Compliance owner-reassignment body. */
export function buildReassignGroupOwnerPayload(userId: string, reason: string): ReassignGroupOwnerPayload | null {
  const normalizedUserId = userId.trim();
  const normalizedReason = reason.trim();
  if (!isValidGroupChatUuid(normalizedUserId) || normalizedReason.length < 3 || normalizedReason.length > 255) return null;
  return { user_id: normalizedUserId, reason: normalizedReason };
}

/** Prevents reassignment submission unless the selected candidate is still eligible and no request is pending. */
export function canSubmitGroupChatOwnerReassignment(selectedUserId: string, eligibleUserIds: readonly string[], reason: string, isPending: boolean): boolean {
  const normalizedUserId = selectedUserId.trim();
  const normalizedReason = reason.trim();
  return !isPending && isValidGroupChatUuid(normalizedUserId) && eligibleUserIds.some((userId) => userId.trim() === normalizedUserId) && normalizedReason.length >= 3 && normalizedReason.length <= 255;
}

/** Accepts the documented string or the confirmed live object success response. */
export function normalizeReassignGroupOwnerResponse(value: unknown, expectedConversationId?: string, expectedOwnerId?: string): ReassignGroupOwnerResponse | null {
  if (typeof value === "string") return value.trim() ? value.trim() : null;
  if (!isRecord(value) || Object.keys(value).length !== 2 || !Object.prototype.hasOwnProperty.call(value, "conversation_id") || !Object.prototype.hasOwnProperty.call(value, "owner_id")) return null;
  const conversationId = typeof value.conversation_id === "string" ? value.conversation_id.trim() : "";
  const ownerId = typeof value.owner_id === "string" ? value.owner_id.trim() : "";
  if (!isValidGroupChatUuid(conversationId) || !isValidGroupChatUuid(ownerId)) return null;
  if (expectedConversationId?.trim() && conversationId.toLowerCase() !== expectedConversationId.trim().toLowerCase()) return null;
  if (expectedOwnerId?.trim() && ownerId.toLowerCase() !== expectedOwnerId.trim().toLowerCase()) return null;
  return { conversation_id: conversationId, owner_id: ownerId };
}

/** Returns the authoritative caches that can change after owner reassignment. */
export function getGroupChatOwnerReassignmentRefreshKeys(groupId: string, accessScope: string): readonly (readonly string[])[] {
  return [
    ["group-chat", "compliance-groups", accessScope],
    ["group-chat", "group", groupId, accessScope],
    ["group-chat", "members", groupId],
    ["group-chat", "compliance-owner-members", groupId, accessScope],
    ["group-chat", "member-role-roster", groupId],
    ["group-chat", "current-member", groupId],
    ["group-chat", "groups"],
  ];
}

/** Allows only active, non-owner members explicitly marked eligible by the backend. */
export function isEligibleGroupChatOwnerReassignmentCandidate(member: Pick<GroupChatMember, "user_id" | "role" | "membership_status" | "can_receive_ownership" | "is_verified_provider">): boolean {
  const role = member.role.trim().toLowerCase();
  const status = member.membership_status.trim().toLowerCase();
  return Boolean(member.user_id) && status === "active" && role !== "owner" && member.can_receive_ownership === true && member.is_verified_provider !== false;
}

/** Describes the owner identity that can safely be shown to a Group Chat user. */
export type GroupChatOwnerResolution =
  | { state: "resolved"; label: string; userId: string | null; isCurrentUser: boolean; source: "group-response" | "member-roster" }
  | { state: "unavailable" };

/** Resolves ownership from the role owner while preserving server-provided identity fields. */
export function resolveGroupChatOwnerDisplay(input: {
  members: readonly GroupChatMember[];
  authoritativeOwner: Pick<GroupChatMember, "user_id" | "name" | "is_current_user"> | null;
  ownerUserId: string | null;
  ownerName: string | null;
  currentUserId: string;
}): GroupChatOwnerResolution {
  const rosterOwner = input.members.find((member) => member.role.trim().toLowerCase() === "owner") ?? null;
  const ownerId = input.authoritativeOwner?.user_id?.trim() || input.ownerUserId?.trim() || rosterOwner?.user_id?.trim() || null;
  const backendName = resolveGroupChatOwnerName(input.authoritativeOwner?.name, input.ownerName);
  const rosterName = resolveGroupChatOwnerName(rosterOwner?.name, null);
  const ownerName = backendName || rosterName;
  const isCurrentUser = Boolean(input.currentUserId && ownerId === input.currentUserId)
    || input.authoritativeOwner?.is_current_user === true
    || rosterOwner?.is_current_user === true;
  if (!ownerId && !ownerName && !rosterOwner) return { state: "unavailable" };
  return {
    state: "resolved",
    label: isCurrentUser ? "You (Owner)" : ownerName || "Group Owner",
    userId: ownerId,
    isCurrentUser,
    source: input.authoritativeOwner || input.ownerUserId || input.ownerName ? "group-response" : "member-roster",
  };
}

/** Builds the optional, URL-encoded reason query for member removal or invitation cancellation. */
export function buildGroupMemberRemovalQuery(reason = ""): URLSearchParams {
  const query = new URLSearchParams();
  const normalizedReason = reason.trim();
  if (normalizedReason) query.set("reason", normalizedReason);
  return query;
}

/** Returns whether a Provider is already active or invited in this specific Group Chat. */
export function isGroupChatProviderUnavailableInCurrentGroup(providerUserId: string, members: readonly Pick<GroupChatMember, "user_id" | "membership_status">[]): boolean {
  return members.some((member) => {
    const status = member.membership_status?.trim().toLowerCase();
    return member.user_id === providerUserId && (status === "active" || status === "invited" || status === "pending");
  });
}

/** Returns whether a membership revalidation status is authoritative evidence that the Group is no longer accessible. */
export function isConfirmedGroupChatRemovalStatus(status: number): boolean {
  return status === 403 || status === 404;
}

/** Returns the server-declared membership label shown for historical Groups. */
export function getGroupChatMembershipStatusLabel(group: Partial<Pick<GroupChatSummary, "membership_status" | "consent_status">>): "Left" | "Consent Withdrawn" | null {
  if (group.consent_status === "withdrawn") return "Consent Withdrawn";
  if (group.membership_status === "left") return "Left";
  return null;
}

/** Returns whether the server-declared Group state must suppress write controls. */
export function isGroupChatReadOnly(group: Partial<Pick<GroupChatSummary, "membership_status" | "consent_status" | "history_access">>): boolean {
  return group.membership_status === "left"
    || group.consent_status === "withdrawn"
    || group.history_access === "read_only"
    || group.history_access === "none";
}

/** Returns whether private history may be mounted for the server-declared Group state. */
export function canReadGroupChatPrivateHistory(group: Partial<Pick<GroupChatSummary, "membership_status" | "consent_status" | "history_access">>): boolean {
  if (group.history_access === "none") return false;
  if (group.consent_status === "withdrawn" && group.history_access === null) return false;
  if (group.membership_status === "left") return group.history_access === "member" || group.history_access === "read_only";
  return true;
}

/** Returns whether the authorized Group list confirms a withdrawn membership with no private history access. */
export function isGroupChatConsentWithdrawnWithoutHistory(group: Partial<Pick<GroupChatSummary, "consent_status" | "history_access">>): boolean {
  return group.consent_status === "withdrawn" && group.history_access === "none";
}

/** Returns whether member-only reaction and pinned resources may be requested for the current view. */
export function shouldFetchGroupChatMemberOnlyResources(groupId: string, readOnly: boolean): boolean {
  return !readOnly && Boolean(groupId.trim());
}

/** Prevents cached messages from being presented as verified historical access. */
export function canDisplayGroupChatHistory(input: { readOnly: boolean; isFetchedAfterMount: boolean; isSuccess: boolean; isFetching: boolean }): boolean {
  return !input.readOnly || (input.isFetchedAfterMount && input.isSuccess && !input.isFetching);
}

/** Prevents historical Groups from being removed after an ambiguous membership denial. */
export function shouldTreatGroupChatMembershipDenialAsRemoval(group: Pick<GroupChatSummary, "membership_status" | "consent_status"> | null | undefined, status: number): boolean {
  if (!isConfirmedGroupChatRemovalStatus(status)) return false;
  if (group?.membership_status === "left" || group?.consent_status === "withdrawn") return false;
  return true;
}

/** Builds the privacy-safe one-time notice shown after confirmed Group removal. */
export function buildGroupChatRemovalNotice(groupName: string): string {
  const normalizedName = groupName.trim();
  return `You have been removed from ${normalizedName || "this Group Chat"}.`;
}

/** Returns an authorized name or a status-specific privacy-safe fallback. */
export function getGroupChatMemberDisplayName(name: string | null | undefined, membershipStatus: string, memberKind: string | null | undefined): string {
  if (name?.trim()) return name.trim();
  const normalizedStatus = membershipStatus.trim().toLowerCase();
  if (normalizedStatus !== "invited" && normalizedStatus !== "pending") return "Group member";
  const normalizedKind = memberKind?.trim().toLowerCase() ?? "";
  if (normalizedKind === "provider") return "Invited Provider";
  if (normalizedKind === "patient" || normalizedKind === "learner") return "Invited learner";
  return "Invited member";
}

/** Normalizes one received invitation without treating its invitation ID as its group ID. */
export function normalizeGroupChatInvitation(value: unknown): GroupChatInvitation | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id", "invitation_id", "conversation_id");
  const conversationId = readString(value, "conversation_id");
  const group = isRecord(value.group) ? value.group : {};
  const groupId = readString(value, "group_id") || readString(group, "id", "group_id") || conversationId;
  if (!id || !groupId) return null;
  const memberNames = Array.isArray(value.member_names) ? value.member_names.filter((name): name is string => typeof name === "string" && Boolean(name.trim())).map((name) => name.trim()) : [];
  return {
    id,
    group_id: groupId,
    group_name: readString(value, "group_name", "name") || "Group invitation",
    description: readString(value, "description") || null,
    invited_by_name: readString(value, "invited_by_name", "inviter_name") || null,
    status: readString(value, "status") || "pending",
    created_at: readString(value, "created_at", "invited_at") || null,
    member_names: memberNames,
    visibility_notice: readString(value, "visibility_notice") || null,
    emergency_notice: readString(value, "emergency_notice") || null,
    guardian_consent_required: value.guardian_consent_required === true || value.requires_guardian_consent === true,
  };
}

/** Normalizes invitation details while preserving the separately supplied group ID. */
export function normalizeGroupChatInvitationDetails(value: unknown): GroupChatInvitationDetails | null {
  if (!isRecord(value)) return null;
  const source = isRecord(value.data) ? value.data : isRecord(value.result) ? value.result : value;
  const nestedInvitation = isRecord(source.invitation) ? source.invitation : null;
  const outerGroup = isRecord(source.group) ? source.group : null;
  const invitationSource = nestedInvitation
    ? {
        ...nestedInvitation,
        group_id: nestedInvitation.group_id ?? source.group_id ?? outerGroup?.id ?? outerGroup?.group_id,
        conversation_id: nestedInvitation.conversation_id ?? source.conversation_id,
        created_at: nestedInvitation.created_at ?? source.created_at ?? source.invited_at,
      }
    : source;
  const invitation = normalizeGroupChatInvitation(invitationSource);
  if (!invitation) return null;
  const providerNames = Array.isArray(source.provider_names) ? source.provider_names.filter((name): name is string => typeof name === "string" && Boolean(name.trim())).map((name) => name.trim()) : [];
  return {
    ...invitation,
    purpose: readString(source, "purpose") || null,
    provider_names: providerNames,
    what_members_can_see: readString(source, "what_members_can_see") || null,
    guardian_consent_text: readString(source, "guardian_consent_text") || null,
  };
}

/** Normalizes one Backend-authorized sent invitation without inventing absent recipient or response data. */
export function normalizeGroupChatSentInvitation(value: unknown): GroupChatSentInvitation | null {
  if (!isRecord(value)) return null;
  const groupId = readString(value, "group_id");
  const groupName = readString(value, "group_name");
  const groupStatus = readString(value, "group_status");
  const recipientId = readString(value, "recipient_id");
  const recipientName = value.recipient_name === null || value.recipient_name === undefined ? null : readString(value, "recipient_name") || null;
  const status = readString(value, "status") as GroupChatSentInvitationStatus;
  const membershipStatus = readString(value, "membership_status") as GroupChatSentInvitationMembershipStatus;
  const validStatuses: readonly GroupChatSentInvitationStatus[] = ["pending", "accepted", "declined", "withdrawn"];
  const validMembershipStatuses: readonly GroupChatSentInvitationMembershipStatus[] = ["invited", "active", "declined", "removed", "left"];
  if (!groupId || !groupName || (groupStatus !== "open" && groupStatus !== "closed") || !recipientId || !validStatuses.includes(status) || !validMembershipStatuses.includes(membershipStatus)) return null;
  const optionalTimestamp = (key: string): string | null => value[key] === null || value[key] === undefined ? null : readString(value, key) || null;
  return { group_id: groupId, group_name: groupName, group_status: groupStatus, recipient_id: recipientId, recipient_name: recipientName, status, membership_status: membershipStatus, invited_at: optionalTimestamp("invited_at"), responded_at: optionalTimestamp("responded_at"), withdrawn_at: optionalTimestamp("withdrawn_at") };
}

/** Normalizes the exact paginated response returned by GET /groups/invitations/sent. */
export function normalizeGroupChatSentInvitationList(value: unknown): GroupChatSentInvitationListResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const total = value.total;
  const page = value.page;
  const pageSize = value.page_size;
  if (typeof total !== "number" || !Number.isInteger(total) || total < 0 || typeof page !== "number" || !Number.isInteger(page) || page < 1 || typeof pageSize !== "number" || !Number.isInteger(pageSize) || pageSize < 1) return null;
  const items = value.items.map(normalizeGroupChatSentInvitation);
  if (items.some((item) => item === null) || total < items.length) return null;
  return { items: items as GroupChatSentInvitation[], pagination: { total, page, page_size: pageSize, total_pages: Math.max(1, Math.ceil(total / pageSize)) } };
}

/** Normalizes one registry entry without exposing a user ID as a fabricated name. */
export function normalizeGroupChatVerifiedProvider(value: unknown): GroupChatVerifiedProvider | null {
  if (!isRecord(value)) return null;
  const userId = readString(value, "user_id", "userId");
  if (!userId) return null;
  return {
    user_id: userId,
    display_name: readString(value, "display_name", "full_name", "name") || null,
    email: readString(value, "email") || null,
    verified_at: readString(value, "verified_at", "created_at") || null,
  };
}

/** Resolves a registry entry to an authorized tenant-member name when available. */
export function resolveGroupChatVerifiedProviderName(provider: GroupChatVerifiedProvider, members?: readonly TenantMember[]): string | null {
  const backendName = provider.display_name?.trim();
  if (backendName) return backendName;
  return members?.find((member) => member.userId === provider.user_id)?.fullName?.trim() || null;
}

const GENERIC_GROUP_CHAT_NAME_PLACEHOLDERS = new Set(["group member", "invited member", "invited provider", "invited learner", "provider name unavailable", "name unavailable"]);

/** Resolves the canonical owner name without allowing generic parser placeholders to mask a real name. */
export function resolveGroupChatOwnerName(ownerName: string | null | undefined, ownerMemberName: string | null | undefined): string | null {
  const normalizedOwnerName = ownerName?.trim();
  if (normalizedOwnerName && !GENERIC_GROUP_CHAT_NAME_PLACEHOLDERS.has(normalizedOwnerName.toLowerCase())) return normalizedOwnerName;
  const normalizedMemberName = ownerMemberName?.trim();
  if (normalizedMemberName && !GENERIC_GROUP_CHAT_NAME_PLACEHOLDERS.has(normalizedMemberName.toLowerCase())) return normalizedMemberName;
  return null;
}

/** Normalizes the backend-authoritative reaction configuration without supplying local defaults. */
export function normalizeGroupChatReactionSettings(value: unknown): GroupChatReactionSettings | null {
  if (!isRecord(value)) return null;
  const source = isRecord(value.data) ? value.data : value;
  if (typeof source.enabled !== "boolean" || !Array.isArray(source.emojis)) return null;
  const emojis = Array.from(new Set(source.emojis
    .filter((emoji): emoji is string => typeof emoji === "string")
    .map((emoji) => emoji.trim())
    .filter((emoji) => emoji.length > 0 && emoji.length <= 16)));
  return { enabled: source.enabled, emojis };
}

/** Keeps only finite, non-negative backend reaction counts for safe rendering. */
export function normalizeGroupChatReactionCounts(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  return Object.entries(value).reduce<Record<string, number>>((counts, [emoji, count]) => {
    if (emoji.trim() && typeof count === "number" && Number.isFinite(count) && count >= 0) counts[emoji] = Math.floor(count);
    return counts;
  }, {});
}

/** Strictly normalizes the paginated Backend reaction-identity response. */
export function normalizeGroupChatReactionDetails(value: unknown): GroupChatReactionDetailsResponse | null {
  if (!isRecord(value) || !isValidGroupChatUuid(readString(value, "message_id") ?? "") || !isRecord(value.counts) || !Array.isArray(value.items)) return null;
  const total = value.total;
  const page = value.page;
  const pageSize = value.page_size;
  if (typeof total !== "number" || !Number.isInteger(total) || total < 0 || typeof page !== "number" || !Number.isInteger(page) || page < 1 || typeof pageSize !== "number" || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200 || total < value.items.length) return null;
  const items: GroupChatReactionDetail[] = [];
  for (const item of value.items) {
    if (!isRecord(item)) return null;
    const userId = readString(item, "user_id");
    const emoji = readString(item, "emoji");
    const reactedAt = readString(item, "reacted_at");
    const displayName = item.display_name === null || item.display_name === undefined ? null : readString(item, "display_name");
    if (!userId || !isValidGroupChatUuid(userId) || !emoji || emoji.length > 16 || !reactedAt || Number.isNaN(Date.parse(reactedAt)) || (item.display_name !== null && item.display_name !== undefined && displayName === null)) return null;
    items.push({ user_id: userId, emoji, reacted_at: reactedAt, display_name: displayName });
  }
  return { message_id: readString(value, "message_id")!, counts: normalizeGroupChatReactionCounts(value.counts), items, total, page, page_size: pageSize };
}

/** Groups identity records without adding names or records not returned by the Backend. */
export function groupGroupChatReactionDetailsByEmoji(items: readonly GroupChatReactionDetail[]): Array<{ emoji: string; items: GroupChatReactionDetail[] }> {
  const groups = new Map<string, GroupChatReactionDetail[]>();
  for (const item of items) {
    const group = groups.get(item.emoji) ?? [];
    group.push(item);
    groups.set(item.emoji, group);
  }
  return Array.from(groups, ([emoji, groupedItems]) => ({ emoji, items: groupedItems }));
}

/** Keeps reaction identity cache entries isolated by Group and message. */
export function groupChatReactionDetailsQueryKey(groupId: string, messageId: string): readonly ["group-chat", "reaction-details", string, string] {
  return ["group-chat", "reaction-details", groupId, messageId];
}

/** Builds the exact reaction mutation body and enforces the documented emoji length. */
export function buildGroupChatReactionPayload(emoji: string): GroupChatReactionPayload | null {
  const normalizedEmoji = emoji.trim();
  return normalizedEmoji.length > 0 && normalizedEmoji.length <= 16 ? { emoji: normalizedEmoji } : null;
}

/** Builds the encoded emoji query used by reaction removal. */
export function buildGroupChatReactionQuery(emoji: string): URLSearchParams | null {
  const payload = buildGroupChatReactionPayload(emoji);
  if (!payload) return null;
  const query = new URLSearchParams();
  query.set("emoji", payload.emoji);
  return query;
}

/** Describes one serialized current-user reaction operation for a message. */
export type GroupChatReactionMutationOperation = { kind: "remove" | "add"; emoji: string };

/** Builds a replacement plan without affecting reactions owned by other users. */
export function buildGroupChatReactionMutationPlan(selectedEmoji: string, currentReactions: readonly string[]): GroupChatReactionMutationOperation[] {
  const selected = buildGroupChatReactionPayload(selectedEmoji)?.emoji;
  if (!selected) return [];
  const existing = Array.from(new Set(currentReactions
    .filter((emoji): emoji is string => typeof emoji === "string")
    .map((emoji) => buildGroupChatReactionPayload(emoji)?.emoji)
    .filter((emoji): emoji is string => Boolean(emoji))));
  const removals = existing.map((emoji) => ({ kind: "remove" as const, emoji }));
  return existing.includes(selected) ? removals : [...removals, { kind: "add" as const, emoji: selected }];
}

/** Reaction controls are available only for visible, non-system messages. */
export function canReactToGroupChatMessage(message: Pick<GroupChatMessage, "message_type" | "status">): boolean {
  return message.status.trim().toLowerCase() === "visible" && message.message_type.trim().toLowerCase() !== "system";
}

/** Uses the backend-provided current-user reaction list for toggle state. */
export function isGroupChatReactionSelected(message: Pick<GroupChatMessage, "my_reactions">, emoji: string): boolean {
  return message.my_reactions.includes(emoji);
}

/** Normalizes only the documented Group Chat message fields. */
export function normalizeGroupChatMessage(value: unknown): GroupChatMessage | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id");
  const conversationId = readString(value, "conversation_id");
  const senderId = readString(value, "sender_id");
  const senderName = typeof value.sender_name === "string" ? value.sender_name : "";
  const senderKind = readString(value, "sender_kind");
  const messageType = readString(value, "message_type");
  const status = readString(value, "status");
  const createdAt = readString(value, "created_at");
  if (!id || !conversationId || !senderId || !senderName.trim() || !senderKind || !messageType || !status || !createdAt) return null;
  const content = typeof value.content === "string" ? value.content : null;
  const attachmentId = typeof value.attachment_id === "string" && value.attachment_id.trim() ? value.attachment_id.trim() : null;
  const attachment = normalizeGroupChatMessageAttachment(value.attachment);
  const placeholder = typeof value.placeholder === "string" && value.placeholder.trim() ? value.placeholder.trim() : null;
  const replyTo = normalizeGroupChatReplyReference(value.reply_to);
  const mentions = Array.isArray(value.mentions) ? value.mentions.filter((item): item is string => typeof item === "string") : [];
  const myReactions = Array.from(new Set(Array.isArray(value.my_reactions) ? value.my_reactions.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter((item) => item.length > 0 && item.length <= 16) : []));
  const readBy = Array.isArray(value.read_by) ? value.read_by.filter((item): item is string => typeof item === "string") : null;
  const readSummary = normalizeGroupChatReadSummary(value.read_summary);
  return {
    id,
    conversation_id: conversationId,
    sender_id: senderId,
    sender_name: senderName,
    sender_kind: senderKind,
    message_type: messageType,
    content,
    attachment_id: attachmentId,
    file_name: readString(value, "file_name"),
    filename: readString(value, "filename"),
    download_url: readString(value, "download_url"),
    file_size: typeof value.file_size === "number" && Number.isFinite(value.file_size) ? value.file_size : null,
    mime_type: readString(value, "mime_type"),
    attachment,
    status,
    placeholder,
    reply_to: replyTo,
    mentions,
    mentions_all: value.mentions_all === true,
    mentions_me: value.mentions_me === true,
    is_edited: value.is_edited === true,
    edited_at: typeof value.edited_at === "string" && value.edited_at.trim() ? value.edited_at.trim() : null,
    pinned: value.pinned === true,
    reactions: normalizeGroupChatReactionCounts(value.reactions),
    my_reactions: myReactions,
    read_by: readBy,
    ...(readSummary ? { read_summary: readSummary } : {}),
    created_at: createdAt,
  };
}

const GROUP_CHAT_READ_SUMMARY_UNAVAILABLE_REASONS: readonly GroupChatReadSummary["reason"][] = ["not_your_message", "hidden", "system_message"];

/** Strictly normalizes the optional aggregate read contract without weakening message validation. */
export function normalizeGroupChatReadSummary(value: unknown): GroupChatReadSummary | null {
  if (!isRecord(value) || typeof value.available !== "boolean") return null;
  if (value.available) {
    const readCount = typeof value.read_count === "number" && Number.isInteger(value.read_count) && value.read_count >= 0 ? value.read_count : null;
    const recipientCount = typeof value.recipient_count === "number" && Number.isInteger(value.recipient_count) && value.recipient_count >= 0 ? value.recipient_count : null;
    if (readCount === null || recipientCount === null || typeof value.all_read !== "boolean" || value.reason !== null) return null;
    return { available: true, read_count: readCount, recipient_count: recipientCount, all_read: value.all_read, reason: null };
  }
  if (value.read_count !== null || value.recipient_count !== null || value.all_read !== null || !GROUP_CHAT_READ_SUMMARY_UNAVAILABLE_REASONS.includes(value.reason as GroupChatReadSummary["reason"])) return null;
  return { available: false, read_count: null, recipient_count: null, all_read: null, reason: value.reason as Exclude<GroupChatReadSummary["reason"], null> };
}

function normalizeGroupChatMessageAttachment(value: unknown): GroupChatMessageAttachment | null {
  if (!isRecord(value)) return null;
  const attachmentId = readString(value, "attachment_id");
  const id = readString(value, "id");
  const fileName = readString(value, "file_name");
  const filename = readString(value, "filename");
  const attachmentType = readString(value, "attachment_type");
  const downloadUrl = readString(value, "download_url");
  const fileSize = typeof value.file_size === "number" && Number.isFinite(value.file_size) ? value.file_size : null;
  const mimeType = readString(value, "mime_type");
  if (!attachmentId && !id && !fileName && !filename && !attachmentType && !downloadUrl && fileSize === null && !mimeType) return null;
  return { id, attachment_id: attachmentId, file_name: fileName, filename, attachment_type: attachmentType, download_url: downloadUrl, file_size: fileSize, mime_type: mimeType };
}

/** Normalizes backend reply references without exposing hidden original content. */
export function normalizeGroupChatReplyReference(value: unknown): GroupChatReplyReference | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id");
  if (!id) return null;
  const isHidden = value.is_hidden === true;
  return {
    id,
    sender_name: readString(value, "sender_name") || "Group member",
    preview: isHidden ? "Original message unavailable." : readString(value, "preview") || "Original message unavailable.",
    is_hidden: isHidden,
  };
}

function isGroupChatAttachmentType(value: string | null): value is GroupChatAttachmentType {
  return value === "image" || value === "document" || value === "audio" || value === "video";
}

/** Normalizes the existing Chat attachment upload response without accepting undocumented fields. */
export function normalizeGroupChatAttachmentUploadResponse(value: unknown, fallbackType: GroupChatAttachmentType, fallbackFileName: string): GroupChatAttachment | null {
  const candidates = [value, isRecord(value) ? value.data : null, isRecord(value) ? value.item : null].filter(isRecord);
  for (const candidate of candidates) {
    const id = readString(candidate, "id") || readString(candidate, "attachment_id");
    if (!id) continue;
    const fileName = readString(candidate, "file_name") || readString(candidate, "filename") || fallbackFileName.trim();
    const responseType = readString(candidate, "attachment_type");
    const attachmentType = isGroupChatAttachmentType(responseType) ? responseType : fallbackType;
    return {
      id,
      file_name: fileName || fallbackFileName,
      attachment_type: attachmentType,
      download_url: readString(candidate, "download_url"),
      file_size: typeof candidate.file_size === "number" && Number.isFinite(candidate.file_size) ? candidate.file_size : null,
      mime_type: readString(candidate, "mime_type"),
    };
  }
  return null;
}

/** Builds the existing Chat attachment multipart fields for a Group conversation. */
export function buildGroupChatAttachmentUploadFormData(groupId: string, file: File, attachmentType: GroupChatAttachmentType): FormData | null {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId || !file || !isGroupChatAttachmentType(attachmentType)) return null;
  const formData = new FormData();
  formData.append("conversation_id", normalizedGroupId);
  formData.append("file", file);
  formData.append("attachment_type", attachmentType);
  return formData;
}

/** Builds the documented Group Chat attachment message body. */
export function buildGroupChatAttachmentMessagePayload(attachmentType: GroupChatAttachmentType, attachmentId: string): SendGroupChatAttachmentMessagePayload | null {
  const normalizedAttachmentId = attachmentId.trim();
  if (!normalizedAttachmentId || !isGroupChatAttachmentType(attachmentType)) return null;
  return { message_type: attachmentType, attachment_id: normalizedAttachmentId };
}

/** Normalizes the documented cursor response without inventing message fields. */
export function normalizeGroupChatMessageHistory(value: unknown): GroupChatMessageHistoryResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.has_more !== "boolean") return null;
  const nextCursor = value.next_cursor === null ? null : readString(value, "next_cursor") || null;
  const firstUnreadMessageId = value.first_unread_message_id === null ? null : readString(value, "first_unread_message_id") || null;
  const unreadCount = typeof value.unread_count === "number" && Number.isFinite(value.unread_count) ? value.unread_count : null;
  const pinnedCount = typeof value.pinned_count === "number" && Number.isFinite(value.pinned_count) ? value.pinned_count : null;
  if (unreadCount === null || pinnedCount === null) return null;
  return {
    items: value.items.map(normalizeGroupChatMessage).filter((item): item is GroupChatMessage => item !== null),
    has_more: value.has_more,
    next_cursor: nextCursor,
    unread_count: unreadCount,
    first_unread_message_id: firstUnreadMessageId,
    pinned_count: pinnedCount,
  };
}

/** Normalizes the pinned-message list using the same privacy and pagination contract as history. */
export function normalizeGroupChatPinnedMessageHistory(value: unknown): GroupChatMessageHistoryResponse | null {
  return normalizeGroupChatMessageHistory(value);
}

/** Builds the confirmed Group Chat search query and rejects unsupported input lengths. */
export function buildGroupChatSearchQuery(queryText: string, limit = 50): URLSearchParams | null {
  const query = queryText.trim();
  if (query.length < 2 || !Number.isInteger(limit) || limit < 1 || limit > 100) return null;
  const params = new URLSearchParams();
  params.set("q", query);
  params.set("limit", String(limit));
  return params;
}

/** Builds the Shared Files request query without assuming its response shape. */
export function buildGroupChatFilesQuery(limit = 100): URLSearchParams | null {
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) return null;
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  return params;
}

/** Normalizes the confirmed Shared Files envelope and rejects malformed records. */
export function normalizeGroupChatSharedFilesResponse(value: unknown): GroupChatSharedFilesResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const items = value.items.map((item) => {
    if (!isRecord(item)) return null;
    const attachmentId = readString(item, "attachment_id");
    const messageId = readString(item, "message_id");
    const senderId = readString(item, "sender_id");
    const fileName = readString(item, "file_name");
    const mimeType = readString(item, "mime_type");
    const attachmentType = readString(item, "attachment_type");
    const createdAt = readString(item, "created_at");
    const fileSize = typeof item.file_size === "number" && Number.isFinite(item.file_size) && item.file_size >= 0 ? item.file_size : null;
    if (!attachmentId || !messageId || !senderId || !fileName || !mimeType || !createdAt || !isGroupChatAttachmentType(attachmentType) || fileSize === null) return null;
    return { attachment_id: attachmentId, message_id: messageId, sender_id: senderId, file_name: fileName, mime_type: mimeType, file_size: fileSize, attachment_type: attachmentType, created_at: createdAt } satisfies GroupChatSharedFile;
  }).filter((item): item is GroupChatSharedFile => item !== null);
  return { items };
}

/** Formats a confirmed Shared Files byte count for the metadata list. */
export function formatGroupChatSharedFileSize(size: number): string {
  if (!Number.isFinite(size) || size < 0) return "Size unavailable";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10 * 1024 ? 2 : 0).replace(/\.00$/, "")} KB`;
  return `${(size / (1024 * 1024)).toFixed(size < 10 * 1024 * 1024 ? 2 : 1).replace(/\.0$/, "")} MB`;
}

export type GroupChatSearchViewState = "idle" | "loading" | "results" | "empty" | "error";

/** Separates an unsubmitted search from an active request and completed result states. */
export function getGroupChatSearchViewState(queryText: string, submittedQuery: string, isFetching: boolean, isError: boolean, resultCount: number | null): GroupChatSearchViewState {
  const currentQuery = queryText.trim();
  const activeQuery = submittedQuery.trim();
  if (currentQuery.length < 2 || currentQuery !== activeQuery) return "idle";
  if (isFetching) return "loading";
  if (isError) return "error";
  if (resultCount === null) return "idle";
  return resultCount > 0 ? "results" : "empty";
}

/** Produces a privacy-safe search/pinned preview without exposing hidden message content. */
export function getGroupChatSafeMessagePreview(message: GroupChatMessage): string {
  if (message.status.trim().toLowerCase() !== "visible") return "Message unavailable.";
  if (message.attachment_id) {
    const type = message.message_type.trim().toLowerCase();
    const label = type === "image" || type === "document" || type === "audio" || type === "video" ? type : "file";
    return `${label.charAt(0).toUpperCase()}${label.slice(1)} attachment`;
  }
  return getGroupChatMessageDisplayText(message);
}

/** Builds the documented text-message body and rejects blank content. */
export function buildGroupChatTextMessagePayload(content: string, replyToId = ""): SendGroupChatMessagePayload | null {
  const normalizedContent = content.trim();
  const normalizedReplyToId = replyToId.trim();
  if (!normalizedContent) return null;
  return {
    content: normalizedContent,
    ...(normalizedReplyToId ? { reply_to_id: normalizedReplyToId } : {}),
  };
}

/** Builds the documented edit body and rejects blank replacement text. */
export function buildEditGroupChatMessagePayload(content: string): EditGroupChatMessagePayload | null {
  const normalizedContent = content.trim();
  return normalizedContent ? { content: normalizedContent } : null;
}

/** Builds the documented moderation body and requires a meaningful reason. */
export function buildHideGroupChatMessagePayload(reason: string): HideGroupChatMessagePayload | null {
  const normalizedReason = reason.trim();
  return normalizedReason ? { reason: normalizedReason } : null;
}

/** Parses the Group Chat API's UTC-naive ISO timestamps without changing explicit offsets. */
export function parseGroupChatMessageTimestamp(value: string): number {
  const timestamp = value.trim();
  const timezoneLessMatch = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?$/.exec(timestamp);

  // The Group Chat backend emits timezone-less ISO timestamps as UTC. Restrict
  // this interpretation to that exact response shape; timestamps with an
  // explicit offset continue to use the platform's standard ISO parser.
  if (timezoneLessMatch) {
    const milliseconds = (timezoneLessMatch[2] ?? "").slice(0, 3).padEnd(3, "0");
    return Date.parse(`${timezoneLessMatch[1]}.${milliseconds}Z`);
  }

  return Date.parse(timestamp);
}

/** Returns true when the current user may edit this visible text message within the 15-minute convenience window. */
export function canEditGroupChatMessage(message: GroupChatMessage, currentUserId: string | null | undefined, now = Date.now()): boolean {
  if (!currentUserId?.trim() || message.sender_id !== currentUserId.trim()) return false;
  if (message.status.trim().toLowerCase() !== "visible" || message.message_type.trim().toLowerCase() !== "text") return false;
  const createdAt = parseGroupChatMessageTimestamp(message.created_at);
  if (!Number.isFinite(createdAt)) return false;
  const elapsed = now - createdAt;
  return elapsed >= 0 && elapsed <= 15 * 60 * 1000;
}

/** Returns true when the current user may retract this visible text message. */
export function canRetractGroupChatMessage(message: GroupChatMessage, currentUserId: string | null | undefined): boolean {
  if (!currentUserId?.trim() || message.sender_id !== currentUserId.trim() || message.status.trim().toLowerCase() !== "visible") return false;
  const messageType = message.message_type.trim().toLowerCase();
  return messageType === "text" || messageType === "image" || messageType === "document" || messageType === "audio" || messageType === "video";
}

/** Returns true only when a visible non-system message can be selected as a reply target. */
export function canReplyToGroupChatMessage(message: GroupChatMessage, groupStatus: string | null, canPost: boolean | null, postingMuted = false): boolean {
  if (!canSendGroupChatMessage(groupStatus, canPost, postingMuted)) return false;
  const status = message.status.trim().toLowerCase();
  return status === "visible" && message.message_type.trim().toLowerCase() !== "system";
}

/** Allows pin controls only when the backend grants them to a known Provider member. */
export function canPinGroupChatMessage(message: GroupChatMessage, canPinMessages: boolean | null, memberKind: string | null | undefined): boolean {
  if (canPinMessages !== true || memberKind?.trim().toLowerCase() !== "provider") return false;
  return message.status.trim().toLowerCase() === "visible" && message.message_type.trim().toLowerCase() !== "system";
}

function normalizeGroupChatMessageReader(value: unknown): GroupChatMessageReader | null {
  if (!isRecord(value)) return null;
  const userId = readString(value, "user_id");
  if (!userId) return null;
  const displayName = readString(value, "display_name");
  const readAtValue = value.read_at;
  const readAt = readAtValue === null || readAtValue === undefined
    ? null
    : typeof readAtValue === "string" && Number.isFinite(Date.parse(readAtValue))
      ? readAtValue.trim()
      : null;
  return {
    user_id: userId,
    display_name: displayName,
    read_at: readAt,
    read_at_is_approximate: value.read_at_is_approximate === true,
  };
}

/** Normalizes the read-status response without exposing untrusted identifiers as names. */
export function normalizeGroupChatMessageReadStatus(value: unknown): GroupChatMessageReadStatus | null {
  if (!isRecord(value)) return null;
  const messageId = readString(value, "message_id");
  const label = readString(value, "label");
  const seenByCount = typeof value.seen_by_count === "number" && Number.isFinite(value.seen_by_count) && value.seen_by_count >= 0 ? value.seen_by_count : null;
  const recipientCount = typeof value.recipient_count === "number" && Number.isFinite(value.recipient_count) && value.recipient_count >= 0 ? value.recipient_count : null;
  if (!messageId || !label || seenByCount === null || recipientCount === null) return null;
  const seenByValue = value.seen_by;
  if (seenByValue !== null && seenByValue !== undefined && !Array.isArray(seenByValue)) return null;
  const seenBy = Array.from(new Set((seenByValue ?? []).filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)));
  const readersByUserId = new Map<string, GroupChatMessageReader>();
  if (Array.isArray(value.readers)) {
    for (const item of value.readers) {
      const reader = normalizeGroupChatMessageReader(item);
      if (!reader) continue;
      const existing = readersByUserId.get(reader.user_id);
      if (!existing) {
        readersByUserId.set(reader.user_id, reader);
      } else {
        readersByUserId.set(reader.user_id, {
          user_id: reader.user_id,
          display_name: existing.display_name || reader.display_name,
          read_at: existing.read_at || reader.read_at,
          read_at_is_approximate: existing.read_at_is_approximate || reader.read_at_is_approximate,
        });
      }
    }
  }
  return {
    message_id: messageId,
    seen_by_count: seenByCount,
    recipient_count: recipientCount,
    label,
    seen_by: seenBy,
    readers: Array.from(readersByUserId.values()),
  };
}

/** Builds the bodyless read-status path for one Group Chat message. */
export function buildGroupChatMessageReadStatusPath(groupId: string, messageId: string): string | null {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  if (!normalizedGroupId || !normalizedMessageId) return null;
  return `/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/read-status`;
}

/** Allows read-status actions only for active members covered by the Group kind contract. */
export function canViewGroupChatReadStatus(
  message: Pick<GroupChatMessage, "message_type" | "status">,
  groupKind: string | null,
  memberKind: string | null,
  membershipStatus: string | null,
): boolean {
  if (message.status.trim().toLowerCase() !== "visible" || message.message_type.trim().toLowerCase() === "system") return false;
  if (membershipStatus?.trim().toLowerCase() !== "active") return false;
  const normalizedGroupKind = groupKind?.trim().toLowerCase();
  const normalizedMemberKind = memberKind?.trim().toLowerCase();
  if (!["provider", "learner", "patient"].includes(normalizedMemberKind ?? "")) return false;
  if (normalizedGroupKind === "program") return normalizedMemberKind === "provider";
  return normalizedGroupKind === "care";
}

/** Allows the compact read-status indicator only on the current user's outgoing messages. */
export function canShowGroupChatReadStatusIndicator(
  message: GroupChatMessage,
  currentUserId: string | null | undefined,
  groupKind: string | null,
  memberKind: string | null,
  membershipStatus: string | null,
): boolean {
  return Boolean(currentUserId?.trim()) && message.sender_id === currentUserId!.trim() && canViewGroupChatReadStatus(message, groupKind, memberKind, membershipStatus);
}

/** Derives pending, neutral, or confirmed read ticks only from fetched backend read-status counts. */
export function getGroupChatReadStatusTickState(readStatus: Pick<GroupChatMessageReadStatus, "seen_by_count" | "recipient_count"> | null | undefined): "unknown" | "single" | "double-neutral" | "double-blue" {
  if (!readStatus) return "unknown";
  if (readStatus.recipient_count <= 0 || readStatus.seen_by_count <= 0) return "single";
  if (readStatus.seen_by_count < readStatus.recipient_count) return "double-neutral";
  return "double-blue";
}

/** Derives the outgoing receipt tick from an eligible history read summary. */
export function getGroupChatReadSummaryTickState(readSummary: GroupChatReadSummary | null | undefined): "unknown" | "single" | "double-neutral" | "double-blue" {
  if (!readSummary?.available || readSummary.recipient_count === null || readSummary.all_read === null) return "unknown";
  if (readSummary.recipient_count <= 0) return "single";
  return readSummary.all_read ? "double-blue" : "double-neutral";
}

/** Uses the authoritative history summary instead of issuing a redundant per-message read-status request. */
export function shouldFetchGroupChatMessageReadStatus(readSummary: GroupChatReadSummary | undefined): boolean {
  return readSummary === undefined;
}

/** Fetches detailed read status only for an opened, authorized message popup. */
export function shouldFetchGroupChatMessageReadStatusOnDemand(messageId: string | null | undefined, allowed: boolean): boolean {
  return allowed && Boolean(messageId?.trim());
}

export interface GroupChatReadStatusMember {
  user_id: string;
  name: string;
  read_at: string | null;
  read_at_is_approximate: boolean;
}

/** Resolves reader identities only through Backend data or the authorized Group member directory. */
export function getGroupChatReadStatusMembers(
  readStatus: GroupChatMessageReadStatus,
  members: readonly Pick<GroupChatMember, "user_id" | "name">[],
): GroupChatReadStatusMember[] {
  const namesByUserId = new Map(
    members
      .filter((member) => Boolean(member.user_id?.trim()) && Boolean(member.name?.trim()))
      .map((member) => [member.user_id!.trim(), member.name.trim()]),
  );
  const readersByUserId = new Map(readStatus.readers.map((reader) => [reader.user_id, reader]));
  const memberIds = [...readStatus.readers.map((reader) => reader.user_id), ...(readStatus.seen_by ?? [])];
  const seenIds = new Set<string>();
  return memberIds.reduce<GroupChatReadStatusMember[]>((result, userId) => {
    if (seenIds.has(userId)) return result;
    seenIds.add(userId);
    const reader = readersByUserId.get(userId);
    result.push({
      user_id: userId,
      name: reader?.display_name?.trim() || namesByUserId.get(userId) || "Group member",
      read_at: reader?.read_at ?? null,
      read_at_is_approximate: reader?.read_at_is_approximate === true,
    });
    return result;
  }, []);
}

/** Resolves seen-by IDs only through the authorized Group member directory. */
export function getGroupChatReadStatusMemberNames(
  readStatus: GroupChatMessageReadStatus,
  members: readonly Pick<GroupChatMember, "user_id" | "name">[],
): string[] {
  return getGroupChatReadStatusMembers(readStatus, members).map((member) => member.name);
}

/** Returns true when a visible non-system message may be moderated by an authorized active member. */
export function canHideGroupChatMessage(message: GroupChatMessage, canHideMessages: boolean | null, membershipStatus: string | null): boolean {
  return canHideMessages === true && membershipStatus?.trim().toLowerCase() === "active" && message.status.trim().toLowerCase() === "visible" && message.message_type.trim().toLowerCase() !== "system";
}

/** Returns whether the backend authorizes an active member to report a visible Group Chat message. */
export function canReportGroupChatMessage(message: GroupChatMessage, canReport: boolean | null, membershipStatus: string | null): boolean {
  const status = message.status.trim().toLowerCase();
  return canReport === true && membershipStatus?.trim().toLowerCase() === "active" && status === "visible" && message.message_type.trim().toLowerCase() !== "system";
}

/** Normalizes only a complete mutation message; acknowledgements and empty responses require history refresh. */
export function normalizeGroupChatMessageMutationResponse(value: unknown): GroupChatMessage | null {
  return normalizeGroupChatMessage(value);
}

/** Returns the safe display text for visible, system, and removed messages. */
export function getGroupChatMessageDisplayText(message: GroupChatMessage): string {
  const status = message.status.trim().toLowerCase();
  if (status === "removed_by_admin") return "This message was removed by group management.";
  if (status === "retracted") return message.placeholder?.trim() || "This message was retracted by the author.";
  if (message.content !== null) return message.content;
  return message.placeholder?.trim() || "Message content unavailable.";
}

/** Creates a safe local reply preview for a loaded message. */
export function getGroupChatReplyPreview(message: GroupChatMessage): string {
  const status = message.status.trim().toLowerCase();
  if (status === "retracted" || status === "removed_by_admin") return "Original message unavailable.";
  const messageType = message.attachment?.attachment_type?.trim().toLowerCase() || message.message_type.trim().toLowerCase();
  if (messageType === "image") return "Image";
  if (messageType === "document") return "Document";
  if (messageType === "audio") return "Audio";
  if (messageType === "video") return "Video";
  return message.content?.trim() || "Original message unavailable.";
}

/** Resolves a reply reference using backend privacy state and, when loaded, the current original message type. */
export function getGroupChatReplyReferencePreview(replyTo: GroupChatReplyReference, loadedTarget?: GroupChatMessage | null): string {
  if (replyTo.is_hidden) return "Original message unavailable.";
  if (loadedTarget) {
    if (loadedTarget.status.trim().toLowerCase() !== "visible") return "Original message unavailable.";
    const messageType = loadedTarget.attachment?.attachment_type?.trim().toLowerCase() || loadedTarget.message_type.trim().toLowerCase();
    if (messageType === "image" || messageType === "document" || messageType === "audio" || messageType === "video") return getGroupChatReplyPreview(loadedTarget);
  }
  return replyTo.preview.trim() || "Original message unavailable.";
}

/** Resolves persisted attachment metadata without treating an attachment ID as a public URL or name. */
export function resolveGroupChatAttachmentMetadata(
  message: GroupChatMessage,
  retrieved?: { fileName: string | null; mimeType: string | null; fileSize: number | null },
): GroupChatAttachmentDisplayMetadata {
  return {
    file_name: retrieved?.fileName?.trim() || message.file_name?.trim() || message.filename?.trim() || message.attachment?.file_name?.trim() || message.attachment?.filename?.trim() || "Attachment",
    mime_type: retrieved?.mimeType?.trim() || message.mime_type?.trim() || message.attachment?.mime_type?.trim() || null,
    file_size: retrieved?.fileSize ?? message.file_size ?? message.attachment?.file_size ?? null,
  };
}

/** Formats the authorized attachment response metadata for a compact Group Chat card. */
export function formatGroupChatAttachmentSummary(metadata: GroupChatAttachmentDisplayMetadata): string {
  const mimeType = metadata.mime_type?.toLowerCase() || "";
  const subtype = mimeType.split("/")[1]?.split(";")[0]?.trim();
  let label = "Protected file";
  if (mimeType === "application/pdf") label = "PDF document";
  else if (mimeType.startsWith("image/") && subtype) label = `${subtype.toUpperCase()} image`;
  else if (mimeType.startsWith("audio/") && subtype) label = `${subtype.toUpperCase()} audio`;
  else if (mimeType.startsWith("video/") && subtype) label = `${subtype.toUpperCase()} video`;
  else if (subtype) label = `${subtype.toUpperCase()} file`;

  const size = metadata.file_size;
  if (size === null || !Number.isFinite(size) || size < 0) return label;
  if (size < 1024) return `${label} · ${size} B`;
  if (size < 1024 * 1024) return `${label} · ${(size / 1024).toFixed(size < 10 * 1024 ? 2 : 0).replace(/\.00$/, "")} KB`;
  return `${label} · ${(size / (1024 * 1024)).toFixed(size < 10 * 1024 * 1024 ? 2 : 1).replace(/\.0$/, "")} MB`;
}

/** Extracts a safe attachment filename from standard Content-Disposition parameters. */
export function parseGroupChatAttachmentFileName(contentDisposition: string | null): string | null {
  if (!contentDisposition) return null;
  const parameterPattern = /(?:^|;)\s*(filename\*|filename)\s*=\s*(?:"([^"]*)"|([^;]*))/gi;
  let fallbackName: string | null = null;
  let extendedName: string | null = null;
  let match: RegExpExecArray | null;
  while ((match = parameterPattern.exec(contentDisposition)) !== null) {
    const parameterName = match[1].toLowerCase();
    const rawValue = (match[2] ?? match[3] ?? "").trim();
    if (parameterName === "filename*") {
      const encodedValue = /^([^']*)'[^']*'(.*)$/.exec(rawValue);
      if (!encodedValue || encodedValue[1].toLowerCase() !== "utf-8") continue;
      try {
        extendedName = normalizeAttachmentFileName(decodeURIComponent(encodedValue[2])) ?? extendedName;
      } catch {
        // Malformed percent-encoding falls back to filename, when supplied.
      }
      continue;
    }
    fallbackName = normalizeAttachmentFileName(rawValue) ?? fallbackName;
  }
  return extendedName || fallbackName;
}

function normalizeAttachmentFileName(value: string): string | null {
  const normalized = value.trim().replace(/^.*[\\/]/, "");
  return normalized && normalized !== "." && normalized !== ".." && !normalized.includes("\0") ? normalized : null;
}

/** Merges cursor pages from newest-to-oldest while restoring chronological order and removing duplicates. */
export function mergeGroupChatMessagePages(pages: readonly GroupChatMessageHistoryResponse[]): GroupChatMessage[] {
  return Array.from(new Map([...pages].reverse().flatMap((page) => page.items).map((message) => [message.id, message])).values());
}

/** Uses backend group status, posting permission, and explicit member mute state to gate the composer. */
export function canSendGroupChatMessage(groupStatus: string | null, canPost: boolean | null, postingMuted = false): boolean {
  return groupStatus?.trim().toLowerCase() !== "closed" && canPost === true && postingMuted !== true;
}

/** Returns the highest-priority read-only notice for the current Group Chat member. */
export function getGroupChatPostingRestrictionMessage(groupStatus: string | null, canPost: boolean | null, postingMuted: boolean | null): string | null {
  if (groupStatus?.trim().toLowerCase() === "closed") return "This group is closed. It is read-only.";
  if (postingMuted === true) return "An admin has muted you in this group. You can read but not post.";
  if (canPost !== true) return "You cannot send messages in this group.";
  return null;
}

export type GroupChatPostingRestrictionReason = "permission-refresh" | "closed" | "muted" | "permission" | null;

export type GroupChatPostingRestrictionState = {
  blocked: boolean;
  message: string | null;
  reason: GroupChatPostingRestrictionReason;
};

/** Keeps the composer disabled state and its visible Group restriction notice derived from one source. */
export function getGroupChatPostingRestrictionState(groupStatus: string | null, canPost: boolean | null, postingMuted: boolean | null, permissionRefreshPending = false): GroupChatPostingRestrictionState {
  if (permissionRefreshPending) {
    return {
      blocked: true,
      message: "Group posting permission is being verified. Posting is temporarily paused.",
      reason: "permission-refresh",
    };
  }
  const message = getGroupChatPostingRestrictionMessage(groupStatus, canPost, postingMuted);
  if (!message) return { blocked: false, message: null, reason: null };
  if (groupStatus?.trim().toLowerCase() === "closed") return { blocked: true, message, reason: "closed" };
  if (postingMuted === true) return { blocked: true, message, reason: "muted" };
  return { blocked: true, message, reason: "permission" };
}

/** Builds the documented Group Chat message-history query without adding unsupported filters. */
export function buildGroupChatMessageHistoryQuery(limit = 50, cursor = ""): URLSearchParams {
  const query = new URLSearchParams();
  query.set("limit", String(limit));
  if (cursor.trim()) query.set("cursor", cursor.trim());
  return query;
}

/** Builds the exact Provider verification request body without inventing registration details. */
export function buildVerifiedProviderPayload(userId: string, registrationNumber = "", registrationCouncil = ""): RegisterGroupChatVerifiedProviderPayload | null {
  const normalizedUserId = userId.trim();
  const normalizedRegistrationNumber = registrationNumber.trim();
  const normalizedRegistrationCouncil = registrationCouncil.trim();
  if (!normalizedUserId) return null;
  return {
    user_id: normalizedUserId,
    ...(normalizedRegistrationNumber ? { registration_number: normalizedRegistrationNumber } : {}),
    ...(normalizedRegistrationCouncil ? { registration_council: normalizedRegistrationCouncil } : {}),
  };
}

/** Returns active internal users, clinic tenant admins, and tenant owners eligible for explicit Group Chat verification. */
export function isGroupChatProviderDirectoryCandidate(member: Pick<TenantMember, "status" | "role" | "roleSlug" | "tenantRbacRoles">): boolean {
  const roleValues = [member.role, member.roleSlug, ...(member.tenantRbacRoles ?? [])].map((role) => role.trim().toLowerCase());
  return member.status.trim().toLowerCase() === "active" && (
    roleValues.includes("internal_user") ||
    roleValues.includes("tenant_admin") ||
    roleValues.includes("tenant_owner")
  );
}

/** Excludes Providers already present in the separate Group Chat verification registry. */
export function isGroupChatProviderRegistrationCandidate(
  member: Pick<TenantMember, "userId" | "status" | "role" | "roleSlug" | "tenantRbacRoles">,
  verifiedUserIds: ReadonlySet<string>,
): boolean {
  return isGroupChatProviderDirectoryCandidate(member) && !verifiedUserIds.has(member.userId);
}

/** Accepts only the explicit not-verified state returned by the candidate endpoint. */
export function isGroupChatProviderVerificationCandidate(candidate: { verification: string | null }): boolean {
  return candidate.verification?.trim().toLowerCase() === "not_verified";
}

/** Normalizes the candidate endpoint without inventing names, roles, or verification state. */
export function normalizeGroupChatProviderVerificationCandidate(value: unknown): GroupChatProviderVerificationCandidate | null {
  if (!isRecord(value)) return null;
  const userId = readString(value, "user_id");
  if (!userId) return null;
  const roles = Array.isArray(value.roles) ? value.roles.filter((role): role is string => typeof role === "string" && Boolean(role.trim())).map((role) => role.trim()) : [];
  return {
    user_id: userId,
    name: readString(value, "name") || null,
    roles,
    verification: readString(value, "verification") || null,
    registration_number: readString(value, "registration_number") || null,
  };
}

/** Builds the all-roles, paginated query required by the verification candidate endpoint. */
export function buildGroupChatProviderVerificationCandidateQuery(page = 1, pageSize = 50): URLSearchParams {
  const query = new URLSearchParams();
  query.set("all_roles", "true");
  query.set("page", String(page));
  query.set("page_size", String(pageSize));
  return query;
}

/** Normalizes the backend's explicit Group Chat permissions with default-deny semantics. */
export function normalizeGroupChatPermissions(value: unknown): GroupChatPermissions {
  const permissions = isRecord(value) ? value : {};
  const readPermission = (key: keyof GroupChatPermissions): boolean | null => typeof permissions[key] === "boolean" ? permissions[key] as boolean : null;
  return {
    can_post: readPermission("can_post"),
    can_edit_group: readPermission("can_edit_group"),
    can_change_settings: readPermission("can_change_settings"),
    can_invite: readPermission("can_invite"),
    can_view_members: readPermission("can_view_members"),
    can_view_pending_invitations: readPermission("can_view_pending_invitations"),
    can_remove_members: readPermission("can_remove_members"),
    can_make_admin: readPermission("can_make_admin"),
    can_remove_admin: readPermission("can_remove_admin"),
    can_mute_members: readPermission("can_mute_members"),
    can_hide_messages: readPermission("can_hide_messages"),
    can_pin_messages: readPermission("can_pin_messages"),
    can_close: readPermission("can_close"),
    can_reopen: readPermission("can_reopen"),
    can_transfer_ownership: readPermission("can_transfer_ownership"),
    can_reassign_owner: readPermission("can_reassign_owner"),
    can_leave: readPermission("can_leave"),
    can_withdraw_consent: readPermission("can_withdraw_consent"),
    can_view_audit: readPermission("can_view_audit"),
    can_set_legal_hold: readPermission("can_set_legal_hold"),
    can_report: readPermission("can_report"),
    can_mute_group: readPermission("can_mute_group"),
    can_read_history: readPermission("can_read_history"),
    can_change_history_visibility: readPermission("can_change_history_visibility"),
  };
}

/** Returns whether the backend authorizes closing an open Group Chat. */
export function canCloseGroupChat(input: { status: string | null; permissions: Pick<GroupChatPermissions, "can_close"> } & Partial<Pick<GroupChatSummary, "membership_status" | "consent_status" | "history_access">>): boolean {
  return !isGroupChatReadOnly(input) && input.status?.trim().toLowerCase() !== "closed" && input.permissions.can_close === true;
}

/** Keeps owner explanation separate from the backend-authoritative leave permission. */
export function getGroupChatLeaveAction(input: { myRole: string | null; ownerUserId: string | null; currentUserId: string; canLeave: boolean }): "enabled" | "disabled-owner" | "hidden" {
  if (input.canLeave) return "enabled";
  const isCurrentOwner = input.myRole?.trim().toLowerCase() === "owner" || (Boolean(input.currentUserId) && input.ownerUserId === input.currentUserId);
  return isCurrentOwner ? "disabled-owner" : "hidden";
}

/** Returns whether the backend authorizes editing open Group Chat details. */
export function canEditGroupChat(input: { status: string | null; permissions: Pick<GroupChatPermissions, "can_edit_group"> } & Partial<Pick<GroupChatSummary, "membership_status" | "consent_status" | "history_access">>): boolean {
  return !isGroupChatReadOnly(input) && input.status?.trim().toLowerCase() !== "closed" && input.permissions.can_edit_group === true;
}

/** Returns whether the backend authorizes changing open Group Chat settings. */
export function canUpdateGroupChatSettings(input: { status: string | null; permissions: Pick<GroupChatPermissions, "can_change_settings"> } & Partial<Pick<GroupChatSummary, "membership_status" | "consent_status" | "history_access">>): boolean {
  return !isGroupChatReadOnly(input) && input.status?.trim().toLowerCase() !== "closed" && input.permissions.can_change_settings === true;
}

/** Returns true only when the Backend-authorized active member may change program history visibility. */
export function canChangeGroupChatHistoryVisibility(input: { kind: string | null; status: string | null; membership_status: GroupChatSummary["membership_status"]; permissions: Pick<GroupChatPermissions, "can_change_history_visibility"> } & Partial<Pick<GroupChatSummary, "consent_status" | "history_access">>): boolean {
  return input.kind?.trim().toLowerCase() !== "care" && input.membership_status === "active" && !isGroupChatReadOnly(input) && input.status?.trim().toLowerCase() !== "closed" && input.permissions.can_change_history_visibility === true;
}

/** Returns whether the backend authorizes reopening a closed Group Chat. */
export function canReopenGroupChat(input: { status: string | null; permissions: Pick<GroupChatPermissions, "can_reopen"> } & Partial<Pick<GroupChatSummary, "membership_status" | "consent_status" | "history_access">>): boolean {
  return !isGroupChatReadOnly(input) && input.status?.trim().toLowerCase() === "closed" && input.permissions.can_reopen === true;
}

/** Returns a user-facing validation message for a Group Chat reopen reason. */
export function getGroupChatReopenReasonError(reason: string): string | null {
  const trimmedReason = reason.trim();
  if (!trimmedReason) return "A reason is required to reopen this group.";
  if (trimmedReason.length < 3) return "The reopen reason must be at least 3 characters.";
  if (trimmedReason.length > 255) return "The reopen reason must be 255 characters or fewer.";
  return null;
}

/** Builds the validated reopen request body without sending a state-changing request. */
export function buildReopenGroupPayload(reason: string): ReopenGroupPayload | null {
  if (getGroupChatReopenReasonError(reason)) return null;
  return { reason: reason.trim() };
}

/** Builds the minimal PATCH payload for editable Group Chat details. */
export function buildUpdateGroupDetailsPayload(name: string, description: string, avatarUrl?: string): UpdateGroupDetailsPayload {
  const normalizedAvatarUrl = avatarUrl?.trim();
  return { name: name.trim(), description: description.trim(), ...(normalizedAvatarUrl ? { avatar_url: normalizedAvatarUrl } : {}) };
}

export type GroupChatDetailsChangedField = "name" | "description" | "avatar";

/** Identifies only the editable Group fields changed by the current successful form submission. */
export function getGroupChatDetailsChangedFields(input: { currentName: string; previousName: string; currentDescription: string; previousDescription: string | null; avatarSelected: boolean }): readonly GroupChatDetailsChangedField[] {
  const changed: GroupChatDetailsChangedField[] = [];
  if (input.currentName.trim() !== input.previousName.trim()) changed.push("name");
  if (input.currentDescription.trim() !== (input.previousDescription ?? "").trim()) changed.push("description");
  if (input.avatarSelected) changed.push("avatar");
  return changed;
}

/** Formats the verified field changes for the Group Details success message. */
export function formatGroupChatDetailsUpdateMessage(fields: readonly GroupChatDetailsChangedField[]): string {
  if (fields.length === 0) return "Group details saved. No field values changed.";
  const labels: Record<GroupChatDetailsChangedField, string> = { name: "Name", description: "description", avatar: "avatar" };
  return `Group updated: ${fields.map((field) => labels[field]).join(", ")}.`;
}

/** Builds the minimal PATCH payload for posting and explicitly requested history settings. */
export function buildUpdateGroupSettingsPayload(adminsOnlyPosting: boolean | null | undefined, historyVisibility?: GroupChatHistoryVisibility | null, historyVisibleFrom?: string | null, reason?: string | null): UpdateGroupSettingsPayload {
  return {
    ...(adminsOnlyPosting === undefined ? {} : { admins_only_posting: adminsOnlyPosting }),
    ...(historyVisibility === undefined ? {} : { history_visibility: historyVisibility }),
    ...(historyVisibleFrom === undefined ? {} : { history_visible_from: historyVisibleFrom }),
    ...(reason === undefined ? {} : { reason }),
  };
}

/** Builds the report body while requiring a trimmed reason and preserving nullable fields. */
export function buildGroupChatReportPayload(messageId: string | null, reason: string, details: string): CreateGroupChatReportPayload | null {
  const normalizedReason = reason.trim();
  if (!GROUP_CHAT_REPORT_REASONS.some((option) => option.value === normalizedReason)) return null;
  return { message_id: messageId?.trim() || null, reason: normalizedReason as GroupChatReportReason, details: details.trim() || null };
}

const GROUP_CHAT_COMPLIANCE_REPORT_STATUSES: readonly GroupChatComplianceReportStatus[] = ["open", "reviewing", "resolved", "dismissed"];
const GROUP_CHAT_COMPLIANCE_REPORT_UPDATE_STATUSES: readonly GroupChatComplianceReportUpdateStatus[] = ["reviewing", "resolved", "dismissed"];
const GROUP_CHAT_MY_REPORT_STATUSES: readonly GroupChatMyReportStatus[] = ["open", "reviewing", "resolved", "dismissed"];
const GROUP_CHAT_MY_REPORT_TYPES: readonly GroupChatMyReportType[] = ["message", "group"];

/** Validates a UUID before it is used as a Compliance report or Group filter. */
export function isValidGroupChatUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}

/** Keeps Compliance navigation limited to the existing Enterprise tenant-admin convention. */
export function canAccessGroupChatComplianceReports(roles: AuthRoles | null | undefined): boolean {
  if (!roles) return false;
  const values = [roles.tenantRole, ...roles.tenantRbacRoles].map((role) => role.trim().toLowerCase());
  if (values.includes("internal_user")) return false;
  return values.includes("tenant_admin") || values.includes("tenant_owner");
}

/** Returns true only when the selected Group's backend permission authorizes audit reads. */
export function canViewGroupChatAudit(permissions: Pick<GroupChatPermissions, "can_view_audit">): boolean {
  return permissions.can_view_audit === true;
}

/** Preserves only a backend boolean Legal Hold value; absent or malformed data remains unknown. */
export function normalizeGroupChatLegalHoldState(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

/** Shows the workspace notice only for an authoritative active Legal Hold. */
export function shouldShowGroupChatLegalHoldNotice(legalHold: boolean | null): boolean {
  return legalHold === true;
}

/** Allows a Legal Hold mutation only with explicit backend permission and known state. */
export function canManageGroupChatLegalHold(permissions: Pick<GroupChatPermissions, "can_set_legal_hold">, legalHold: boolean | null, mutationPending: boolean): boolean {
  return permissions.can_set_legal_hold === true && typeof legalHold === "boolean" && !mutationPending;
}

/** Builds the Legal Hold route relative to the Group Chat service's /groups base path. */
export function buildGroupChatLegalHoldPath(groupId: string): string | null {
  const normalizedGroupId = groupId.trim();
  return isValidGroupChatUuid(normalizedGroupId) ? `/${encodeURIComponent(normalizedGroupId)}/legal-hold` : null;
}

/** Builds the documented Legal Hold reason body after trimming and boundary validation. */
export function buildGroupChatLegalHoldPayload(reason: string): GroupChatLegalHoldPayload | null {
  const normalizedReason = reason.trim();
  return normalizedReason.length >= 3 && normalizedReason.length <= 500 ? { reason: normalizedReason } : null;
}

/** Builds either documented Legal Hold request without inventing a DELETE body. */
export function buildGroupChatLegalHoldRequest(groupId: string, method: "POST" | "DELETE", reason = ""): GroupChatLegalHoldRequest | null {
  const path = buildGroupChatLegalHoldPath(groupId);
  if (!path) return null;
  if (method === "DELETE") return { path, method };
  const body = buildGroupChatLegalHoldPayload(reason);
  return body ? { path, method, body } : null;
}

/** Backend action values supported by the Group Audit Trail filter. */
export const GROUP_CHAT_AUDIT_ACTION_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "group_created", label: "Group created" },
  { value: "group_updated", label: "Group updated" },
  { value: "member_joined", label: "Joined member" },
  { value: "member_left", label: "Left member" },
  { value: "member_removed", label: "Removed member" },
  { value: "member_invited", label: "Invited member" },
  { value: "consent_granted", label: "Consent granted" },
  { value: "ownership_transferred", label: "Ownership transferred" },
  { value: "owner_reassigned", label: "Owner reassigned" },
  { value: "message_edited", label: "Message edited" },
  { value: "message_retracted", label: "Message retracted" },
  { value: "message_hidden", label: "Message hidden" },
  { value: "message_pinned", label: "Message pinned" },
  { value: "message_unpinned", label: "Message unpinned" },
  { value: "posting_muted", label: "Posting muted" },
  { value: "posting_unmuted", label: "Posting unmuted" },
  { value: "report_filed", label: "Report filed" },
];

/** Explains the audit limitation when the Backend omits field-level Group update details. */
export const GROUP_CHAT_AUDIT_GROUP_UPDATED_FALLBACK = "Group details or settings were updated. The Backend did not return field-level old and new values.";

export interface GroupChatAuditFilterState {
  groupId: string;
  action: string;
  targetUserId: string;
  page: number;
  pageSize: number;
}

/** Clears only audit filters and pagination while preserving the selected Group. */
export function clearGroupChatAuditFilters(state: GroupChatAuditFilterState): GroupChatAuditFilterState {
  return { ...state, action: "", targetUserId: "", page: 1, pageSize: 25 };
}

/** Changes page size while preserving the selected Group and filters and returning to page one. */
export function changeGroupChatAuditPageSize(state: GroupChatAuditFilterState, pageSize: number): GroupChatAuditFilterState {
  return { ...state, page: 1, pageSize };
}

/** Reports whether the Audit Trail has any non-default filter or pagination state. */
export function hasNonDefaultGroupChatAuditFilters(state: GroupChatAuditFilterState): boolean {
  return Boolean(state.action.trim() || state.targetUserId.trim() || state.page !== 1 || state.pageSize !== 25);
}

/** Calculates Audit Trail pages from the backend total and selected page size. */
export function getGroupChatAuditTotalPages(total: number, pageSize: number): number {
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(pageSize) || pageSize < 1) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Maps known audit action codes while keeping unknown future codes readable. */
export function getGroupChatAuditActionLabel(action: string): string {
  const normalized = action.trim();
  const known = GROUP_CHAT_AUDIT_ACTION_OPTIONS.find((option) => option.value === normalized);
  if (known) return known.label;
  if (!normalized) return "Unknown action";
  return normalized.replace(/[_-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

/** Resolves a named member from the already-authorized Group roster, including historical statuses when returned. */
export function resolveGroupChatAuditMemberName(userId: string | null, members: readonly Pick<GroupChatMember, "user_id" | "name" | "membership_status">[]): string | null {
  const normalizedUserId = userId?.trim() ?? "";
  if (!normalizedUserId) return null;
  const member = members.find((candidate) => candidate.user_id?.trim().toLowerCase() === normalizedUserId.toLowerCase());
  const name = member?.name.trim();
  return name && name !== "Group member" && !name.startsWith("Invited ") ? name : null;
}

/** Prefers the audit snapshot while retaining the existing authorized-roster fallback. */
export function resolveGroupChatAuditIdentityName(snapshotName: string | null, userId: string | null, members: readonly Pick<GroupChatMember, "user_id" | "name" | "membership_status">[]): string | null {
  const normalizedSnapshotName = snapshotName?.trim() ?? "";
  return normalizedSnapshotName || resolveGroupChatAuditMemberName(userId, members);
}

/** Returns unique affected-member filter options only for named authorized roster records. */
export function getGroupChatAuditMemberOptions(members: readonly Pick<GroupChatMember, "user_id" | "name" | "membership_status">[]): readonly Pick<GroupChatMember, "user_id" | "name" | "membership_status">[] {
  const seen = new Set<string>();
  return members.filter((member) => {
    const userId = member.user_id?.trim() ?? "";
    const normalizedUserId = userId.toLowerCase();
    if (!isValidGroupChatUuid(userId) || seen.has(normalizedUserId) || !resolveGroupChatAuditMemberName(userId, [member])) return false;
    seen.add(normalizedUserId);
    return true;
  });
}

export interface GroupChatAuditKnownDetail {
  label: string;
  value: string;
}

function readAuditDetailScalar(details: { [key: string]: GroupChatAuditDetailsValue } | null, keys: readonly string[]): string | null {
  if (!details) return null;
  for (const key of keys) {
    const value = details[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value === "boolean") return value ? "Yes" : "No";
  }
  return null;
}

/** Selects only known, scalar audit metadata for display; arbitrary nested details remain undisclosed. */
export function getGroupChatAuditKnownDetails(entry: Pick<GroupChatAuditEntry, "action" | "details"> & Pick<Partial<GroupChatAuditEntry>, "report_description">): readonly GroupChatAuditKnownDetail[] {
  const action = entry.action.trim();
  if (action === "ownership_transferred" || action === "owner_reassigned") {
    const details: GroupChatAuditKnownDetail[] = [];
    const from = readAuditDetailScalar(entry.details, ["from", "from_user_id", "previous_owner_id"]);
    const to = readAuditDetailScalar(entry.details, ["to", "to_user_id", "new_owner_id"]);
    if (from) details.push({ label: "From", value: from });
    if (to) details.push({ label: "To", value: to });
    return details;
  }
  if (action === "posting_muted") {
    const until = readAuditDetailScalar(entry.details, ["until", "muted_until"]);
    return until ? [{ label: "Muted until", value: until }] : [];
  }
  if (action === "message_edited") {
    const version = readAuditDetailScalar(entry.details, ["version"]);
    return version ? [{ label: "Version", value: version }] : [];
  }
  if (action === "report_filed") {
    const reason = readAuditDetailScalar(entry.details, ["reason"]);
    const details: GroupChatAuditKnownDetail[] = [];
    if (reason) details.push({ label: "Report reason", value: reason });
    const reportDescription = entry.report_description?.trim();
    if (reportDescription) details.push({ label: "Report description", value: reportDescription });
    return details;
  }
  return [];
}

/** Builds the validated GET /groups/reports query without adding undocumented parameters. */
export function buildGroupChatComplianceReportsQuery(params: GroupChatComplianceReportListParams = {}): URLSearchParams | null {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 25;
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return null;
  if (params.status !== undefined && !GROUP_CHAT_COMPLIANCE_REPORT_STATUSES.includes(params.status)) return null;
  const groupId = params.groupId?.trim() ?? "";
  if (groupId && !isValidGroupChatUuid(groupId)) return null;
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (params.status) query.set("status", params.status);
  if (groupId) query.set("group_id", groupId);
  return query;
}

/** Builds the confirmed authenticated-member report-list query without local filtering. */
export function buildMyGroupChatReportsQuery(params: GroupChatMyReportListParams = {}): URLSearchParams | null {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return null;
  if (params.status !== undefined && !GROUP_CHAT_MY_REPORT_STATUSES.includes(params.status)) return null;
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (params.status) query.set("status", params.status);
  return query;
}

/** Builds the deployed page-based Group Chat audit query within the Swagger bounds. */
export function buildGroupChatAuditQuery(params: GroupChatAuditListParams = {}): URLSearchParams | null {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 25;
  const action = params.action?.trim() ?? "";
  const targetUserId = params.targetUserId?.trim() ?? "";
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200 || (targetUserId && !isValidGroupChatUuid(targetUserId))) return null;
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (action) query.set("action", action);
  if (targetUserId) query.set("target_user_id", targetUserId);
  return query;
}

/** Builds the encoded Group Chat audit path only for a valid group UUID. */
export function buildGroupChatAuditPath(groupId: string): string | null {
  const normalizedGroupId = groupId.trim();
  return isValidGroupChatUuid(normalizedGroupId) ? `/${encodeURIComponent(normalizedGroupId)}/audit` : null;
}

/** Builds the secure original-message route relative to the service's /groups base path. */
export function buildGroupChatOriginalMessagePath(groupId: string, messageId: string): string | null {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  return isValidGroupChatUuid(normalizedGroupId) && isValidGroupChatUuid(normalizedMessageId)
    ? `/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/original`
    : null;
}

/** Allows only one explicit secure-original request for a valid authorized selection. */
export function canSubmitGroupChatOriginalMessageReview(groupId: string, messageId: string, authorized: boolean, pending: boolean): boolean {
  return authorized && !pending && buildGroupChatOriginalMessagePath(groupId, messageId) !== null;
}

/** Keeps navigation limited to the two non-sensitive identifiers accepted by the review screen. */
export function buildGroupChatOriginalMessageReviewTarget(groupId: string, messageId: string): { groupId: string; messageId: string } | null {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  return buildGroupChatOriginalMessagePath(normalizedGroupId, normalizedMessageId) ? { groupId: normalizedGroupId, messageId: normalizedMessageId } : null;
}

/** Controls the visible Audit Trail review action without granting backend access. */
export function canShowGroupChatOriginalMessageReview(groupId: string, messageId: string, hasNavigationHandler: boolean): boolean {
  return hasNavigationHandler && buildGroupChatOriginalMessageReviewTarget(groupId, messageId) !== null;
}

/** Builds the exact PATCH /groups/reports/{report_id} request body. */
export function buildGroupChatComplianceReportUpdatePayload(status: GroupChatComplianceReportUpdateStatus, note: string): UpdateGroupChatComplianceReportPayload | null {
  if (!GROUP_CHAT_COMPLIANCE_REPORT_UPDATE_STATUSES.includes(status)) return null;
  return { status, note: note.trim() || null };
}

function normalizeGroupChatAuditDetailsValue(value: unknown): GroupChatAuditDetailsValue | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (Array.isArray(value)) {
    const normalized: GroupChatAuditDetailsValue[] = [];
    for (const item of value) {
      const parsed = normalizeGroupChatAuditDetailsValue(item);
      if (parsed === undefined) return undefined;
      normalized.push(parsed);
    }
    return normalized;
  }
  if (!isRecord(value)) return undefined;
  const normalized: { [key: string]: GroupChatAuditDetailsValue } = {};
  for (const [key, item] of Object.entries(value)) {
    const parsed = normalizeGroupChatAuditDetailsValue(item);
    if (parsed === undefined) return undefined;
    normalized[key] = parsed;
  }
  return normalized;
}

function normalizeGroupChatAuditDetails(value: unknown): { [key: string]: GroupChatAuditDetailsValue } | null | undefined {
  if (value === null) return null;
  if (value === undefined) return undefined;
  if (!isRecord(value)) return undefined;
  const normalized = normalizeGroupChatAuditDetailsValue(value);
  return normalized && isRecord(normalized) ? normalized : undefined;
}

function readNullableAuditUuid(value: Record<string, unknown>, key: string): string | null | undefined {
  if (value[key] === null) return null;
  if (value[key] === undefined) return undefined;
  const parsed = readString(value, key);
  return parsed && isValidGroupChatUuid(parsed) ? parsed : undefined;
}

function readNullableAuditText(value: Record<string, unknown>, key: string): string | null | undefined {
  if (value[key] === null) return null;
  if (value[key] === undefined) return undefined;
  return typeof value[key] === "string" ? value[key].trim() : undefined;
}

/** Strictly normalizes one Group Chat audit entry and enforces its group boundary. */
export function normalizeGroupChatAuditEntry(value: unknown, expectedConversationId: string): GroupChatAuditEntry | null {
  if (!isRecord(value)) return null;
  const requiredKeys = ["id", "conversation_id", "actor_id", "actor_role", "action", "target_user_id", "message_id", "reason", "details", "created_at"] as const;
  if (!requiredKeys.every((key) => Object.prototype.hasOwnProperty.call(value, key))) return null;
  const id = readString(value, "id");
  const conversationId = readString(value, "conversation_id");
  const actorId = readNullableAuditUuid(value, "actor_id");
  const actorName = value.actor_name === undefined ? null : readNullableAuditText(value, "actor_name");
  const targetUserId = readNullableAuditUuid(value, "target_user_id");
  const targetUserName = value.target_user_name === undefined ? null : readNullableAuditText(value, "target_user_name");
  const messageId = readNullableAuditUuid(value, "message_id");
  const actorRole = readNullableAuditText(value, "actor_role");
  const action = readString(value, "action");
  const reason = readNullableAuditText(value, "reason");
  const details = normalizeGroupChatAuditDetails(value.details);
  const reportDescriptionValue = value.report_description === undefined ? null : readNullableAuditText(value, "report_description");
  const reportDescription = reportDescriptionValue === "" ? null : reportDescriptionValue;
  const createdAt = readString(value, "created_at");
  if (!isValidGroupChatUuid(id) || !isValidGroupChatUuid(conversationId) || conversationId.toLowerCase() !== expectedConversationId.trim().toLowerCase() || actorId === undefined || actorName === undefined || targetUserId === undefined || targetUserName === undefined || messageId === undefined || actorRole === undefined || !action || reason === undefined || details === undefined || reportDescription === undefined || !createdAt || Number.isNaN(Date.parse(createdAt))) return null;
  return { id, conversation_id: conversationId, actor_id: actorId, actor_name: actorName, actor_role: actorRole, action, target_user_id: targetUserId, target_user_name: targetUserName, message_id: messageId, reason, details, report_description: reportDescription, created_at: createdAt };
}

/** Strictly normalizes the `{ items, total }` Group Chat audit response. */
export function normalizeGroupChatAuditList(value: unknown, expectedConversationId: string): GroupChatAuditListResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.total !== "number" || !Number.isInteger(value.total) || value.total < 0 || value.total < value.items.length || !isValidGroupChatUuid(expectedConversationId)) return null;
  const items: GroupChatAuditEntry[] = [];
  for (const item of value.items) {
    const normalized = normalizeGroupChatAuditEntry(item, expectedConversationId);
    if (!normalized) return null;
    items.push(normalized);
  }
  return { items, total: value.total };
}

function readRequiredOriginalString(value: Record<string, unknown>, key: string): string | undefined {
  return typeof value[key] === "string" ? value[key] as string : undefined;
}

function readNullableOriginalString(value: Record<string, unknown>, key: string): string | null | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, key)) return undefined;
  return value[key] === null ? null : typeof value[key] === "string" ? value[key] as string : undefined;
}

function readNullableOriginalUuid(value: Record<string, unknown>, key: string): string | null | undefined {
  const parsed = readNullableOriginalString(value, key);
  if (parsed === null || parsed === undefined) return parsed;
  return isValidGroupChatUuid(parsed) ? parsed : undefined;
}

/** Strictly normalizes the documented secure original-message response. */
export function normalizeGroupChatOriginalMessage(value: unknown, expectedMessageId: string): GroupChatOriginalMessage | null {
  if (!isRecord(value) || !isValidGroupChatUuid(expectedMessageId)) return null;
  const requiredKeys = ["message_id", "sender_id", "status", "content", "versions", "current_content", "hidden_by", "hidden_reason", "hidden_at", "created_at"] as const;
  if (!requiredKeys.every((key) => Object.prototype.hasOwnProperty.call(value, key))) return null;
  const messageId = readRequiredOriginalString(value, "message_id");
  const senderId = readRequiredOriginalString(value, "sender_id");
  const status = readRequiredOriginalString(value, "status");
  const content = readNullableOriginalString(value, "content");
  const currentContent = readNullableOriginalString(value, "current_content");
  const hiddenBy = readNullableOriginalUuid(value, "hidden_by");
  const hiddenReason = readNullableOriginalString(value, "hidden_reason");
  const hiddenAt = readNullableOriginalString(value, "hidden_at");
  const createdAt = readRequiredOriginalString(value, "created_at");
  const versions = value.versions;
  if (!messageId || !isValidGroupChatUuid(messageId) || messageId.toLowerCase() !== expectedMessageId.trim().toLowerCase() || !senderId || !isValidGroupChatUuid(senderId) || !status?.trim() || content === undefined || currentContent === undefined || hiddenBy === undefined || hiddenReason === undefined || hiddenAt === undefined || !createdAt || Number.isNaN(Date.parse(createdAt)) || (hiddenAt !== null && Number.isNaN(Date.parse(hiddenAt))) || !Array.isArray(versions) || !versions.every((version) => isRecord(version))) return null;
  return { message_id: messageId, sender_id: senderId, status, content, versions: versions as Record<string, unknown>[], current_content: currentContent, hidden_by: hiddenBy, hidden_reason: hiddenReason, hidden_at: hiddenAt, created_at: createdAt };
}

function readNullableComplianceText(value: Record<string, unknown>, key: string): string | null {
  if (value[key] === null || value[key] === undefined) return null;
  return typeof value[key] === "string" ? value[key].trim() : null;
}

/** Normalizes one strict Compliance report while preserving documented nullable fields. */
export function normalizeGroupChatComplianceReport(value: unknown): GroupChatComplianceReport | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id");
  const conversationId = readString(value, "conversation_id");
  const messageId = value.message_id === null || value.message_id === undefined ? null : readString(value, "message_id") || null;
  const reporterId = readString(value, "reporter_id");
  const reason = readString(value, "reason");
  const status = readString(value, "status") as GroupChatComplianceReportStatus;
  const details = readNullableComplianceText(value, "details");
  const resolutionNote = readNullableComplianceText(value, "resolution_note");
  const resolvedBy = value.resolved_by === null || value.resolved_by === undefined ? null : readString(value, "resolved_by") || null;
  const resolvedAt = value.resolved_at === null || value.resolved_at === undefined ? null : readString(value, "resolved_at") || null;
  const createdAt = readString(value, "created_at");
  if (!isValidGroupChatUuid(id) || !isValidGroupChatUuid(conversationId) || (value.message_id !== null && value.message_id !== undefined && (messageId === null || !isValidGroupChatUuid(messageId))) || !isValidGroupChatUuid(reporterId) || !reason || !GROUP_CHAT_COMPLIANCE_REPORT_STATUSES.includes(status) || (value.details !== null && value.details !== undefined && details === null) || (value.resolution_note !== null && value.resolution_note !== undefined && resolutionNote === null) || (value.resolved_by !== null && value.resolved_by !== undefined && (resolvedBy === null || !isValidGroupChatUuid(resolvedBy))) || (value.resolved_at !== null && value.resolved_at !== undefined && (resolvedAt === null || Number.isNaN(Date.parse(resolvedAt)))) || !createdAt || Number.isNaN(Date.parse(createdAt))) return null;
  return { id, conversation_id: conversationId, message_id: messageId, reporter_id: reporterId, reason, details, status, resolution_note: resolutionNote, resolved_by: resolvedBy, resolved_at: resolvedAt, created_at: createdAt };
}

/** Normalizes the strict `{ items, total }` Compliance report response. */
export function normalizeGroupChatComplianceReportList(value: unknown): GroupChatComplianceReportListResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.total !== "number" || !Number.isInteger(value.total) || value.total < 0) return null;
  const items: GroupChatComplianceReport[] = [];
  for (const item of value.items) {
    const report = normalizeGroupChatComplianceReport(item);
    if (!report) return null;
    items.push(report);
  }
  if (value.total < items.length) return null;
  return { items, total: value.total };
}

function normalizeMyGroupChatReportStatusStep(value: unknown): GroupChatMyReportStatusStep | null {
  if (!isRecord(value)) return null;
  const status = readString(value, "status") as GroupChatMyReportStatus;
  const at = readString(value, "at");
  return GROUP_CHAT_MY_REPORT_STATUSES.includes(status) && at !== null && !Number.isNaN(Date.parse(at)) ? { status, at } : null;
}

/** Normalizes the reporter-visible fields while excluding compliance-only data. */
export function normalizeMyGroupChatReport(value: unknown): GroupChatMyReport | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id");
  const groupId = readString(value, "group_id");
  const groupName = value.group_name === null || value.group_name === undefined ? null : readString(value, "group_name");
  const reportType = readString(value, "report_type") as GroupChatMyReportType;
  const messageId = value.message_id === null || value.message_id === undefined ? null : readString(value, "message_id");
  const reason = readString(value, "reason");
  const details = value.details === null || value.details === undefined ? null : readString(value, "details");
  const status = readString(value, "status") as GroupChatMyReportStatus;
  const submittedAt = readString(value, "submitted_at");
  const updatedAt = readString(value, "updated_at");
  const resolutionSummary = value.resolution_summary === null || value.resolution_summary === undefined ? null : readString(value, "resolution_summary");
  const history = value.history === undefined ? undefined : Array.isArray(value.history) ? value.history.map(normalizeMyGroupChatReportStatusStep) : null;
  if (!isValidGroupChatUuid(id) || !isValidGroupChatUuid(groupId) || !GROUP_CHAT_MY_REPORT_TYPES.includes(reportType) || (messageId !== null && !isValidGroupChatUuid(messageId)) || !reason || !GROUP_CHAT_MY_REPORT_STATUSES.includes(status) || !submittedAt || Number.isNaN(Date.parse(submittedAt)) || !updatedAt || Number.isNaN(Date.parse(updatedAt)) || (value.details !== null && value.details !== undefined && details === null) || (value.resolution_summary !== null && value.resolution_summary !== undefined && resolutionSummary === null) || history === null || history?.some((item) => item === null)) return null;
  return { id, group_id: groupId, group_name: groupName, report_type: reportType, message_id: messageId, reason, details, status, submitted_at: submittedAt, updated_at: updatedAt, resolution_summary: resolutionSummary, ...(history === undefined ? {} : { history: history as GroupChatMyReportStatusStep[] }) };
}

/** Normalizes the confirmed page-based member report response. */
export function normalizeMyGroupChatReportList(value: unknown): GroupChatMyReportListResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.total !== "number" || !Number.isInteger(value.total) || value.total < 0 || typeof value.page !== "number" || !Number.isInteger(value.page) || value.page < 1 || typeof value.page_size !== "number" || !Number.isInteger(value.page_size) || value.page_size < 1 || value.page_size > 100 || value.total < value.items.length) return null;
  const items = value.items.map(normalizeMyGroupChatReport);
  if (items.some((item) => item === null)) return null;
  return { items: items as GroupChatMyReport[], total: value.total, page: value.page, page_size: value.page_size };
}

/** Normalizes the strict Group Chat report response without exposing unsupported fields. */
export function normalizeGroupChatReport(value: unknown): GroupChatReport | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id");
  const conversationId = readString(value, "conversation_id");
  const messageId = value.message_id === null || value.message_id === undefined ? null : readString(value, "message_id");
  const reporterId = readString(value, "reporter_id");
  const reason = readString(value, "reason");
  const details = value.details === null || value.details === undefined ? null : readString(value, "details");
  const status = readString(value, "status");
  const resolutionNote = value.resolution_note === null || value.resolution_note === undefined ? null : readString(value, "resolution_note");
  const resolvedBy = value.resolved_by === null || value.resolved_by === undefined ? null : readString(value, "resolved_by");
  const resolvedAt = value.resolved_at === null || value.resolved_at === undefined ? null : readString(value, "resolved_at");
  const createdAt = readString(value, "created_at");
  if (!id || !conversationId || (value.message_id !== null && value.message_id !== undefined && !messageId) || !reporterId || !reason || (value.details !== null && value.details !== undefined && !details) || !status || (value.resolution_note !== null && value.resolution_note !== undefined && !resolutionNote) || (value.resolved_by !== null && value.resolved_by !== undefined && !resolvedBy) || (value.resolved_at !== null && value.resolved_at !== undefined && !resolvedAt) || !createdAt) return null;
  return { id, conversation_id: conversationId, message_id: messageId, reporter_id: reporterId, reason, details, status, resolution_note: resolutionNote, resolved_by: resolvedBy, resolved_at: resolvedAt, created_at: createdAt };
}

/** Normalizes the clinic Grievance Officer response with default-deny configuration handling. */
export function normalizeGroupChatGrievanceOfficer(value: unknown): GroupChatGrievanceOfficer | null {
  if (!isRecord(value) || typeof value.configured !== "boolean") return null;
  const optional = (key: string): string | null => value[key] === null || value[key] === undefined ? null : readString(value, key);
  return { name: optional("name"), email: optional("email"), phone: optional("phone"), configured: value.configured };
}

/** Builds a personal preference update without exposing timed muting controls. */
export function buildUpdateGroupPreferencesPayload(muted: boolean | null, pinned: boolean | null): UpdateGroupPreferencesPayload {
  return { muted, pinned };
}

/** Normalizes the personal preference fields returned by GroupResponse. */
export function normalizeGroupChatPreferences(value: unknown): Pick<UpdateGroupPreferencesPayload, "muted" | "pinned"> & { is_archived: boolean | null } {
  if (!isRecord(value)) return { muted: null, pinned: null, is_archived: null };
  return {
    muted: typeof value.muted === "boolean" ? value.muted : null,
    pinned: typeof value.pinned === "boolean" ? value.pinned : null,
    is_archived: typeof value.is_archived === "boolean" ? value.is_archived : null,
  };
}

/** Returns only personal preference indicators that are explicitly enabled. */
export function getGroupChatPersonalPreferenceIndicators(group: Pick<GroupChatSummary, "muted" | "pinned">): Array<"muted" | "pinned"> {
  const indicators: Array<"muted" | "pinned"> = [];
  if (group.pinned === true) indicators.push("pinned");
  if (group.muted === true) indicators.push("muted");
  return indicators;
}

/** Places personally pinned groups first while preserving the backend order within each category. */
export function orderGroupChatSummariesByPersonalPin(groups: readonly GroupChatSummary[]): GroupChatSummary[] {
  return [...groups.filter((group) => group.pinned === true), ...groups.filter((group) => group.pinned !== true)];
}

/** Normalizes one personal consent record without exposing undocumented notice fields. */
export function normalizeGroupChatConsentRecord(value: unknown): GroupChatConsentRecord | null {
  if (!isRecord(value)) return null;
  const conversationId = readString(value, "conversation_id");
  if (!conversationId) return null;
  const notice = isRecord(value.notice) ? value.notice : {};
  return {
    record_id: readString(value, "id", "consent_id", "record_id") || null,
    conversation_id: conversationId,
    group_name: readString(value, "group_name") || null,
    granted_at: readString(value, "granted_at") || null,
    withdrawn_at: readString(value, "withdrawn_at") || null,
    is_minor: typeof value.is_minor === "boolean" ? value.is_minor : null,
    guardian_name: readString(value, "guardian_name") || null,
    guardian_relationship: readString(value, "guardian_relationship") || null,
    notice,
  };
}

/** Projects only the documented display-safe consent notice fields. */
export function normalizeGroupChatConsentNotice(value: unknown): GroupChatConsentNotice {
  if (!isRecord(value)) {
    return { name: null, kind: null, purpose: null, invited_at: null, description: null, member_count: null, provider_names: [], invited_by_name: null, visibility_notice: null, what_members_can_see: null, emergency_notice: null, requires_guardian_consent: null };
  }
  const emergency = isRecord(value.emergency_notice) ? value.emergency_notice : null;
  const providerNames = Array.isArray(value.provider_names) ? value.provider_names.filter((name): name is string => typeof name === "string" && Boolean(name.trim())).map((name) => name.trim()) : [];
  const memberCount = typeof value.member_count === "number" && Number.isFinite(value.member_count) && value.member_count >= 0 ? value.member_count : null;
  return {
    name: readString(value, "name") || null,
    kind: readString(value, "kind") || null,
    purpose: readString(value, "purpose") || null,
    invited_at: readString(value, "invited_at") || null,
    description: readString(value, "description") || null,
    member_count: memberCount,
    provider_names: providerNames,
    invited_by_name: readString(value, "invited_by_name") || null,
    visibility_notice: readString(value, "visibility_notice") || null,
    what_members_can_see: readString(value, "what_members_can_see") || null,
    emergency_notice: emergency ? { text: readString(emergency, "text") || null, number: readString(emergency, "number") || null } : null,
    requires_guardian_consent: typeof value.requires_guardian_consent === "boolean" ? value.requires_guardian_consent : null,
  };
}

/** Labels and explanations for the Backend-authored consent notice fields. */
export const GROUP_CHAT_CONSENT_NOTICE_COPY = {
  visibility: {
    label: "Who can see this Group",
    description: "The Backend reports this as the number of active members who can see this Group. People who are invited but have not accepted see nothing.",
  },
  whatMembersCanSee: {
    label: "What Group content members can see",
    description: "This is the Backend-provided description of content visible to active members. Access to private Group message history remains controlled by the Backend's membership and permission rules.",
  },
  emergency: {
    label: "Emergency information supplied by the Backend",
    description: "The text and contact number below come from the Backend; no alternate contact information is added here.",
  },
  guardian: {
    label: "Guardian consent required to join",
    description: "The Backend indicates whether guardian consent is required before a person joins this Group.",
  },
} as const;

/** Normalizes the authenticated user's personal consent-history response. */
export function normalizeGroupChatConsentList(value: unknown): GroupChatConsentListResponse {
  const source = isRecord(value) && Array.isArray(value.items) ? value.items : [];
  return { items: source.map(normalizeGroupChatConsentRecord).filter((item): item is GroupChatConsentRecord => item !== null) };
}

/** Normalizes only complete personal data-request records returned by the backend. */
export function normalizeGroupChatDataRequestList(value: unknown): GroupChatDataRequest[] | null {
  if (!Array.isArray(value)) return null;
  const isUuid = (candidate: string | null): candidate is string => Boolean(candidate && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(candidate));
  const isStatus = (candidate: string | null): candidate is GroupChatDataRequestStatus => candidate === "received" || candidate === "in_progress" || candidate === "completed" || candidate === "failed";
  const records: GroupChatDataRequest[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    const id = readString(item, "id");
    const conversationId = item.conversation_id === null ? null : readString(item, "conversation_id");
    const requestType = readString(item, "request_type");
    const status = readString(item, "status");
    const note = item.note == null ? null : readString(item, "note");
    const createdAt = readString(item, "created_at");
    const completedAt = item.completed_at == null ? null : readString(item, "completed_at");
    const expiresAt = item.expires_at == null ? null : readString(item, "expires_at");
    const errorCode = item.error_code == null ? null : readString(item, "error_code");
    if (!isUuid(id) || (conversationId !== null && !isUuid(conversationId)) || (conversationId === null && item.conversation_id !== null) || !requestType || !isStatus(status) || (item.note != null && note === null) || !createdAt || Number.isNaN(Date.parse(createdAt)) || (item.completed_at != null && (completedAt === null || Number.isNaN(Date.parse(completedAt)))) || (item.expires_at != null && (!expiresAt || Number.isNaN(Date.parse(expiresAt)))) || (item.error_code != null && !errorCode)) return null;
    records.push({ id, conversation_id: conversationId, request_type: requestType, status, note, created_at: createdAt, completed_at: completedAt, expires_at: expiresAt, error_code: errorCode });
  }
  return records;
}

/** Builds the confirmed personal data-request payload without adding unsupported fields. */
export const GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH = 500;

/** Recognizes only the confirmed backend validation location for an overlong data-request note. */
export function isGroupChatDataRequestNoteTooLongError(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.detail)) return false;
  return value.detail.some((item) => isRecord(item) && item.type === "string_too_long" && Array.isArray(item.loc) && item.loc.includes("body") && item.loc.includes("note"));
}

export function formatGroupChatDataRequestNoteCounter(note: string): string {
  return `${note.length} / ${GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH}`;
}

/** Removes the temporary note-limit enhancements without assigning the invalid -1 maxLength sentinel. */
export function cleanupGroupChatDataRequestNoteTextarea(textarea: { removeAttribute: (name: string) => void }): void {
  textarea.removeAttribute("aria-describedby");
  textarea.removeAttribute("maxLength");
}

export function buildCreateGroupChatDataRequestPayload(conversationId: string | null, note: string | null): CreateGroupChatDataRequestPayload {
  if ((note?.length ?? 0) > GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH) throw new Error("Note must be 500 characters or fewer.");
  return { conversation_id: conversationId?.trim() || null, note: note?.trim() || null };
}

/** Keeps each distinct backend data-request ID visible once while refreshed history catches up. */
export function mergeGroupChatDataRequestsForDisplay(requests: readonly GroupChatDataRequest[], createdRequest: GroupChatDataRequest | null): GroupChatDataRequest[] {
  const records = new Map(requests.map((request) => [request.id, request]));
  if (createdRequest) records.set(createdRequest.id, createdRequest);
  return [...records.values()];
}

/** Keeps the data-request form from submitting again while its request is pending. */
export function canSubmitGroupChatDataRequest(isPending: boolean, note = ""): boolean {
  return !isPending && note.length <= GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH;
}

/** Computes the contract's seven-day expiry when older records do not include expires_at. */
export function getGroupChatDataRequestExpiry(request: GroupChatDataRequest): string | null {
  if (request.expires_at) return request.expires_at;
  if (!request.completed_at) return null;
  const completedAt = Date.parse(request.completed_at);
  return Number.isNaN(completedAt) ? null : new Date(completedAt + 7 * 24 * 60 * 60 * 1000).toISOString();
}

/** Allows downloads only for completed exports that have not reached their expiry. */
export function canDownloadGroupChatDataRequest(request: GroupChatDataRequest, now = new Date()): boolean {
  const expiry = getGroupChatDataRequestExpiry(request);
  return request.status === "completed" && Boolean(expiry) && Date.parse(expiry as string) > now.getTime();
}

/** Retry is a failed-request action only; the mutation layer also prevents duplicate clicks. */
export function canRetryGroupChatDataRequest(request: GroupChatDataRequest, isPending = false): boolean {
  return request.status === "failed" && !isPending;
}

/** Identifies the records that should keep the history query polling. */
export function hasPendingGroupChatDataRequests(requests: readonly GroupChatDataRequest[]): boolean {
  return requests.some((request) => request.status === "received" || request.status === "in_progress");
}

/** Keeps status copy stable and limited to the backend contract. */
export function getGroupChatDataRequestStatusLabel(status: GroupChatDataRequestStatus): string {
  if (status === "in_progress") return "In progress";
  if (status === "received") return "Received";
  if (status === "completed") return "Completed";
  return "Failed";
}

/** Returns a constrained JSON filename and never trusts an unsafe server-provided path. */
export function getGroupChatDataRequestDownloadFileName(contentDisposition: string | null, requestId: string): string {
  const fallback = `group-data-${requestId}.json`;
  const candidate = parseGroupChatAttachmentFileName(contentDisposition);
  if (!candidate) return fallback;
  const safe = candidate.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/\.\./g, "_");
  return safe && safe !== "." && safe !== ".." && /\.json$/i.test(safe) ? safe.slice(0, 180) : fallback;
}

/** Builds the authenticated Group Chat route for a data-export download. */
export function buildGroupChatDataRequestDownloadPath(requestId: string): string {
  return `/groups/data-requests/${encodeURIComponent(requestId)}/download`;
}

/** Builds the authenticated Group Chat route for a failed data-export retry. */
export function buildGroupChatDataRequestRetryPath(requestId: string): string {
  return `/groups/data-requests/${encodeURIComponent(requestId)}/retry`;
}

/** Provides stable keys without collapsing historical records for one conversation. */
export function getGroupChatConsentRecordKey(record: GroupChatConsentRecord, index: number): string {
  return record.record_id?.trim() || `${record.conversation_id}:${record.granted_at || "unknown"}:${record.withdrawn_at || "active"}:${index}`;
}

/** Labels consent history without inferring current Group membership. */
export function getGroupChatConsentStatusLabel(record: GroupChatConsentRecord): "Withdrawn" | "Consent recorded" {
  return record.withdrawn_at ? "Withdrawn" : "Consent recorded";
}

/** Keeps the backend emergency wording intact and avoids repeating an included number. */
export function getGroupChatEmergencyNoticeDisplay(notice: GroupChatConsentNotice): { text: string | null; number: string | null } {
  const text = notice.emergency_notice?.text?.trim() || null;
  const number = notice.emergency_notice?.number?.trim() || null;
  if (!text || !number) return { text, number };
  const numberDigits = number.replace(/\D/g, "");
  if (!numberDigits) return { text, number };
  const numberTokens = text.match(/\+?\d(?:[\d\s().-]*\d)?/g) ?? [];
  const alreadyIncluded = numberTokens.some((token) => token.replace(/\D/g, "") === numberDigits);
  return { text, number: alreadyIncluded ? null : number };
}

/** Accepts only the documented string or the observed, group-matching withdrawal response. */
export function normalizeGroupChatConsentWithdrawalResponse(value: unknown, expectedGroupId: string): string | GroupChatConsentWithdrawalResponse | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!isRecord(value)) return null;
  const conversationId = readString(value, "conversation_id");
  const status = readString(value, "status");
  if (!conversationId || conversationId !== expectedGroupId.trim() || status !== "withdrawn") return null;
  return { conversation_id: conversationId, status: "withdrawn" };
}

/** Accepts only the documented string or the observed, group-matching leave response. */
export function normalizeGroupChatLeaveResponse(value: unknown, expectedGroupId: string): string | GroupChatLeaveResponse | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!isRecord(value)) return null;
  const conversationId = readString(value, "conversation_id");
  const status = readString(value, "status");
  if (!conversationId || conversationId !== expectedGroupId.trim() || status !== "left") return null;
  return { conversation_id: conversationId, status: "left" };
}

/** Builds the server-owned Training Group creation payload from selected user IDs. */
export function buildCreateGroupPayload(input: { name: string; contextId: string; description: string; userIds: readonly string[]; adminsOnlyPosting: boolean; avatarUrl?: string }): CreateGroupPayload {
  const userIds = [...new Set(input.userIds.map((id) => id.trim()).filter(Boolean))];
  const normalizedAvatarUrl = input.avatarUrl?.trim();
  return {
    name: input.name.trim(),
    kind: "program",
    context_type: "training",
    context_id: input.contextId,
    description: input.description.trim(),
    invitees: userIds.map((user_id) => ({ user_id })),
    admins_only_posting: input.adminsOnlyPosting,
    ...(normalizedAvatarUrl ? { avatar_url: normalizedAvatarUrl } : {}),
  };
}

/** Accepts image files without inventing backend size restrictions. */
export function isSupportedGroupAvatarFile(file: File): boolean {
  return file.type.startsWith("image/");
}

/** Accepts only the image formats approved for the Event Group local preview. */
export function isSupportedEventGroupAvatarFile(file: Pick<File, "name" | "type">): boolean {
  const supportedMimeTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
  const normalizedType = file.type.trim().toLowerCase();
  if (normalizedType) return supportedMimeTypes.has(normalizedType);
  return /\.(png|jpe?g|webp)$/i.test(file.name.trim());
}

/** Builds the documented multipart fields for a Group Chat avatar upload. */
export function buildGroupAvatarUploadFormData(file: File): FormData {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", "group-avatars");
  return formData;
}

/** Prefers a local preview while retaining an existing avatar when no replacement is selected. */
export type GroupChatAvatarUrlConfig = {
  chatApiBaseUrl: string;
  gatewayMode?: boolean;
};

/** Resolves trusted backend avatar paths without exposing credentials in image URLs. */
export function resolveGroupChatAvatarUrl(
  value: string | null | undefined,
  config?: GroupChatAvatarUrlConfig,
): string | null {
  const trimmedValue = value?.trim();
  if (!trimmedValue) return null;

  if (trimmedValue.startsWith("blob:")) {
    return trimmedValue;
  }

  try {
    const absoluteUrl = new URL(trimmedValue);
    return absoluteUrl.protocol === "https:" ? trimmedValue : null;
  } catch {
    // Backend-relative upload paths are resolved below; unsupported relative values are rejected.
  }

  if (!trimmedValue.startsWith("/api/v1/uploads/")) return null;

  if (!config) return null;
  const configuredBase = config.chatApiBaseUrl.trim();
  if (!configuredBase) return null;

  if (config.gatewayMode ?? configuredBase.startsWith("/")) {
    const gatewayBase = configuredBase.replace(/\/+$/, "");
    return `${gatewayBase}${trimmedValue.slice("/api/v1".length)}`;
  }

  try {
    const configuredUrl = new URL(configuredBase);
    if (!["http:", "https:"].includes(configuredUrl.protocol)) return null;
    return `${configuredUrl.origin}${trimmedValue}`;
  } catch {
    return null;
  }
}

export function resolveGroupAvatarDisplayUrl(
  previewUrl?: string | null,
  currentUrl?: string | null,
): string | null {
  return previewUrl?.trim() || currentUrl?.trim() || null;
}

/** Normalizes the documented uploaded avatar URL, including the standard data envelope. */
export function normalizeGroupAvatarUploadResponse(value: unknown): GroupAvatarUploadResponse | null {
  if (!isRecord(value)) return null;
  const source = isRecord(value.data) ? value.data : value;
  const url = source.url;
  return typeof url === "string" && url.trim() ? { url: url.trim() } : null;
}

/** Builds the documented additional-member invitation payload without inventing member data. */
export function buildGroupMemberInvitePayload(invitees: readonly GroupChatInvitee[]): InviteMembersPayload {
  const normalized = new Map<string, GroupChatInvitee>();
  for (const invitee of invitees) {
    const userId = invitee.user_id.trim();
    if (!userId) continue;
    const displayName = invitee.display_name?.trim();
    normalized.set(userId, {
      user_id: userId,
      ...(displayName ? { display_name: displayName } : {}),
      ...(invitee.is_minor === undefined ? {} : { is_minor: invitee.is_minor }),
    });
  }
  return { invitees: [...normalized.values()] };
}

function readString(value: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const candidate = value[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEligibleStatus(status: string): boolean {
  return !["cancelled", "canceled", "rejected", "withdrawn", "removed", "expired"].includes(status.toLowerCase());
}

/** Converts the existing Training enrolment response into safe, displayable preview data. */
export function normalizeGroupLearner(value: unknown, index: number): GroupLearner | null {
  if (!isRecord(value)) return null;
  const id = readString(value, "id", "enrolment_id", "enrollment_id", "user_id", "participant_id");
  const name = readString(value, "participant_name", "full_name", "fullName", "name", "user_name");
  const email = readString(value, "participant_email", "email", "user_email");
  const status = readString(value, "status", "enrolment_status", "enrollment_status") || "enrolled";
  if (!id && !name && !email) return null;
  return {
    id: id || `learner-${index}`,
    name: name || "Enrolled learner",
    email,
    status,
    eligible: isEligibleStatus(status),
  };
}

/** Converts the existing tenant member response into a provider candidate. */
export function normalizeGroupProvider(member: TenantMember): GroupProvider | null {
  const role = (member.roleSlug || member.role || "").toLowerCase();
  if (!role.includes("provider")) return null;
  return { id: member.userId, name: member.fullName, role: member.roleName || member.roleSlug, email: member.email };
}
