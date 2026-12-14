import { groupChatRequestResponse } from "@ihp/chat-runtime";

import type {
  AcceptGroupInvitationPayload,
  ChangeGroupMemberRolePayload,
  CreateGroupPayload,
  EditGroupChatMessagePayload,
  GroupChatDetails,
  GroupChatAttachment,
  GroupChatAttachmentDownloadResponse,
  GroupChatAttachmentType,
  GroupChatAuditListParams,
  GroupChatAuditListResponse,
  GroupAvatarUploadResponse,
  GroupChatConsentListResponse,
  GroupChatDataRequestDownloadResponse,
  GroupChatComplianceReport,
  GroupChatComplianceReportListParams,
  GroupChatComplianceReportListResponse,
  CreateGroupChatDataRequestPayload,
  GroupChatDataRequest,
  GroupChatInvitation,
  GroupChatInvitationDetails,
  GroupChatInvitationListParams,
  GroupChatInvitationListResponse,
  GroupChatInvitationResult,
  GroupChatSentInvitationListParams,
  GroupChatSentInvitationListResponse,
  GroupChatFilesListParams,
  GroupChatLearner,
  GroupChatLearnerListParams,
  GroupChatLearnerListResponse,
  GroupChatListParams,
  GroupChatListResponse,
  GroupChatContextOptionsParams,
  GroupChatContextOptionsResponse,
  GroupChatMember,
  GroupChatMemberPostingMutePayload,
  GroupChatMemberRole,
  GroupChatMessage,
  GroupChatMessageHistoryResponse,
  GroupChatOriginalMessage,
  GroupChatMessageReadStatus,
  GroupChatMessageListParams,
  GroupChatMemberListParams,
  GroupChatMemberListResponse,
  GroupChatPagination,
  GroupChatReactionSettings,
  GroupChatReactionDetailsParams,
  GroupChatReactionDetailsResponse,
  GroupChatProvider,
  GroupChatProviderListParams,
  GroupChatProviderListResponse,
  GroupChatProviderVerificationCandidateListParams,
  GroupChatProviderVerificationCandidateListResponse,
  GroupChatSearchParams,
  GroupChatSharedFilesResponse,
  GroupChatSummary,
  GroupChatTraining,
  GroupChatTrainingListParams,
  GroupChatTrainingListResponse,
  GroupChatInvitee,
  GroupChatVerifiedProvider,
  HideGroupChatMessagePayload,
  GroupChatVerifiedProviderListParams,
  GroupChatVerifiedProviderListResponse,
  RegisterGroupChatVerifiedProviderPayload,
  ReassignGroupOwnerPayload,
  ReassignGroupOwnerResponse,
  ReopenGroupPayload,
  TransferGroupOwnershipPayload,
  InviteMembersPayload,
  InviteEnrolledLearnersPayload,
  UpdateGroupDetailsPayload,
  UpdateGroupPreferencesPayload,
  UpdateGroupSettingsPayload,
} from "./group-chat.types";
import type { CreateGroupChatReportPayload, GroupChatGrievanceOfficer, GroupChatMyReport, GroupChatMyReportListParams, GroupChatMyReportListResponse, GroupChatReport, UpdateGroupChatComplianceReportPayload } from "./group-chat.types";
import { buildCreateGroupChatDataRequestPayload, buildGroupChatDataRequestDownloadPath, buildGroupChatDataRequestRetryPath, getGroupChatDataRequestDownloadFileName, isGroupChatDataRequestNoteTooLongError, normalizeGroupChatConsentList, normalizeGroupChatDataRequestList } from "../group-chat-models";
import { buildGroupChatAuditPath, buildGroupChatAuditQuery, buildGroupChatComplianceReportUpdatePayload, buildGroupChatComplianceReportsQuery, buildGroupChatLegalHoldRequest, buildGroupChatOriginalMessagePath, buildGroupChatReportPayload, buildMyGroupChatReportsQuery, isValidGroupChatUuid, normalizeGroupChatAuditList, normalizeGroupChatComplianceReport, normalizeGroupChatComplianceReportList, normalizeGroupChatContextOptions, normalizeGroupChatGrievanceOfficer, normalizeGroupChatLegalHoldState, normalizeGroupChatOriginalMessage, normalizeGroupChatReport, normalizeMyGroupChatReport, normalizeMyGroupChatReportList } from "../group-chat-models";
import { buildChangeGroupMemberRolePayload, buildEditGroupChatMessagePayload, buildGroupAvatarUploadFormData, buildGroupChatAttachmentMessagePayload, buildGroupChatAttachmentUploadFormData, buildGroupChatMemberMutePayload, buildGroupChatMessageHistoryQuery, buildGroupChatFilesQuery, buildGroupChatMessageReadStatusPath, buildGroupChatProviderVerificationCandidateQuery, buildGroupChatReactionMutationPlan, buildGroupChatReactionPayload, buildGroupChatReactionQuery, buildGroupChatSearchQuery, buildGroupChatTextMessagePayload, buildGroupMemberInvitePayload, buildGroupMemberRemovalQuery, buildHideGroupChatMessagePayload, buildReassignGroupOwnerPayload, buildReopenGroupPayload, buildTransferGroupOwnershipPayload, buildUpdateGroupDetailsPayload, buildUpdateGroupPreferencesPayload, buildUpdateGroupSettingsPayload, buildVerifiedProviderPayload, getGroupChatMemberDisplayName, isSupportedGroupAvatarFile, normalizeGroupAvatarUploadResponse, normalizeGroupChatAttachmentUploadResponse, normalizeGroupChatInvitation, normalizeGroupChatInvitationDetails, normalizeGroupChatMemberEligibility, normalizeGroupChatMemberPostingMute, normalizeGroupChatMessage, normalizeGroupChatMessageHistory, normalizeGroupChatMessageReadStatus, normalizeGroupChatMessageMutationResponse, normalizeGroupChatPinnedMessageHistory, normalizeGroupChatPermissions, normalizeGroupChatPreferences, normalizeGroupChatProviderVerificationCandidate, normalizeGroupChatReactionDetails, normalizeGroupChatReactionSettings, normalizeGroupChatSentInvitationList, normalizeGroupChatSharedFilesResponse, normalizeGroupChatConsentWithdrawalResponse, normalizeGroupChatLeaveResponse, normalizeReassignGroupOwnerResponse, getGroupChatReopenReasonError, parseGroupChatAttachmentFileName, resolveGroupChatOwnerName } from "../group-chat-models";
export { buildCreateGroupPayload, buildGroupMemberInvitePayload } from "../group-chat-models";

const GROUP_CHAT_API_PATH = "/groups";
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_MAX_MEMBERS = 50;

/** Safe, status-aware error exposed by the Group Chat API client. */
export class GroupChatApiError extends Error {
  readonly status: number;
  readonly code: "malformed_member_response" | null;

  constructor(status: number, message: string, code: "malformed_member_response" | null = null) {
    super(message);
    this.name = "GroupChatApiError";
    this.status = status;
    this.code = code;
  }
}

/** Uploads one validated Group Chat avatar through the authenticated upload endpoint. */
export async function uploadGroupAvatar(file: File): Promise<string> {
  if (!isSupportedGroupAvatarFile(file)) throw new GroupChatApiError(422, "Select an image file for the Group Chat avatar.");
  try {
    const response = await groupChatRequestResponse("/uploads/", { method: "POST", body: buildGroupAvatarUploadFormData(file) }, false);
    if (!response.ok) throw new GroupChatApiError(response.status, await backendErrorMessage(response));
    const body: unknown = await response.json();
    const parsed: GroupAvatarUploadResponse | null = normalizeGroupAvatarUploadResponse(body);
    if (!parsed) throw new GroupChatApiError(502, "The upload service did not return an avatar URL.");
    return parsed.url;
  } catch (error: unknown) {
    if (error instanceof GroupChatApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new GroupChatApiError(0, "Unable to upload the Group Chat avatar.");
  }
}

/** Uploads a Group Chat attachment through the existing authenticated Chat attachment endpoint. */
export async function uploadGroupChatAttachment(groupId: string, file: File, attachmentType: GroupChatAttachmentType): Promise<GroupChatAttachment> {
  const normalizedGroupId = groupId.trim();
  const formData = buildGroupChatAttachmentUploadFormData(normalizedGroupId, file, attachmentType);
  if (!formData) throw new GroupChatApiError(422, "A Group Chat and attachment are required.");

  try {
    const response = await groupChatRequestResponse("/attachments/upload", { method: "POST", body: formData }, false);
    if (!response.ok) throw new GroupChatApiError(response.status, await backendErrorMessage(response));
    const parsed = normalizeGroupChatAttachmentUploadResponse(await response.json(), attachmentType, file.name);
    if (!parsed) throw new GroupChatApiError(502, "The attachment service did not return an attachment ID.");
    return parsed;
  } catch (error: unknown) {
    if (error instanceof GroupChatApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new GroupChatApiError(0, "Unable to upload the Group Chat attachment.");
  }
}

/** Downloads a Group Chat attachment through the existing authorized binary endpoint. */
export async function downloadGroupChatAttachment(attachmentId: string): Promise<GroupChatAttachmentDownloadResponse> {
  const normalizedAttachmentId = attachmentId.trim();
  if (!normalizedAttachmentId) throw new GroupChatApiError(422, "An attachment identifier is required.");

  const response = await groupChatRequestResponse(`/attachments/${encodeURIComponent(normalizedAttachmentId)}?download=true`, { method: "GET" }, false);
  if (!response.ok) throw new GroupChatApiError(response.status, await backendErrorMessage(response));
  const contentType = response.headers.get("content-type");
  if (contentType?.toLowerCase().includes("application/json")) {
    await response.text().catch(() => "");
    throw new GroupChatApiError(502, "The attachment service returned an invalid file response.");
  }
  const blob = await response.blob();
  return {
    blob,
    fileName: parseGroupChatAttachmentFileName(response.headers.get("content-disposition")),
    mimeType: contentType,
    fileSize: blob.size,
  };
}

type RequestOptions = {
  method?: "DELETE" | "GET" | "POST" | "PATCH" | "PUT";
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
  expectedStatus?: number;
  errorMessage?: (response: Response) => Promise<string>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readNullableBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function unwrapData(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) return {};
  if (isRecord(value.data)) return value.data;
  if (isRecord(value.result)) return value.result;
  return value;
}

function readCollection(value: unknown, keys: readonly string[]): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value.data)) return value.data;
  const source = unwrapData(value);
  for (const key of keys) {
    if (Array.isArray(source[key])) return source[key];
  }
  return [];
}

function hasCollection(value: unknown, keys: readonly string[]): boolean {
  if (Array.isArray(value)) return true;
  if (isRecord(value) && Array.isArray(value.data)) return true;
  const source = unwrapData(value);
  return keys.some((key) => Array.isArray(source[key]));
}

function readPagination(value: unknown, page: number, pageSize: number, totalFallback: number): GroupChatPagination {
  const source = unwrapData(value);
  const pagination = isRecord(source.pagination) ? source.pagination : source;
  const total = readNumber(pagination.total) ?? totalFallback;
  const resolvedPage = readNumber(pagination.page) ?? page;
  const resolvedPageSize = readNumber(pagination.page_size) ?? readNumber(pagination.pageSize) ?? pageSize;
  const totalPages = readNumber(pagination.total_pages) ?? readNumber(pagination.totalPages) ?? Math.max(1, Math.ceil(total / Math.max(1, resolvedPageSize)));
  return { total, page: resolvedPage, page_size: resolvedPageSize, total_pages: totalPages };
}

function safeApiMessage(status: number): string {
  if (status === 401) return "Your session has expired. Sign in again.";
  if (status === 403) return "You do not have access to this Group Chat action.";
  if (status === 404) return "The requested Group Chat data was not found.";
  if (status === 409) return "This Group Chat changed or has reached its member capacity.";
  if (status === 410) return "This data export has expired or is no longer available.";
  if (status === 422) return "The Group Chat request was invalid.";
  if (status === 429) return "Too many requests. Try again shortly.";
  if (status >= 500) return "Group Chat data is temporarily unavailable.";
  return "Unable to complete the Group Chat request.";
}

async function backendErrorMessage(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  return parseBackendErrorMessage(response.status, text);
}

function parseBackendErrorMessage(status: number, text: string): string {
  if (!text) return safeApiMessage(status);
  try {
    const body: unknown = JSON.parse(text);
    if (isRecord(body)) {
      return readString(body.detail) ?? readString(body.message) ?? readString(body.title) ?? safeApiMessage(status);
    }
  } catch {
    // Keep the safe status message when the backend did not return JSON.
  }
  return safeApiMessage(status);
}

async function dataRequestErrorMessage(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  if (response.status === 422 && isTooLongDataRequestNoteError(text)) return "Note must be 500 characters or fewer.";
  const message = parseBackendErrorMessage(response.status, text);
  if (response.status === 404) return "This data export was not found or is not available to your account.";
  if (response.status === 409) return "This data export is not completed or cannot be retried in its current state.";
  if (response.status === 410) return "This data export has expired or is no longer available.";
  return message;
}

function isTooLongDataRequestNoteError(text: string): boolean {
  if (!text) return false;
  try {
    const body: unknown = JSON.parse(text);
    return isGroupChatDataRequestNoteTooLongError(body);
  } catch {
    return false;
  }
}

async function request<T>(path: string, params = new URLSearchParams(), options: RequestOptions = {}): Promise<T> {
  const query = params.toString();
  const url = `${GROUP_CHAT_API_PATH}${path}${query ? `?${query}` : ""}`;
  const init: RequestInit = { method: options.method ?? "GET", headers: options.headers, signal: options.signal };
  if (options.body !== undefined) init.body = JSON.stringify(options.body);

  try {
    const response = await groupChatRequestResponse(url, init);
    if (!response.ok) throw new GroupChatApiError(response.status, await (options.errorMessage?.(response) ?? backendErrorMessage(response)));
    if (options.expectedStatus !== undefined && response.status !== options.expectedStatus) throw new GroupChatApiError(502, `The Group Chat service returned an unexpected success status (${response.status}).`);
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (!text.trim()) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return undefined as T;
    }
  } catch (error: unknown) {
    if (error instanceof GroupChatApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    const status = isRecord(error) && typeof error.status === "number" ? error.status : 0;
    throw new GroupChatApiError(status, status ? safeApiMessage(status) : "Unable to reach the Group Chat service.");
  }
}

function appendCommonParams(params: URLSearchParams, page: number, pageSize: number): void {
  params.set("page", String(page));
  params.set("page_size", String(pageSize));
}

function makeParams(page = 1, pageSize = DEFAULT_PAGE_SIZE): URLSearchParams {
  const params = new URLSearchParams();
  appendCommonParams(params, page, pageSize);
  return params;
}

function parseTraining(value: unknown): GroupChatTraining | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id ?? value.training_id);
  if (!id) return null;
  return {
    id,
    title: readString(value.title ?? value.name) ?? "Untitled Training",
    status: readString(value.status) ?? "",
    delivery_mode: readString(value.delivery_mode),
    instructor_name: readString(value.instructor_name),
    instructor_user_id: readString(value.instructor_user_id),
    instructor_is_verified_provider: readBoolean(value.instructor_is_verified_provider),
    enrolled_count: readNumber(value.enrolled_count),
    group_count: readNumber(value.group_count),
    created_at: readString(value.created_at),
  };
}

function parseTrainingList(value: unknown, page: number, pageSize: number): GroupChatTrainingListResponse {
  const items = readCollection(value, ["items", "trainings"]).map(parseTraining).filter((item): item is GroupChatTraining => item !== null);
  return { items, pagination: readPagination(value, page, pageSize, items.length) };
}

function parseLearner(value: unknown): GroupChatLearner | null {
  if (!isRecord(value)) return null;
  const enrolmentId = readString(value.enrolment_id ?? value.enrollment_id ?? value.id);
  if (!enrolmentId) return null;
  const groupIds = Array.isArray(value.group_ids) ? value.group_ids.filter((id): id is string => typeof id === "string" && Boolean(id.trim())) : [];
  return {
    enrolment_id: enrolmentId,
    name: readString(value.name ?? value.display_name ?? value.full_name) ?? "Enrolled learner",
    email: readString(value.email),
    enrolment_status: readString(value.enrolment_status ?? value.enrollment_status) ?? "",
    user_id: readString(value.user_id),
    can_invite: readBoolean(value.can_invite),
    reason: readString(value.reason),
    group_state: readString(value.group_state),
    group_ids: groupIds,
    enrolled_at: readString(value.enrolled_at),
  };
}

function parseLearnerList(value: unknown, trainingId: string, page: number, pageSize: number): GroupChatLearnerListResponse {
  const source = unwrapData(value);
  const items = readCollection(value, ["items", "learners", "enrolments", "enrollments"]).map(parseLearner).filter((item): item is GroupChatLearner => item !== null);
  const maxMembers = readNumber(source.max_members) ?? DEFAULT_MAX_MEMBERS;
  return {
    training_id: readString(source.training_id) ?? trainingId,
    training_title: readString(source.training_title),
    items,
    pagination: readPagination(value, page, pageSize, items.length),
    eligible_total: readNumber(source.eligible_total),
    max_members: maxMembers > 0 ? maxMembers : DEFAULT_MAX_MEMBERS,
  };
}

function parseProvider(value: unknown): GroupChatProvider | null {
  if (!isRecord(value)) return null;
  const userId = readString(value.user_id ?? value.id);
  if (!userId) return null;
  return {
    user_id: userId,
    name: readString(value.name ?? value.display_name ?? value.full_name) ?? "Verified Provider",
    registration_number: readString(value.registration_number),
    is_training_instructor: readBoolean(value.is_training_instructor),
    is_me: readBoolean(value.is_me),
  };
}

function parseProviderList(value: unknown, trainingId: string, page: number, pageSize: number): GroupChatProviderListResponse {
  const source = unwrapData(value);
  const items = readCollection(value, ["items", "providers"]).map(parseProvider).filter((item): item is GroupChatProvider => item !== null);
  return {
    training_id: readString(source.training_id) ?? trainingId,
    instructor_name: readString(source.instructor_name),
    items,
    pagination: readPagination(value, page, pageSize, items.length),
  };
}

function parseLastMessage(value: unknown): { text: string | null; at: string | null } {
  if (typeof value === "string") return { text: readString(value), at: null };
  if (!isRecord(value)) return { text: null, at: null };
  const text = readString(value.text ?? value.content ?? value.body ?? value.preview ?? value.placeholder);
  if (text) return { text, at: readString(value.created_at ?? value.sent_at) };

  const messageType = readString(value.message_type ?? value.type)?.toLowerCase();
  const attachmentId = readString(value.attachment_id ?? value.file_id);
  if (attachmentId && (messageType === "image" || messageType === "document" || messageType === "audio" || messageType === "video")) {
    return { text: `${messageType.charAt(0).toUpperCase()}${messageType.slice(1)} attachment`, at: readString(value.created_at ?? value.sent_at) };
  }
  return { text: null, at: readString(value.created_at ?? value.sent_at) };
}

/** Normalizes the Group list summary fields used by My Groups previews. */
export function normalizeGroupChatSummary(value: unknown): GroupChatSummary | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id ?? value.group_id);
  if (!id) return null;
  const preview = parseLastMessage(value.last_message_preview);
  const lastMessage = parseLastMessage(value.last_message ?? value.latest_message);
  const lastMessageText = preview.text ?? lastMessage.text;
  const context = isRecord(value.context) ? value.context : {};
  const membershipStatus = readString(value.membership_status);
  const consentStatus = readString(value.consent_status);
  const historyAccess = readString(value.history_access);
  return {
    id,
    name: readString(value.name ?? value.title) ?? "Untitled group",
    description: readString(value.description),
    kind: readString(value.kind),
    context_type: readString(value.context_type),
    context_id: readString(value.context_id),
    context_name: readString(value.context_name ?? value.training_title ?? context.name ?? context.title),
    status: readString(value.status),
    created_at: readString(value.created_at),
    member_count: readNumber(value.member_count ?? value.members_count),
    max_members: readNumber(value.max_members ?? value.capacity),
    pending_invitation_count: readNumber(value.pending_invitation_count ?? value.pending_count),
    unread_count: readNumber(value.unread_count) ?? 0,
    last_message: lastMessageText,
    last_message_preview: lastMessageText,
    last_message_at: readString(value.last_message_at ?? value.latest_message_at) ?? preview.at ?? lastMessage.at,
    owner_name: readString(value.owner_name),
    owner_user_id: readString(value.owner_user_id),
    avatar_url: readString(value.avatar_url),
    admins_only_posting: readNullableBoolean(value.admins_only_posting),
    ...normalizeGroupChatPreferences(value),
    legal_hold: normalizeGroupChatLegalHoldState(value.legal_hold),
    visibility_notice: readString(value.visibility_notice),
    emergency_notice: readString(value.emergency_notice),
    my_role: readString(value.my_role ?? value.current_user_role),
    membership_status: membershipStatus === "active" || membershipStatus === "left" ? membershipStatus : null,
    consent_status: consentStatus === "granted" || consentStatus === "withdrawn" ? consentStatus : null,
    left_at: readString(value.left_at),
    withdrawn_at: readString(value.withdrawn_at),
    history_access: historyAccess === "member" || historyAccess === "read_only" || historyAccess === "none" ? historyAccess : null,
    history_visibility: value.history_visibility === "from_join_date" || value.history_visibility === "full_history" || value.history_visibility === "from_date" ? value.history_visibility : null,
    history_visible_from: readString(value.history_visible_from),
    has_pending_invitation: readNullableBoolean(value.has_pending_invitation),
    my_display_name: readString(value.my_display_name),
    permissions: normalizeGroupChatPermissions(value.permissions),
  };
}

function parseGroup(value: unknown): GroupChatSummary | null {
  return normalizeGroupChatSummary(value);
}

function parseGroupList(value: unknown, page: number, pageSize: number): GroupChatListResponse {
  const items = readCollection(value, ["items", "groups"]).map(parseGroup).filter((item): item is GroupChatSummary => item !== null);
  return { items, pagination: readPagination(value, page, pageSize, items.length) };
}

function parseMember(value: unknown): GroupChatMember | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id ?? value.member_id ?? value.user_id);
  if (!id) return null;
  const membershipStatus = readString(value.membership_status ?? value.status) ?? "active";
  const memberKind = readString(value.member_kind ?? value.kind);
  return {
    id,
    user_id: readString(value.user_id),
    name: getGroupChatMemberDisplayName(readString(value.name ?? value.display_name ?? value.full_name), membershipStatus, memberKind),
    role: readString(value.role ?? value.group_role) ?? "Member",
    member_kind: memberKind,
    membership_status: membershipStatus,
    joined_at: readString(value.joined_at ?? value.created_at),
    is_current_user: readBoolean(value.is_current_user ?? value.is_me),
    can_manage: readNullableBoolean(value.can_manage),
    ...normalizeGroupChatMemberEligibility(value),
    ...normalizeGroupChatMemberPostingMute(value),
  };
}

function parseMemberList(value: unknown, groupId: string, page: number, pageSize: number): GroupChatMemberListResponse {
  const source = unwrapData(value);
  const rawItems = readCollection(value, ["items", "members"]);
  const parsedItems = rawItems.map(parseMember);
  const items = parsedItems.filter((item): item is GroupChatMember => item !== null);
  const pending = readCollection(value, ["pending_invitations", "invitations"]).map(normalizeGroupChatInvitation).filter((item): item is GroupChatInvitation => item !== null);
  const malformed = !hasCollection(value, ["items", "members"]) || parsedItems.some((item) => item === null);
  return { group_id: readString(source.group_id) ?? groupId, items, pending_invitations: pending, pagination: readPagination(value, page, pageSize, items.length), malformed };
}

function parseInvitationList(value: unknown, page: number, pageSize: number): GroupChatInvitationListResponse {
  const items = readCollection(value, ["items", "invitations"]).map(normalizeGroupChatInvitation).filter((item): item is GroupChatInvitation => item !== null);
  return { items, pagination: readPagination(value, page, pageSize, items.length) };
}

function parseInvitationResult(value: unknown): GroupChatInvitationResult {
  const source = unwrapData(value);
  const invited = Array.isArray(source.invited) ? source.invited.filter((item): item is string => typeof item === "string" && Boolean(item.trim())) : [];
  const skipped = Array.isArray(source.skipped) ? source.skipped.filter((item): item is string => typeof item === "string" && Boolean(item.trim())) : [];
  return { invited, skipped };
}

function parseVerifiedProvider(value: unknown): GroupChatVerifiedProvider | null {
  if (!isRecord(value)) return null;
  const userId = readString(value.user_id ?? value.userId);
  if (!userId) return null;
  return {
    user_id: userId,
    display_name: readString(value.display_name ?? value.full_name ?? value.name),
    email: readString(value.email),
    verified_at: readString(value.verified_at ?? value.created_at),
  };
}

function parseVerifiedProviderList(value: unknown, page: number, pageSize: number): GroupChatVerifiedProviderListResponse {
  const items = readCollection(value, ["items", "providers", "verified_providers"])
    .map(parseVerifiedProvider)
    .filter((item): item is GroupChatVerifiedProvider => item !== null);
  return { items, pagination: readPagination(value, page, pageSize, items.length) };
}

function parseProviderVerificationCandidateList(value: unknown, page: number, pageSize: number): GroupChatProviderVerificationCandidateListResponse {
  const items = readCollection(value, ["items", "candidates"])
    .map(normalizeGroupChatProviderVerificationCandidate)
    .filter((item): item is NonNullable<typeof item> => item !== null);
  return { items, pagination: readPagination(value, page, pageSize, items.length) };
}

function parseGroupDetails(value: unknown): GroupChatDetails | null {
  const source = unwrapData(value);
  const nestedGroup = isRecord(source.group) ? source.group : null;
  const group = parseGroup(nestedGroup ? { ...nestedGroup, muted: source.muted ?? nestedGroup.muted, pinned: source.pinned ?? nestedGroup.pinned, is_archived: source.is_archived ?? nestedGroup.is_archived, legal_hold: source.legal_hold ?? nestedGroup.legal_hold } : source);
  if (!group) return null;
  const owner = parseMember(source.owner);
  const ownerName = resolveGroupChatOwnerName(group.owner_name, owner?.name);
  return { ...group, training_title: readString(source.training_title ?? source.context_name), owner: owner && ownerName ? { ...owner, name: ownerName } : owner };
}

function requireParsed<T>(value: T | null, message: string): T {
  if (!value) throw new GroupChatApiError(0, message);
  return value;
}

/** Loads Trainings visible to the authenticated Group Chat creator. */
export async function listGroupChatTrainings(params: GroupChatTrainingListParams = {}): Promise<GroupChatTrainingListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = makeParams(page, pageSize);
  if (params.q?.trim()) query.set("q", params.q.trim());
  if (params.status?.trim()) query.set("status", params.status.trim());
  return parseTrainingList(await request<unknown>("/trainings", query, { signal: params.signal }), page, pageSize);
}

/** Loads enrolled learner candidates for one Training without changing membership. */
export async function listGroupChatLearners(trainingId: string, params: GroupChatLearnerListParams = {}): Promise<GroupChatLearnerListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = makeParams(page, pageSize);
  if (params.q?.trim()) query.set("q", params.q.trim());
  if (params.eligibleOnly !== undefined) query.set("eligible_only", String(params.eligibleOnly));
  if (params.enrolmentStatus?.trim()) query.set("enrolment_status", params.enrolmentStatus.trim());
  if (params.notInGroup !== undefined) query.set("not_in_group", String(params.notInGroup));
  if (params.groupId?.trim()) query.set("group_id", params.groupId.trim());
  return parseLearnerList(await request<unknown>(`/trainings/${encodeURIComponent(trainingId)}/learners`, query, { signal: params.signal }), trainingId, page, pageSize);
}

/** Loads verified Providers eligible for Training invitation; ownership eligibility is read only from active Group members. */
export async function listGroupChatProviders(trainingId: string, params: GroupChatProviderListParams = {}): Promise<GroupChatProviderListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = new URLSearchParams();
  if (params.q?.trim()) query.set("q", params.q.trim());
  if (params.page !== undefined) appendCommonParams(query, page, pageSize);
  return parseProviderList(await request<unknown>(`/trainings/${encodeURIComponent(trainingId)}/providers`, query, { signal: params.signal }), trainingId, page, pageSize);
}

/** Loads the authenticated user's Group Chat list. */
export async function listGroupChatGroups(params: GroupChatListParams = {}): Promise<GroupChatListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = makeParams(page, pageSize);
  if (params.q?.trim()) query.set("q", params.q.trim());
  if (params.status?.trim()) query.set("status", params.status.trim());
  if (params.membership) query.set("membership", params.membership);
  if (params.contextType) query.set("context_type", params.contextType);
  if (params.contextType && params.contextId?.trim()) query.set("context_id", params.contextId.trim());
  if (params.kind) query.set("kind", params.kind);
  if (params.archived !== undefined) query.set("archived", String(params.archived));
  return parseGroupList(await request<unknown>("", query, { signal: params.signal }), page, pageSize);
}

/** Loads the distinct authorized Training/Event contexts used by My Groups filters. */
export async function listGroupChatContextOptions(params: GroupChatContextOptionsParams = {}): Promise<GroupChatContextOptionsResponse> {
  const query = new URLSearchParams();
  if (params.membership) query.set("membership", params.membership);
  if (params.archived !== undefined) query.set("archived", String(params.archived));
  const response = normalizeGroupChatContextOptions(await request<unknown>("/context-options", query, { signal: params.signal }));
  if (!response) throw new GroupChatApiError(502, "The Group Chat context filter response was invalid.");
  return response;
}

/** Loads Groups authorized for the authenticated Compliance actor. */
export async function listGroupChatComplianceGroups(signal?: AbortSignal): Promise<GroupChatListResponse> {
  return parseGroupList(await request<unknown>("/compliance/groups", new URLSearchParams(), { signal }), 1, 50);
}

/** Loads one Group Chat's server-provided details. */
export async function getGroupChat(groupId: string, signal?: AbortSignal): Promise<GroupChatDetails> {
  return requireParsed(parseGroupDetails(await request<unknown>(`/${encodeURIComponent(groupId)}`, new URLSearchParams(), { signal })), "The Group Chat details response was invalid.");
}

/** Places a Legal Hold through the documented Compliance endpoint after reason validation. */
export async function setGroupChatLegalHold(groupId: string, reason: string): Promise<void> {
  const operation = buildGroupChatLegalHoldRequest(groupId, "POST", reason);
  if (!operation || operation.method !== "POST") throw new GroupChatApiError(422, "A valid Group Chat identifier and a reason from 3 to 500 characters are required.");
  await request<unknown>(operation.path, new URLSearchParams(), { method: operation.method, body: operation.body, expectedStatus: 200 });
}

/** Lifts a Legal Hold through the documented bodyless Compliance endpoint. */
export async function clearGroupChatLegalHold(groupId: string): Promise<void> {
  const operation = buildGroupChatLegalHoldRequest(groupId, "DELETE");
  if (!operation || operation.method !== "DELETE") throw new GroupChatApiError(422, "A valid Group Chat identifier is required.");
  await request<unknown>(operation.path, new URLSearchParams(), { method: operation.method, expectedStatus: 200 });
}

/** Loads the read-only audit trail for a backend-authorized Group Chat. */
export async function listGroupChatAudit(groupId: string, params: GroupChatAuditListParams = {}): Promise<GroupChatAuditListResponse> {
  const normalizedGroupId = groupId.trim();
  const path = buildGroupChatAuditPath(normalizedGroupId);
  const query = buildGroupChatAuditQuery(params);
  if (!path || !isValidGroupChatUuid(normalizedGroupId) || !query) throw new GroupChatApiError(422, "A valid Group Chat and audit filters are required.");
  const parsed = normalizeGroupChatAuditList(await request<unknown>(path, query, { signal: params.signal }), normalizedGroupId);
  return requireParsed(parsed, "The Group Chat audit response was invalid.");
}

/** Retrieves one secure original message only after an explicit authorized review action. */
export async function getGroupChatOriginalMessage(groupId: string, messageId: string): Promise<GroupChatOriginalMessage> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  const path = buildGroupChatOriginalMessagePath(normalizedGroupId, normalizedMessageId);
  if (!path || !isValidGroupChatUuid(normalizedGroupId) || !isValidGroupChatUuid(normalizedMessageId)) throw new GroupChatApiError(422, "A valid Group Chat and message identifier are required.");
  const parsed = normalizeGroupChatOriginalMessage(await request<unknown>(path), normalizedMessageId);
  return requireParsed(parsed, "The secure original message response was invalid.");
}

/** Submits a Group Chat or message report using the authenticated member's access. */
export async function createGroupChatReport(groupId: string, payload: CreateGroupChatReportPayload): Promise<GroupChatReport> {
  const normalizedGroupId = groupId.trim();
  const reportPayload = buildGroupChatReportPayload(payload.message_id, payload.reason, payload.details ?? "");
  if (!normalizedGroupId || !reportPayload) throw new GroupChatApiError(422, "A Group Chat and non-empty report reason are required.");
  const response = normalizeGroupChatReport(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/reports`, new URLSearchParams(), { method: "POST", body: reportPayload }));
  return requireParsed(response, "The Group Chat report response was invalid.");
}

/** Loads only the authenticated member's own Group Chat reports. */
export async function listMyGroupChatReports(params: GroupChatMyReportListParams = {}): Promise<GroupChatMyReportListResponse> {
  const query = buildMyGroupChatReportsQuery(params);
  if (!query) throw new GroupChatApiError(422, "The submitted report filters are invalid.");
  const parsed = normalizeMyGroupChatReportList(await request<unknown>("/reports/me", query, { signal: params.signal }));
  return requireParsed(parsed, "The submitted reports response was invalid.");
}

/** Loads one authenticated member's own report without retrieving reported message content. */
export async function getMyGroupChatReport(reportId: string): Promise<GroupChatMyReport> {
  const normalizedReportId = reportId.trim();
  if (!isValidGroupChatUuid(normalizedReportId)) throw new GroupChatApiError(422, "A valid submitted report identifier is required.");
  const parsed = normalizeMyGroupChatReport(await request<unknown>(`/reports/me/${encodeURIComponent(normalizedReportId)}`));
  return requireParsed(parsed, "The submitted report response was invalid.");
}

/** Loads clinic-scoped Compliance reports using only the documented filters. */
export async function listGroupChatComplianceReports(params: GroupChatComplianceReportListParams = {}): Promise<GroupChatComplianceReportListResponse> {
  const query = buildGroupChatComplianceReportsQuery(params);
  if (!query) throw new GroupChatApiError(422, "The Compliance report filters are invalid.");
  const parsed = normalizeGroupChatComplianceReportList(await request<unknown>("/reports", query, { signal: params.signal }));
  return requireParsed(parsed, "The Compliance reports response was invalid.");
}

/** Updates one Compliance report after the backend validates the requested transition. */
export async function updateGroupChatComplianceReport(reportId: string, payload: UpdateGroupChatComplianceReportPayload): Promise<GroupChatComplianceReport> {
  const normalizedReportId = reportId.trim();
  const normalizedPayload = buildGroupChatComplianceReportUpdatePayload(payload.status, payload.note ?? "");
  if (!isValidGroupChatUuid(normalizedReportId) || !normalizedPayload) throw new GroupChatApiError(422, "A valid Compliance report and review status are required.");
  const parsed = normalizeGroupChatComplianceReport(await request<unknown>(`/reports/${encodeURIComponent(normalizedReportId)}`, new URLSearchParams(), { method: "PATCH", body: normalizedPayload }));
  return requireParsed(parsed, "The updated Compliance report response was invalid.");
}

/** Loads the clinic's configured Grievance Officer contact for the authenticated Group Chat member. */
export async function getGroupChatGrievanceOfficer(signal?: AbortSignal): Promise<GroupChatGrievanceOfficer> {
  const response = normalizeGroupChatGrievanceOfficer(await request<unknown>("/grievance-officer", new URLSearchParams(), { signal }));
  return requireParsed(response, "The Group Chat Grievance Officer response was invalid.");
}

/** Loads the backend-authorized reaction configuration for one Group Chat. */
export async function getGroupChatReactions(groupId: string, signal?: AbortSignal): Promise<GroupChatReactionSettings> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  const parsed = normalizeGroupChatReactionSettings(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/reactions`, new URLSearchParams(), { signal }));
  return requireParsed(parsed, "The Group Chat reaction settings response was invalid.");
}

/** Loads reaction identities only for an explicitly opened message-details view. */
export async function getGroupChatMessageReactionDetails(groupId: string, messageId: string, params: GroupChatReactionDetailsParams = {}): Promise<GroupChatReactionDetailsResponse> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 50;
  const emoji = params.emoji?.trim() ?? "";
  if (!isValidGroupChatUuid(normalizedGroupId) || !isValidGroupChatUuid(normalizedMessageId)) throw new GroupChatApiError(422, "A valid Group Chat and message are required.");
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200 || emoji.length > 16) throw new GroupChatApiError(422, "Reaction details pagination or emoji is invalid.");
  const query = new URLSearchParams();
  if (emoji) query.set("emoji", emoji);
  query.set("page", String(page));
  query.set("page_size", String(pageSize));
  const parsed = normalizeGroupChatReactionDetails(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/reactions`, query, { signal: params.signal }));
  return requireParsed(parsed, "The Group Chat reaction details response was invalid.");
}

/** Adds one backend-approved reaction; the generic mutation response is intentionally ignored. */
export async function addGroupChatMessageReaction(groupId: string, messageId: string, emoji: string): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  const payload = buildGroupChatReactionPayload(emoji);
  if (!normalizedGroupId || !normalizedMessageId || !payload) throw new GroupChatApiError(422, "A Group Chat, message, and valid reaction are required.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/reactions`, new URLSearchParams(), { method: "PUT", headers: { "Content-Type": "application/json" }, body: payload });
}

/** Removes one current-user reaction using the documented encoded emoji query parameter. */
export async function removeGroupChatMessageReaction(groupId: string, messageId: string, emoji: string): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  const query = buildGroupChatReactionQuery(emoji);
  if (!normalizedGroupId || !normalizedMessageId || !query) throw new GroupChatApiError(422, "A Group Chat, message, and valid reaction are required.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/reactions`, query, { method: "DELETE" });
}

/** Replaces only the authenticated user's reactions through serialized existing APIs. */
export async function replaceGroupChatMessageReaction(groupId: string, messageId: string, emoji: string, currentReactions: readonly string[]): Promise<void> {
  const operations = buildGroupChatReactionMutationPlan(emoji, currentReactions);
  if (operations.length === 0) throw new GroupChatApiError(422, "A valid reaction is required.");
  for (const operation of operations) {
    if (operation.kind === "remove") await removeGroupChatMessageReaction(groupId, messageId, operation.emoji);
    else await addGroupChatMessageReaction(groupId, messageId, operation.emoji);
  }
}

/** Loads the authorized pinned-message list for one Group Chat. */
export async function listGroupChatPinnedMessages(groupId: string, signal?: AbortSignal): Promise<GroupChatMessageHistoryResponse> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  const response = normalizeGroupChatPinnedMessageHistory(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/pinned`, new URLSearchParams(), { signal }));
  return requireParsed(response, "The pinned Group Chat message response was invalid.");
}

/** Pins one Group Chat message; the backend response is normalized when it contains a complete message. */
export async function pinGroupChatMessage(groupId: string, messageId: string): Promise<GroupChatMessage | null> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  if (!normalizedGroupId || !normalizedMessageId) throw new GroupChatApiError(422, "A Group Chat and message are required.");
  const response = await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/pin`, new URLSearchParams(), { method: "PUT" });
  return normalizeGroupChatMessageMutationResponse(response);
}

/** Unpins one Group Chat message; the backend response is normalized when it contains a complete message. */
export async function unpinGroupChatMessage(groupId: string, messageId: string): Promise<GroupChatMessage | null> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  if (!normalizedGroupId || !normalizedMessageId) throw new GroupChatApiError(422, "A Group Chat and message are required.");
  const response = await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/pin`, new URLSearchParams(), { method: "DELETE" });
  return normalizeGroupChatMessageMutationResponse(response);
}

/** Searches only the active Group Chat using the backend message-list contract. */
export async function searchGroupChatMessages(groupId: string, queryText: string, params: GroupChatSearchParams = {}): Promise<GroupChatMessageHistoryResponse> {
  const normalizedGroupId = groupId.trim();
  const query = buildGroupChatSearchQuery(queryText, params.limit ?? 50);
  if (!normalizedGroupId || !query) throw new GroupChatApiError(422, "A Group Chat and a search of at least 2 characters are required.");
  const response = normalizeGroupChatMessageHistory(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/search`, query, { signal: params.signal }));
  return requireParsed(response, "The Group Chat search response was invalid.");
}

/** Loads the confirmed Shared Files response through the authenticated Group Chat client. */
export async function listGroupChatFiles(groupId: string, params: GroupChatFilesListParams = {}): Promise<GroupChatSharedFilesResponse> {
  const normalizedGroupId = groupId.trim();
  const query = buildGroupChatFilesQuery(params.limit ?? 100);
  if (!normalizedGroupId || !query) throw new GroupChatApiError(422, "A Group Chat and valid files limit are required.");
  const response = normalizeGroupChatSharedFilesResponse(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/files`, query, { signal: params.signal }));
  return requireParsed(response, "The Shared Files response was invalid.");
}

/** Loads oldest-first Group Chat history using the documented cursor contract. */
export async function listGroupChatMessages(groupId: string, params: GroupChatMessageListParams = {}): Promise<GroupChatMessageHistoryResponse> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  const query = buildGroupChatMessageHistoryQuery(params.limit ?? 50, params.cursor ?? "");
  const response = normalizeGroupChatMessageHistory(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages`, query, { signal: params.signal }));
  return requireParsed(response, "The Group Chat message history response was invalid.");
}

/** Sends one Group Chat text message through the REST-only message endpoint. */
export async function sendGroupChatTextMessage(groupId: string, content: string, replyToId = ""): Promise<GroupChatMessage> {
  const normalizedGroupId = groupId.trim();
  const payload = buildGroupChatTextMessagePayload(content, replyToId);
  if (!normalizedGroupId || !payload) throw new GroupChatApiError(422, "A Group Chat and non-empty message are required.");
  const response = normalizeGroupChatMessage(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages`, new URLSearchParams(), { method: "POST", body: payload }));
  return requireParsed(response, "The Group Chat send response was invalid.");
}

/** Sends one Group Chat attachment message after the attachment upload succeeds. */
export async function sendGroupChatAttachmentMessage(groupId: string, attachmentType: GroupChatAttachmentType, attachmentId: string): Promise<GroupChatMessage> {
  const normalizedGroupId = groupId.trim();
  const payload = buildGroupChatAttachmentMessagePayload(attachmentType, attachmentId);
  if (!normalizedGroupId || !payload) throw new GroupChatApiError(422, "A Group Chat and attachment are required.");
  const response = normalizeGroupChatMessage(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages`, new URLSearchParams(), { method: "POST", body: payload }));
  return requireParsed(response, "The Group Chat attachment message response was invalid.");
}

/** Edits one Group Chat message and returns a complete backend message when supplied. */
export async function editGroupChatMessage(groupId: string, messageId: string, content: string): Promise<GroupChatMessage | null> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  const payload: EditGroupChatMessagePayload | null = buildEditGroupChatMessagePayload(content);
  if (!normalizedGroupId || !normalizedMessageId || !payload) throw new GroupChatApiError(422, "A Group Chat, message, and non-empty replacement are required.");
  const response = await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}`, new URLSearchParams(), { method: "PATCH", body: payload });
  return normalizeGroupChatMessageMutationResponse(response);
}

/** Retracts one Group Chat message and returns a complete backend message when supplied. */
export async function retractGroupChatMessage(groupId: string, messageId: string): Promise<GroupChatMessage | null> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  if (!normalizedGroupId || !normalizedMessageId) throw new GroupChatApiError(422, "A Group Chat and message are required.");
  const response = await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/retract`, new URLSearchParams(), { method: "POST" });
  return normalizeGroupChatMessageMutationResponse(response);
}

/** Hides one Group Chat message with the required audit reason. */
export async function hideGroupChatMessage(groupId: string, messageId: string, reason: string): Promise<GroupChatMessage | null> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  const payload: HideGroupChatMessagePayload | null = buildHideGroupChatMessagePayload(reason);
  if (!normalizedGroupId || !normalizedMessageId || !payload) throw new GroupChatApiError(422, "A Group Chat, message, and moderation reason are required.");
  const response = await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/messages/${encodeURIComponent(normalizedMessageId)}/hide`, new URLSearchParams(), { method: "POST", body: payload });
  return normalizeGroupChatMessageMutationResponse(response);
}

/** Marks the authenticated member's Group Chat messages as read. */
export async function markGroupChatRead(groupId: string): Promise<void> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/read`, new URLSearchParams(), { method: "POST" });
}

/** Loads read status for one Group Chat message on explicit user action. */
export async function getGroupChatMessageReadStatus(groupId: string, messageId: string, signal?: AbortSignal): Promise<GroupChatMessageReadStatus> {
  const normalizedGroupId = groupId.trim();
  const normalizedMessageId = messageId.trim();
  if (!normalizedGroupId || !normalizedMessageId) throw new GroupChatApiError(422, "A Group Chat and message are required.");
  const path = buildGroupChatMessageReadStatusPath(normalizedGroupId, normalizedMessageId);
  if (!path) throw new GroupChatApiError(422, "A Group Chat and message are required.");
  const response = normalizeGroupChatMessageReadStatus(await request<unknown>(path, new URLSearchParams(), { signal }));
  return requireParsed(response, "The Group Chat read-status response was invalid.");
}

/** Updates only the editable Group Chat identity fields. */
export async function updateGroupDetails(groupId: string, payload: UpdateGroupDetailsPayload): Promise<void> {
  await request<unknown>(`/${encodeURIComponent(groupId)}`, new URLSearchParams(), { method: "PATCH", body: buildUpdateGroupDetailsPayload(payload.name, payload.description, payload.avatar_url) });
}

/** Updates only the explicitly supplied Group Chat settings. */
export async function updateGroupSettings(groupId: string, payload: UpdateGroupSettingsPayload): Promise<void> {
  await request<unknown>(`/${encodeURIComponent(groupId)}/settings`, new URLSearchParams(), { method: "PATCH", body: buildUpdateGroupSettingsPayload(payload.admins_only_posting, payload.history_visibility, payload.history_visible_from, payload.reason) });
}

/** Updates personal Group preferences and returns the authoritative GroupResponse. */
export async function updateGroupPreferences(groupId: string, payload: UpdateGroupPreferencesPayload): Promise<GroupChatDetails> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  const response = await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/preferences`, new URLSearchParams(), { method: "PATCH", body: buildUpdateGroupPreferencesPayload(payload.muted, payload.pinned) });
  return requireParsed(parseGroupDetails(response), "The Group Chat preferences response was invalid.");
}

/** Leaves the authenticated member from a Group Chat without a request body. */
export async function leaveGroupChat(groupId: string): Promise<string> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  const response = normalizeGroupChatLeaveResponse(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/leave`, new URLSearchParams(), { method: "POST" }), normalizedGroupId);
  if (!response) throw new GroupChatApiError(0, "The Group Chat leave response was invalid.");
  return typeof response === "string" ? response : response.status;
}

/** Withdraws the authenticated member's Group Chat consent without a request body. */
export async function withdrawGroupChatConsent(groupId: string): Promise<string> {
  const normalizedGroupId = groupId.trim();
  if (!normalizedGroupId) throw new GroupChatApiError(422, "The Group Chat identifier is required.");
  const response = normalizeGroupChatConsentWithdrawalResponse(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/consent/withdraw`, new URLSearchParams(), { method: "POST" }), normalizedGroupId);
  if (!response) throw new GroupChatApiError(0, "The Group Chat consent withdrawal response was invalid.");
  return typeof response === "string" ? response : response.status;
}

/** Lists only the authenticated member's Group Chat consent records. */
export async function listMyGroupChatConsents(signal?: AbortSignal): Promise<GroupChatConsentListResponse> {
  return normalizeGroupChatConsentList(await request<unknown>("/consents/me", new URLSearchParams(), { signal }));
}

/** Lists only the authenticated member's personal Group Chat data requests. */
export async function listMyGroupChatDataRequests(signal?: AbortSignal): Promise<GroupChatDataRequest[]> {
  const response = normalizeGroupChatDataRequestList(await request<unknown>("/data-requests/me", new URLSearchParams(), { signal }));
  if (!response) throw new GroupChatApiError(0, "The Group Chat data request list response was invalid.");
  return response;
}

/** Creates one personal Group Chat data request using the confirmed payload contract. */
export async function createGroupChatDataRequest(payload: CreateGroupChatDataRequestPayload): Promise<GroupChatDataRequest> {
  const response = normalizeGroupChatDataRequestList([await request<unknown>("/data-requests", new URLSearchParams(), { method: "POST", body: buildCreateGroupChatDataRequestPayload(payload.conversation_id, payload.note), errorMessage: dataRequestErrorMessage })]);
  if (!response?.[0]) throw new GroupChatApiError(0, "The Group Chat data request response was invalid.");
  return response[0];
}

/** Downloads only the authenticated user's completed JSON export as a browser blob. */
export async function downloadGroupChatDataRequest(requestId: string): Promise<GroupChatDataRequestDownloadResponse> {
  const normalizedRequestId = requestId.trim();
  if (!isValidGroupChatUuid(normalizedRequestId)) throw new GroupChatApiError(422, "A valid data request identifier is required.");
  const response = await groupChatRequestResponse(buildGroupChatDataRequestDownloadPath(normalizedRequestId), { method: "GET" });
  if (!response.ok) throw new GroupChatApiError(response.status, await dataRequestErrorMessage(response));
  const rawContentType = response.headers.get("content-type") ?? "";
  const mimeType = rawContentType.split(";", 1)[0].trim().toLowerCase();
  if (mimeType !== "application/json") {
    await response.arrayBuffer().catch(() => new ArrayBuffer(0));
    throw new GroupChatApiError(502, "The data export service returned an invalid file response.");
  }
  const blob = await response.blob();
  if (blob.size === 0) throw new GroupChatApiError(502, "The data export service returned an empty file.");
  return {
    blob,
    fileName: getGroupChatDataRequestDownloadFileName(response.headers.get("content-disposition"), normalizedRequestId),
    mimeType,
    fileSize: blob.size,
  };
}

/** Retries a failed request without creating a second request ID or sending a request body. */
export async function retryGroupChatDataRequest(requestId: string): Promise<GroupChatDataRequest> {
  const normalizedRequestId = requestId.trim();
  if (!isValidGroupChatUuid(normalizedRequestId)) throw new GroupChatApiError(422, "A valid data request identifier is required.");
  const response = normalizeGroupChatDataRequestList([await request<unknown>(buildGroupChatDataRequestRetryPath(normalizedRequestId), new URLSearchParams(), { method: "POST", errorMessage: dataRequestErrorMessage })]);
  const updatedRequest = response?.[0];
  if (!updatedRequest || updatedRequest.id !== normalizedRequestId || updatedRequest.status !== "received" || updatedRequest.error_code !== null) {
    throw new GroupChatApiError(502, "The data request retry response was invalid.");
  }
  return updatedRequest;
}

/** Closes a Group Chat through the documented no-body action endpoint. */
export async function closeGroupChat(groupId: string): Promise<void> {
  await request<unknown>(`/${encodeURIComponent(groupId)}/close`, new URLSearchParams(), { method: "POST" });
}

/** Reopens a closed Group Chat with the backend-required reason. */
export async function reopenGroupChat(groupId: string, reason: string): Promise<void> {
  const payload: ReopenGroupPayload | null = buildReopenGroupPayload(reason);
  if (!payload) throw new GroupChatApiError(422, getGroupChatReopenReasonError(reason) ?? "A valid reopen reason is required.");
  await request<unknown>(`/${encodeURIComponent(groupId)}/reopen`, new URLSearchParams(), { method: "POST", body: payload });
}

/** Loads groups associated with one Training. */
export async function listTrainingGroupChats(trainingId: string, params: GroupChatListParams = {}): Promise<GroupChatListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = makeParams(page, pageSize);
  if (params.q?.trim()) query.set("q", params.q.trim());
  return parseGroupList(await request<unknown>(`/trainings/${encodeURIComponent(trainingId)}/groups`, query, { signal: params.signal }), page, pageSize);
}

/** Creates a real Training Group and returns the created group details. */
export async function createGroup(payload: CreateGroupPayload): Promise<GroupChatDetails> {
  return requireParsed(parseGroupDetails(await request<unknown>("", new URLSearchParams(), { method: "POST", body: payload })), "The Group Chat creation response was invalid.");
}

/** Loads members and pending invitations visible for one Group Chat. */
export async function listGroupChatMembers(groupId: string, params: GroupChatMemberListParams = {}): Promise<GroupChatMemberListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = makeParams(page, pageSize);
  if (params.q?.trim()) query.set("q", params.q.trim());
  const response = parseMemberList(await request<unknown>(`/${encodeURIComponent(groupId)}/members`, query, { signal: params.signal }), groupId, page, pageSize);
  if (response.malformed) throw new GroupChatApiError(502, "The Group Chat member response was malformed.", "malformed_member_response");
  return response;
}

/** Changes an active Group Chat member's role through the authenticated role endpoint. */
export async function changeGroupMemberRole(groupId: string, userId: string, role: GroupChatMemberRole, reason = ""): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const normalizedUserId = userId.trim();
  if (!normalizedGroupId || !normalizedUserId) throw new GroupChatApiError(422, "The Group Chat and member identifiers are required.");
  const payload: ChangeGroupMemberRolePayload | null = buildChangeGroupMemberRolePayload(role, reason);
  if (!payload) throw new GroupChatApiError(422, "A reason is required when removing an Admin role.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/members/${encodeURIComponent(normalizedUserId)}/role`, new URLSearchParams(), { method: "PATCH", body: payload });
}

/** Transfers ownership to an eligible Provider through the authenticated Group Chat API. */
export async function transferGroupOwnership(groupId: string, userId: string): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const payload: TransferGroupOwnershipPayload | null = buildTransferGroupOwnershipPayload(userId);
  if (!normalizedGroupId || !payload) throw new GroupChatApiError(422, "The Group Chat and new owner identifiers are required.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/transfer-ownership`, new URLSearchParams(), { method: "POST", body: payload });
}

/** Reassigns a Group Owner through the Compliance endpoint after strict client validation. */
export async function reassignGroupChatOwner(groupId: string, userId: string, reason: string): Promise<ReassignGroupOwnerResponse> {
  const normalizedGroupId = groupId.trim();
  const payload: ReassignGroupOwnerPayload | null = buildReassignGroupOwnerPayload(userId, reason);
  if (!isValidGroupChatUuid(normalizedGroupId) || !payload) throw new GroupChatApiError(422, "Select an eligible replacement owner and provide a reason from 3 to 255 characters.");
  const response = normalizeReassignGroupOwnerResponse(await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/reassign-owner`, new URLSearchParams(), { method: "POST", body: payload }), normalizedGroupId, payload.user_id);
  return requireParsed(response, "The Group Chat owner reassignment response was invalid.");
}

/** Removes an active member or cancels a pending invitation without sending a request body. */
export async function removeGroupMember(groupId: string, userId: string, reason = ""): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const normalizedUserId = userId.trim();
  if (!normalizedGroupId || !normalizedUserId) throw new GroupChatApiError(422, "The Group Chat and member identifiers are required.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/members/${encodeURIComponent(normalizedUserId)}`, buildGroupMemberRemovalQuery(reason), { method: "DELETE" });
}

/** Mutes an active Group Chat member's posting without guessing an expiry payload. */
export async function muteGroupMemberPosting(groupId: string, userId: string): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const normalizedUserId = userId.trim();
  if (!normalizedGroupId || !normalizedUserId) throw new GroupChatApiError(422, "The Group Chat and member identifiers are required.");
  const payload: GroupChatMemberPostingMutePayload = buildGroupChatMemberMutePayload();
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/members/${encodeURIComponent(normalizedUserId)}/mute-posting`, new URLSearchParams(), { method: "POST", body: payload });
}

/** Restores an active Group Chat member's posting access. */
export async function unmuteGroupMemberPosting(groupId: string, userId: string): Promise<void> {
  const normalizedGroupId = groupId.trim();
  const normalizedUserId = userId.trim();
  if (!normalizedGroupId || !normalizedUserId) throw new GroupChatApiError(422, "The Group Chat and member identifiers are required.");
  await request<unknown>(`/${encodeURIComponent(normalizedGroupId)}/members/${encodeURIComponent(normalizedUserId)}/mute-posting`, new URLSearchParams(), { method: "DELETE" });
}

/** Invites additional authorized members using the documented InviteMembers schema. */
export async function inviteGroupMembers(groupId: string, invitees: readonly GroupChatInvitee[]): Promise<GroupChatInvitationResult> {
  const payload: InviteMembersPayload = buildGroupMemberInvitePayload(invitees);
  if (payload.invitees.length === 0) throw new GroupChatApiError(422, "Select at least one valid member.");
  return parseInvitationResult(await request<unknown>(`/${encodeURIComponent(groupId)}/members`, new URLSearchParams(), { method: "POST", body: payload }));
}

/** Invites selected enrolled learners without automatically inviting future enrollments. */
export async function inviteEnrolledLearners(groupId: string, payload: InviteEnrolledLearnersPayload): Promise<GroupChatInvitationResult> {
  const userIds = payload.user_ids ? [...new Set(payload.user_ids.map((id) => id.trim()).filter(Boolean))] : undefined;
  if (userIds && userIds.length === 0) throw new GroupChatApiError(422, "Select at least one eligible learner.");
  return parseInvitationResult(await request<unknown>(`/${encodeURIComponent(groupId)}/members/invite-enrolled`, new URLSearchParams(), { method: "POST", body: { ...payload, user_ids: userIds } }));
}

/** Loads pending invitations for the authenticated recipient. */
export async function listGroupChatInvitations(params: GroupChatInvitationListParams = {}): Promise<GroupChatInvitationListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  return parseInvitationList(await request<unknown>("/invitations", makeParams(page, pageSize), { signal: params.signal }), page, pageSize);
}

/** Loads invitations sent by an authorized Group owner or admin. */
export async function listGroupChatSentInvitations(params: GroupChatSentInvitationListParams = {}): Promise<GroupChatSentInvitationListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const query = makeParams(page, pageSize);
  if (params.groupId?.trim()) query.set("group_id", params.groupId.trim());
  if (params.status) query.set("status", params.status);
  const response = normalizeGroupChatSentInvitationList(await request<unknown>("/invitations/sent", query, { signal: params.signal }));
  return requireParsed(response, "The sent Group Chat invitations response was invalid.");
}

/** Loads invitation details before the recipient accepts it. */
export async function getGroupChatInvitation(invitationId: string, signal?: AbortSignal): Promise<GroupChatInvitationDetails> {
  return requireParsed(normalizeGroupChatInvitationDetails(await request<unknown>(`/invitations/${encodeURIComponent(invitationId)}`, new URLSearchParams(), { signal })), "The invitation details response was invalid.");
}

/** Accepts an invitation only after the recipient explicitly provides consent. */
export async function acceptGroupChatInvitation(groupId: string, payload: AcceptGroupInvitationPayload): Promise<void> {
  await request<unknown>(`/${encodeURIComponent(groupId)}/accept`, new URLSearchParams(), { method: "POST", body: payload });
}

/** Declines an invitation after the recipient explicitly confirms the action. */
export async function declineGroupChatInvitation(groupId: string): Promise<void> {
  await request<unknown>(`/${encodeURIComponent(groupId)}/decline`, new URLSearchParams(), { method: "POST" });
}

/** Loads the tenant-scoped Group Chat Provider verification registry. */
export async function listVerifiedGroupChatProviders(params: GroupChatVerifiedProviderListParams = {}): Promise<GroupChatVerifiedProviderListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  return parseVerifiedProviderList(await request<unknown>("/verified-providers", makeParams(page, pageSize), { signal: params.signal }), page, pageSize);
}

/** Loads backend-authoritative verification candidates across all supported tenant roles. */
export async function listGroupChatProviderVerificationCandidates(params: GroupChatProviderVerificationCandidateListParams = {}): Promise<GroupChatProviderVerificationCandidateListResponse> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 50;
  return parseProviderVerificationCandidateList(
    await request<unknown>("/verified-providers/candidates", buildGroupChatProviderVerificationCandidateQuery(page, pageSize), { signal: params.signal }),
    page,
    pageSize,
  );
}

/** Registers one existing Provider for Group Chat after explicit administrator action. */
export async function registerVerifiedGroupChatProvider(input: RegisterGroupChatVerifiedProviderPayload): Promise<void> {
  const payload = buildVerifiedProviderPayload(input.user_id, input.registration_number, input.registration_council);
  if (!payload) throw new GroupChatApiError(422, "Select a Provider to verify.");
  await request<unknown>("/verified-providers", new URLSearchParams(), { method: "POST", body: payload });
}

/** Revokes one Provider's separate Group Chat verification. */
export async function revokeVerifiedGroupChatProvider(userId: string): Promise<void> {
  const normalizedUserId = userId.trim();
  if (!normalizedUserId) throw new GroupChatApiError(422, "The Provider identifier is required.");
  await request<unknown>(`/verified-providers/${encodeURIComponent(normalizedUserId)}`, new URLSearchParams(), { method: "DELETE" });
}
