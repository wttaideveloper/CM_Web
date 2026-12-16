import assert from "node:assert/strict";
import test from "node:test";
import { applyPreviewMemberAction, buildChangeGroupMemberRolePayload, buildCreateGroupPayload, buildEditGroupChatMessagePayload, buildGroupAvatarUploadFormData, buildGroupChatAttachmentMessagePayload, buildGroupChatAttachmentUploadFormData, buildGroupChatComplianceReportUpdatePayload, buildGroupChatComplianceReportsQuery, buildGroupChatMemberMutePayload, buildGroupChatMessageHistoryQuery, buildGroupChatFilesQuery, buildGroupChatMessageReadStatusPath, buildGroupChatReactionMutationPlan, buildGroupChatReactionPayload, buildGroupChatReactionQuery, buildGroupChatSearchQuery, buildGroupChatTextMessagePayload, buildHideGroupChatMessagePayload, buildGroupMemberRemovalQuery, buildReopenGroupPayload, buildTransferGroupOwnershipPayload, buildUpdateGroupDetailsPayload, buildUpdateGroupPreferencesPayload, buildUpdateGroupSettingsPayload, buildGroupChatRemovalNotice, canAccessGroupChatComplianceReports, canCreateEventGroup, canCloseGroupChat, canEditGroupChat, canEditGroupChatMessage, canHideGroupChatMessage, canPinGroupChatMessage, canReactToGroupChatMessage, canReplyToGroupChatMessage, canReopenGroupChat, canRetractGroupChatMessage, canSendGroupChatMessage, canShowGroupChatReadStatusIndicator, canUpdateGroupChatSettings, canViewGroupChatReadStatus, cleanupGroupChatDataRequestNoteTextarea, formatGroupChatAttachmentSummary, formatGroupChatDataRequestNoteCounter, formatGroupChatSharedFileSize, getGroupChatConsentRecordKey, getGroupChatConsentStatusLabel, getGroupChatEmergencyNoticeDisplay, getGroupChatMessageDisplayText, getGroupChatMemberDisplayName, getGroupChatMemberOwnershipAction, getGroupChatMemberPostingAction, getGroupChatMemberRemovalAction, getGroupChatMemberRoleActions, getGroupChatPersonalPreferenceIndicators, getGroupChatPostingRestrictionMessage, getGroupChatReadStatusMemberNames, getGroupChatReadStatusMembers, getGroupChatReadStatusTickState, getGroupChatReadSummaryTickState, getGroupChatReopenReasonError, getGroupChatReplyPreview, getGroupChatReplyReferencePreview, getGroupChatSafeMessagePreview, getGroupChatSearchViewState, getMemberManagementActions, isConfirmedGroupChatRemovalStatus, isGroupChatReactionSelected, isSupportedGroupAvatarFile, isValidGroupChatUuid, mergeGroupChatMessagePages, normalizeGroupAvatarUploadResponse, normalizeGroupChatAttachmentUploadResponse, normalizeGroupChatComplianceReport, normalizeGroupChatComplianceReportList, normalizeGroupChatConsentList, normalizeGroupChatConsentNotice, normalizeGroupChatConsentRecord, normalizeGroupChatConsentWithdrawalResponse, normalizeGroupChatLeaveResponse, normalizeGroupChatMemberPostingMute, normalizeGroupChatMessage, normalizeGroupChatMessageHistory, normalizeGroupChatMessageMutationResponse, normalizeGroupChatMessageReadStatus, normalizeGroupChatPermissions, normalizeGroupChatPinnedMessageHistory, normalizeGroupChatPreferences, normalizeGroupChatReactionCounts, normalizeGroupChatReactionSettings, normalizeGroupChatReplyReference, normalizeGroupChatSharedFilesResponse, normalizeGroupLearner, normalizeGroupProvider, orderGroupChatSummariesByPersonalPin, parseGroupChatAttachmentFileName, parseGroupChatMessageTimestamp, PREVIEW_GROUP_MEMBERS, resolveGroupAvatarDisplayUrl, resolveGroupChatAttachmentMetadata, resolveGroupChatAvatarUrl, shouldFetchGroupChatMessageReadStatus, shouldFetchGroupChatMessageReadStatusOnDemand, splitGroupChatMembers, GROUP_CHAT_CONSENT_NOTICE_COPY } from "./group-chat-models.ts";
import type { AuthRoles } from "@ihp/auth";
import { getGroupChatPostingRestrictionState } from "./group-chat-models.ts";
import { canChangeGroupChatHistoryVisibility, formatGroupChatHistoryLocalDateTime, getGroupChatHistoryVisibilityValidationError, isPrivacySafeGroupChatHistoryVisibilityChange, parseGroupChatHistoryLocalDateTime } from "./group-chat-models.ts";
import type { GroupChatMember, GroupChatMessage } from "./group-chat/group-chat.types";
import { groupChatReactionDetailsQueryKey, groupGroupChatReactionDetailsByEmoji, normalizeGroupChatReactionDetails } from "./group-chat-models.ts";
import { countGroupChatCharacters, GROUP_CHAT_DESCRIPTION_MAX_LENGTH, GROUP_CHAT_NAME_MAX_LENGTH, validateGroupChatDetails } from "./group-chat-models.ts";
import { getGroupChatLeaveAction } from "./group-chat-models.ts";
import { canReadGroupChatPrivateHistory, getGroupChatMembershipStatusLabel, isGroupChatConsentWithdrawnWithoutHistory, isGroupChatReadOnly, shouldTreatGroupChatMembershipDenialAsRemoval } from "./group-chat-models.ts";
import { canDisplayGroupChatHistory, shouldFetchGroupChatMemberOnlyResources } from "./group-chat-models.ts";
import { normalizeGroupChatDataRequestList } from "./group-chat-models.ts";
import { buildCreateGroupChatDataRequestPayload } from "./group-chat-models.ts";
import { buildGroupChatLegalHoldPayload, buildGroupChatLegalHoldPath, buildGroupChatLegalHoldRequest, canManageGroupChatLegalHold, normalizeGroupChatLegalHoldState, shouldShowGroupChatLegalHoldNotice } from "./group-chat-models.ts";
import { formatGroupChatDetailsUpdateMessage, getGroupChatDetailsChangedFields } from "./group-chat-models.ts";
import { GROUP_CHAT_AUDIT_GROUP_UPDATED_FALLBACK } from "./group-chat-models.ts";
import { canSubmitGroupChatDataRequest, GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH, isGroupChatDataRequestNoteTooLongError, mergeGroupChatDataRequestsForDisplay } from "./group-chat-models.ts";
import { canDownloadGroupChatDataRequest, canRetryGroupChatDataRequest, getGroupChatDataRequestDownloadFileName, getGroupChatDataRequestExpiry, hasPendingGroupChatDataRequests } from "./group-chat-models.ts";
import { buildGroupChatDataRequestDownloadPath, buildGroupChatDataRequestRetryPath } from "./group-chat-models.ts";
import type { GroupChatDataRequest } from "./group-chat/group-chat.types";
import { buildGroupChatReportPayload, canReportGroupChatMessage, GROUP_CHAT_REPORT_REASONS, normalizeGroupChatGrievanceOfficer, normalizeGroupChatReport } from "./group-chat-models.ts";

test("confirmed Group removal status and notification stay distinct from temporary errors", () => {
  assert.equal(isConfirmedGroupChatRemovalStatus(403), true);
  assert.equal(isConfirmedGroupChatRemovalStatus(404), true);
  assert.equal(isConfirmedGroupChatRemovalStatus(0), false);
  assert.equal(isConfirmedGroupChatRemovalStatus(500), false);
  assert.equal(buildGroupChatRemovalNotice("socket check 1"), "You have been removed from socket check 1.");
  assert.equal(buildGroupChatRemovalNotice(" "), "You have been removed from this Group Chat.");
});

test("live membership states preserve historical labels and private-history boundaries", () => {
  const active = { membership_status: "active" as const, consent_status: "granted" as const, history_access: "member" as const };
  const left = { membership_status: "left" as const, consent_status: "granted" as const, history_access: "read_only" as const };
  const withdrawn = { membership_status: "left" as const, consent_status: "withdrawn" as const, history_access: "none" as const };
  assert.equal(getGroupChatMembershipStatusLabel(active), null);
  assert.equal(getGroupChatMembershipStatusLabel(left), "Left");
  assert.equal(getGroupChatMembershipStatusLabel(withdrawn), "Consent Withdrawn");
  assert.equal(isGroupChatReadOnly(active), false);
  assert.equal(isGroupChatReadOnly(left), true);
  assert.equal(canReadGroupChatPrivateHistory(active), true);
  assert.equal(canReadGroupChatPrivateHistory(left), true);
  assert.equal(canReadGroupChatPrivateHistory(withdrawn), false);
});

test("left-member reaction and pinned requests stay disabled and cached history is not presented", () => {
  assert.equal(shouldFetchGroupChatMemberOnlyResources("group-1", false), true);
  assert.equal(shouldFetchGroupChatMemberOnlyResources("group-1", true), false);
  assert.equal(shouldFetchGroupChatMemberOnlyResources(" ", false), false);
  assert.equal(canDisplayGroupChatHistory({ readOnly: true, isFetchedAfterMount: false, isSuccess: true, isFetching: true }), false);
  assert.equal(canDisplayGroupChatHistory({ readOnly: true, isFetchedAfterMount: true, isSuccess: false, isFetching: false }), false);
  assert.equal(canDisplayGroupChatHistory({ readOnly: true, isFetchedAfterMount: true, isSuccess: true, isFetching: false }), true);
  assert.equal(canDisplayGroupChatHistory({ readOnly: false, isFetchedAfterMount: false, isSuccess: false, isFetching: true }), true);
});

test("withdrawn Group list state is sufficient for the informational access panel", () => {
  assert.equal(isGroupChatConsentWithdrawnWithoutHistory({ consent_status: "withdrawn", history_access: "none" }), true);
  assert.equal(isGroupChatConsentWithdrawnWithoutHistory({ consent_status: "withdrawn", history_access: "read_only" }), false);
  assert.equal(isGroupChatConsentWithdrawnWithoutHistory({ consent_status: "granted", history_access: "read_only" }), false);
});

test("historical Groups are not removed when membership revalidation receives a forbidden response", () => {
  assert.equal(shouldTreatGroupChatMembershipDenialAsRemoval({ membership_status: "active", consent_status: "granted" }, 403), true);
  assert.equal(shouldTreatGroupChatMembershipDenialAsRemoval({ membership_status: "left", consent_status: "granted" }, 403), false);
  assert.equal(shouldTreatGroupChatMembershipDenialAsRemoval({ membership_status: "left", consent_status: "withdrawn" }, 404), false);
});

test("builds the documented Group Chat avatar multipart fields", () => {
  const file = new File(["image"], "group.png", { type: "image/png" });
  const formData = buildGroupAvatarUploadFormData(file);
  assert.equal(formData.get("file"), file);
  assert.equal(formData.get("folder"), "group-avatars");
});

test("keeps avatar optional and normalizes uploaded avatar URLs", () => {
  const base = { name: "Group", contextId: "training-1", description: "", userIds: [], adminsOnlyPosting: true };
  assert.equal(buildCreateGroupPayload(base).avatar_url, undefined);
  assert.equal(buildCreateGroupPayload({ ...base, avatarUrl: " " }).avatar_url, undefined);
  assert.equal(buildCreateGroupPayload({ ...base, avatarUrl: " https://cdn.test/group.png " }).avatar_url, "https://cdn.test/group.png");
  assert.deepEqual(buildUpdateGroupDetailsPayload("Group", "Description", " https://cdn.test/group.png "), { name: "Group", description: "Description", avatar_url: "https://cdn.test/group.png" });
  assert.deepEqual(normalizeGroupAvatarUploadResponse({ url: " https://cdn.test/group.png " }), { url: "https://cdn.test/group.png" });
  assert.deepEqual(normalizeGroupAvatarUploadResponse({ data: { url: "https://cdn.test/group.png" } }), { url: "https://cdn.test/group.png" });
  assert.equal(normalizeGroupAvatarUploadResponse({ data: {} }), null);
});

test("prefers the selected local avatar preview and falls back to initials when absent", () => {
  assert.equal(resolveGroupAvatarDisplayUrl(" blob:group-preview ", "https://cdn.test/current.png"), "blob:group-preview");
  assert.equal(resolveGroupAvatarDisplayUrl(null, "/api/v1/uploads/group-avatars/current.webp"), "/api/v1/uploads/group-avatars/current.webp");
  assert.equal(resolveGroupAvatarDisplayUrl(" ", "https://cdn.test/current.png"), "https://cdn.test/current.png");
  assert.equal(resolveGroupAvatarDisplayUrl(null), null);
});

test("resolves backend-relative avatars through the Enterprise gateway", () => {
  const backendRelativeUrl = "/api/v1/uploads/group-avatars/group.webp";
  assert.equal(
    resolveGroupChatAvatarUrl(backendRelativeUrl, { chatApiBaseUrl: "/api/chat", gatewayMode: true }),
    "/api/chat/uploads/group-avatars/group.webp",
  );
});

test("resolves backend-relative avatars against the Shell direct Chat origin", () => {
  assert.equal(
    resolveGroupChatAvatarUrl("/api/v1/uploads/group-avatars/group.webp", { chatApiBaseUrl: "https://chat.wisdomtooth.tech/api/v1", gatewayMode: false }),
    "https://chat.wisdomtooth.tech/api/v1/uploads/group-avatars/group.webp",
  );
});

test("preserves supported avatar URLs and rejects unsupported values", () => {
  assert.equal(resolveGroupChatAvatarUrl("https://cdn.test/group.webp"), "https://cdn.test/group.webp");
  assert.equal(resolveGroupChatAvatarUrl("blob:group-preview"), "blob:group-preview");
  assert.equal(resolveGroupChatAvatarUrl(null), null);
  assert.equal(resolveGroupChatAvatarUrl("  "), null);
  assert.equal(resolveGroupChatAvatarUrl("javascript:alert(1)"), null);
  assert.equal(resolveGroupChatAvatarUrl("data:image/png;base64,unsafe"), null);
  assert.equal(resolveGroupChatAvatarUrl("/other/path/group.webp", { chatApiBaseUrl: "/api/chat", gatewayMode: true }), null);
});

test("accepts image avatars without inventing a size restriction", () => {
  assert.equal(isSupportedGroupAvatarFile(new File(["image"], "group.png", { type: "image/png" })), true);
  assert.equal(isSupportedGroupAvatarFile(new File(["text"], "notes.txt", { type: "text/plain" })), false);
});

test("builds the existing attachment upload contract for a Group conversation", () => {
  const file = new File(["image"], "photo.png", { type: "image/png" });
  const formData = buildGroupChatAttachmentUploadFormData(" group-1 ", file, "image");
  assert.ok(formData);
  assert.equal(formData.get("conversation_id"), "group-1");
  assert.equal(formData.get("file"), file);
  assert.equal(formData.get("attachment_type"), "image");
  assert.equal(buildGroupChatAttachmentUploadFormData("", file, "image"), null);
});

test("builds audio uploads with explicit audio attachment type and audio message body", () => {
  const file = new File([new Blob(["audio"], { type: "audio/webm;codecs=opus" })], "voice.webm", { type: "audio/webm;codecs=opus" });
  const formData = buildGroupChatAttachmentUploadFormData("group-a", file, "audio");
  assert.ok(formData);
  assert.equal(formData.get("conversation_id"), "group-a");
  assert.equal(formData.get("file"), file);
  assert.equal(formData.get("attachment_type"), "audio");
  assert.deepEqual(buildGroupChatAttachmentMessagePayload("audio", "uploaded-audio-id"), { message_type: "audio", attachment_id: "uploaded-audio-id" });
});

test("normalizes the Direct Chat attachment response fields and builds the Group message body", () => {
  const attachment = normalizeGroupChatAttachmentUploadResponse({ data: { attachment_id: "attachment-1", filename: "report.pdf", attachment_type: "document", download_url: "/attachments/attachment-1", file_size: 42, mime_type: "application/pdf" } }, "document", "fallback.pdf");
  assert.deepEqual(attachment, { id: "attachment-1", file_name: "report.pdf", attachment_type: "document", download_url: "/attachments/attachment-1", file_size: 42, mime_type: "application/pdf" });
  assert.deepEqual(buildGroupChatAttachmentMessagePayload("image", " attachment-2 "), { message_type: "image", attachment_id: "attachment-2" });
  assert.equal(buildGroupChatAttachmentMessagePayload("image", " "), null);
  assert.equal(normalizeGroupChatAttachmentUploadResponse({ data: {} }, "image", "photo.png"), null);
});

test("uses only the explicit backend close permission", () => {
  assert.equal(canCloseGroupChat({ status: "open", permissions: { can_close: true } }), true);
  assert.equal(canCloseGroupChat({ status: "open", permissions: { can_close: null } }), false);
});

test("missing and false backend permissions deny controls", () => {
  assert.equal(canEditGroupChat({ status: "open", permissions: { can_edit_group: null } }), false);
  assert.equal(canUpdateGroupChatSettings({ status: "open", permissions: { can_change_settings: null } }), false);
  assert.equal(canCloseGroupChat({ status: "open", permissions: { can_close: false } }), false);
});

test("normalizes the confirmed backend permission names", () => {
  const permissions = normalizeGroupChatPermissions({ can_post: true, can_edit_group: true, can_change_settings: false, can_invite: true, can_reopen: true, can_withdraw_consent: true });
  assert.equal(permissions.can_post, true);
  assert.equal(permissions.can_edit_group, true);
  assert.equal(permissions.can_change_settings, false);
  assert.equal(permissions.can_invite, true);
  assert.equal(permissions.can_reopen, true);
  assert.equal(permissions.can_withdraw_consent, true);
  assert.equal(permissions.can_close, null);
  assert.equal(normalizeGroupChatPermissions({}).can_withdraw_consent, null);
});

test("closed groups are read-only and reopen requires explicit permission", () => {
  assert.equal(canCloseGroupChat({ status: "closed", permissions: { can_close: true } }), false);
  assert.equal(canEditGroupChat({ status: "closed", permissions: { can_edit_group: true } }), false);
  assert.equal(canUpdateGroupChatSettings({ status: "closed", permissions: { can_change_settings: true } }), false);
  assert.equal(canReopenGroupChat({ status: "closed", permissions: { can_reopen: true } }), true);
  assert.equal(canReopenGroupChat({ status: "closed", permissions: { can_reopen: false } }), false);
});

test("open-group controls follow backend permissions instead of role", () => {
  const group = { status: "open" };
  assert.equal(canEditGroupChat({ ...group, permissions: { can_edit_group: true } }), true);
  assert.equal(canUpdateGroupChatSettings({ ...group, permissions: { can_change_settings: true } }), true);
});

test("reopen reason validation and payload are backend-compatible", () => {
  assert.equal(getGroupChatReopenReasonError(""), "A reason is required to reopen this group.");
  assert.equal(getGroupChatReopenReasonError("no"), "The reopen reason must be at least 3 characters.");
  assert.equal(getGroupChatReopenReasonError("x".repeat(256)), "The reopen reason must be 255 characters or fewer.");
  assert.deepEqual(buildReopenGroupPayload("  Reopen for the next cohort  "), { reason: "Reopen for the next cohort" });
  assert.equal(buildReopenGroupPayload("  "), null);
});

test("normalizes enrolled learners and preserves eligibility", () => {
  const learner = normalizeGroupLearner({ id: "learner-1", participant_name: "Learner One", participant_email: "one@example.test", status: "approved" }, 0);
  assert.deepEqual(learner, { id: "learner-1", name: "Learner One", email: "one@example.test", status: "approved", eligible: true });
});

test("does not mark cancelled enrolments eligible", () => {
  const learner = normalizeGroupLearner({ id: "learner-2", name: "Learner Two", status: "cancelled" }, 1);
  assert.equal(learner?.eligible, false);
});

test("only tenant members with provider roles become provider candidates", () => {
  const provider = normalizeGroupProvider({ id: "membership-1", userId: "user-1", email: "provider@example.test", fullName: "Provider One", role: "Provider", roleName: "Provider", status: "active", roleSlug: "provider" });
  const nonProvider = normalizeGroupProvider({ id: "membership-2", userId: "user-2", email: "admin@example.test", fullName: "Admin One", role: "Admin", roleName: "Admin", status: "active", roleSlug: "admin" });
  assert.equal(provider?.id, "user-1");
  assert.equal(nonProvider, null);
});

test("owner can promote only the explicitly verified provider preview", () => {
  const verifiedProvider = PREVIEW_GROUP_MEMBERS.find((member) => member.id === "preview-verified-provider");
  const unverifiedProvider = PREVIEW_GROUP_MEMBERS.find((member) => member.id === "preview-provider");
  assert.deepEqual(getMemberManagementActions("Owner", verifiedProvider!), ["make-admin", "remove-member"]);
  assert.deepEqual(getMemberManagementActions("Owner", unverifiedProvider!), ["remove-member"]);
});

test("owner and admin permissions do not change owner permissions", () => {
  const owner = PREVIEW_GROUP_MEMBERS.find((member) => member.role === "Owner")!;
  assert.deepEqual(getMemberManagementActions("Owner", owner), []);
  assert.deepEqual(getMemberManagementActions("Admin", owner), []);
});

test("regular members cannot manage members", () => {
  const learner = PREVIEW_GROUP_MEMBERS.find((member) => member.kind === "learner")!;
  assert.deepEqual(getMemberManagementActions("Member", learner), []);
});

test("mock promotion and demotion update only local membership state", () => {
  const promoted = applyPreviewMemberAction(PREVIEW_GROUP_MEMBERS, "preview-verified-provider", "make-admin");
  assert.equal(promoted.find((member) => member.id === "preview-verified-provider")?.role, "Admin");

  const demoted = applyPreviewMemberAction(promoted, "preview-verified-provider", "remove-admin");
  assert.equal(demoted.find((member) => member.id === "preview-verified-provider")?.role, "Member");

  const removed = applyPreviewMemberAction(demoted, "preview-learner-one", "remove-member");
  assert.equal(removed.some((member) => member.id === "preview-learner-one"), false);
});

test("splits active and invited members without exposing pending user IDs", () => {
  const members: GroupChatMember[] = [
    { id: "owner", user_id: "owner-user", name: "Owner", role: "owner", member_kind: "provider", membership_status: "active", joined_at: null, is_current_user: true, can_manage: true, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: false, posting_muted_until: null },
    { id: "learner-1", user_id: "learner-user-1", name: "Invited learner", role: "member", member_kind: "patient", membership_status: "invited", joined_at: null, is_current_user: false, can_manage: false, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: null, posting_muted_until: null },
    { id: "provider-1", user_id: "provider-user-1", name: "Invited Provider", role: "member", member_kind: "provider", membership_status: "invited", joined_at: null, is_current_user: false, can_manage: false, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: null, posting_muted_until: null },
  ];
  const result = splitGroupChatMembers(members);
  assert.equal(result.active.length, 1);
  assert.equal(result.pending.length, 2);
  assert.deepEqual(result.pending.map((member) => member.name), ["Invited learner", "Invited Provider"]);
});

test("classifies pending and removes removed or unknown records from Active Members", () => {
  const base: GroupChatMember = { id: "member", user_id: "user", name: "Member", role: "member", member_kind: "patient", membership_status: "active", joined_at: null, is_current_user: false, can_manage: null, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: false, posting_muted_until: null };
  const result = splitGroupChatMembers([
    base,
    { ...base, id: "pending", membership_status: "pending" },
    { ...base, id: "removed", membership_status: "removed" },
    { ...base, id: "unknown", membership_status: "left" },
  ]);
  assert.deepEqual(result.active.map((member) => member.id), ["member"]);
  assert.deepEqual(result.pending.map((member) => member.id), ["pending"]);
  assert.deepEqual(result.excluded.map((member) => member.id), ["removed", "unknown"]);
});

test("promotion uses backend can_be_admin and demotion uses actor permission", () => {
  const permissions = { can_make_admin: true, can_remove_admin: true } as const;
  const provider: GroupChatMember = { id: "provider", user_id: "provider-user", name: "Provider", role: "member", member_kind: "provider", membership_status: "active", joined_at: null, is_current_user: false, can_manage: null, is_verified_provider: true, can_be_admin: true, can_receive_ownership: true, posting_muted: false, posting_muted_until: null };
  const admin: GroupChatMember = { ...provider, id: "admin", user_id: "admin-user", role: "admin" };
  const learner: GroupChatMember = { ...provider, id: "learner", user_id: "learner-user", member_kind: "patient", can_be_admin: false };
  const owner: GroupChatMember = { ...provider, id: "owner", user_id: "owner-user", role: "owner" };
  assert.deepEqual(getGroupChatMemberRoleActions(provider, permissions, [provider], "owner-user"), ["make-admin"]);
  assert.deepEqual(getGroupChatMemberRoleActions(admin, permissions, [admin], "owner-user"), ["remove-admin"]);
  assert.deepEqual(getGroupChatMemberRoleActions(learner, permissions, [learner], "owner-user"), []);
  assert.deepEqual(getGroupChatMemberRoleActions(owner, permissions, [owner], "owner-user"), []);
  assert.deepEqual(getGroupChatMemberRoleActions({ ...provider, can_manage: false }, permissions, [provider], "owner-user"), []);
});

test("promotion respects the three-admin limit and backend permissions", () => {
  const provider: GroupChatMember = { id: "provider", user_id: "provider-user", name: "Provider", role: "member", member_kind: "provider", membership_status: "active", joined_at: null, is_current_user: false, can_manage: true, is_verified_provider: true, can_be_admin: true, can_receive_ownership: true, posting_muted: false, posting_muted_until: null };
  const admins: GroupChatMember[] = [1, 2, 3].map((id) => ({ ...provider, id: `admin-${id}`, user_id: `admin-user-${id}`, role: "admin" }));
  assert.deepEqual(getGroupChatMemberRoleActions(provider, { can_make_admin: true, can_remove_admin: true }, admins, null), []);
  assert.deepEqual(getGroupChatMemberRoleActions(provider, { can_make_admin: null, can_remove_admin: true }, [], null), []);
});

test("ownership transfer is limited to an active verified Provider in an open group", () => {
  const provider: GroupChatMember = { id: "provider", user_id: "provider-user", name: "Provider", role: "member", member_kind: "provider", membership_status: "active", joined_at: null, is_current_user: false, can_manage: null, is_verified_provider: true, can_be_admin: true, can_receive_ownership: true, posting_muted: false, posting_muted_until: null };
  const permissions = { can_transfer_ownership: true } as const;
  assert.equal(getGroupChatMemberOwnershipAction(provider, permissions, "owner-user", "open"), "transfer-ownership");
  assert.equal(getGroupChatMemberOwnershipAction(provider, { can_transfer_ownership: false }, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction(provider, permissions, "owner-user", "closed"), null);
  assert.equal(getGroupChatMemberOwnershipAction(provider, permissions, "owner-user", null), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, can_receive_ownership: false }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, membership_status: "invited" }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, membership_status: "removed" }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, can_receive_ownership: null }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, user_id: "owner-user", role: "owner" }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, user_id: null }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction({ ...provider, is_verified_provider: false }, permissions, "owner-user", "open"), null);
  assert.equal(getGroupChatMemberOwnershipAction(provider, permissions, "owner-user", "open", "member"), null);
});

test("ownership transfer payload trims and requires the target user ID", () => {
  assert.deepEqual(buildTransferGroupOwnershipPayload(" provider-user "), { user_id: "provider-user" });
  assert.equal(buildTransferGroupOwnershipPayload("   "), null);
});

test("builds exact promotion and demotion role payloads", () => {
  assert.deepEqual(buildChangeGroupMemberRolePayload("admin"), { role: "admin" });
  assert.deepEqual(buildChangeGroupMemberRolePayload("member", "  compliance review  "), { role: "member", reason: "compliance review" });
  assert.equal(buildChangeGroupMemberRolePayload("member", "   "), null);
});

test("allows owners to remove eligible active members and cancel their pending invitations", () => {
  const member: GroupChatMember = { id: "member", user_id: "member-user", name: "Member", role: "member", member_kind: "patient", membership_status: "active", joined_at: null, is_current_user: false, can_manage: null, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: false, posting_muted_until: null };
  const pending = { ...member, id: "pending", role: "invited", membership_status: "pending", can_manage: false } satisfies GroupChatMember;
  const permissions = { can_remove_members: true } as const;
  assert.equal(getGroupChatMemberRemovalAction(member, permissions, "owner-user"), "remove-member");
  assert.equal(getGroupChatMemberRemovalAction(pending, permissions, "owner-user"), "cancel-invitation");
});

test("hides removal and cancellation for owners, current users, admins, and unmanaged members", () => {
  const base: GroupChatMember = { id: "member", user_id: "member-user", name: "Member", role: "member", member_kind: "provider", membership_status: "active", joined_at: null, is_current_user: false, can_manage: null, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: false, posting_muted_until: null };
  const permissions = { can_remove_members: true } as const;
  assert.equal(getGroupChatMemberRemovalAction({ ...base, role: "owner" }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberRemovalAction({ ...base, is_current_user: true }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberRemovalAction({ ...base, role: "admin" }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberRemovalAction({ ...base, can_manage: false }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberRemovalAction({ ...base, user_id: null }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberRemovalAction(base, { can_remove_members: false }, "owner-user"), null);
  assert.equal(getGroupChatMemberRemovalAction(base, { can_remove_members: null }, "owner-user"), null);
});

test("encodes an optional member-removal reason without sending a body", () => {
  assert.equal(buildGroupMemberRemovalQuery("  compliance & safety review  ").toString(), "reason=compliance+%26+safety+review");
  assert.equal(buildGroupMemberRemovalQuery("   ").toString(), "");
});

test("normalizes confirmed member posting-mute fields and preserves unknown state", () => {
  assert.deepEqual(normalizeGroupChatMemberPostingMute({ posting_muted: true, posting_muted_until: " 2030-01-02T03:04:05Z " }), { posting_muted: true, posting_muted_until: "2030-01-02T03:04:05Z" });
  assert.deepEqual(normalizeGroupChatMemberPostingMute({ posting_muted: false, posting_muted_until: null }), { posting_muted: false, posting_muted_until: null });
  assert.deepEqual(normalizeGroupChatMemberPostingMute({}), { posting_muted: null, posting_muted_until: null });
  assert.deepEqual(normalizeGroupChatMemberPostingMute({ posting_muted: "false", posting_muted_until: 123 }), { posting_muted: null, posting_muted_until: null });
});

test("builds the required empty JSON body for basic mute", () => {
  assert.deepEqual(buildGroupChatMemberMutePayload(), {});
});

test("shows mute and unmute only for eligible active members with known state", () => {
  const permissions = { can_mute_members: true } as const;
  const member: GroupChatMember = { id: "member", user_id: "member-user", name: "Member", role: "member", member_kind: "patient", membership_status: "active", joined_at: null, is_current_user: false, can_manage: null, is_verified_provider: null, can_be_admin: null, can_receive_ownership: null, posting_muted: false, posting_muted_until: null };
  assert.equal(getGroupChatMemberPostingAction(member, permissions, "owner-user"), "mute-posting");
  assert.equal(getGroupChatMemberPostingAction({ ...member, posting_muted: true }, permissions, "owner-user"), "unmute-posting");
  assert.equal(getGroupChatMemberPostingAction({ ...member, posting_muted: null }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction({ ...member, posting_muted: undefined } as unknown as GroupChatMember, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction({ ...member, role: "owner" }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction({ ...member, is_current_user: true }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction({ ...member, membership_status: "pending" }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction({ ...member, membership_status: "removed" }, permissions, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction(member, { can_mute_members: false }, "owner-user"), null);
  assert.equal(getGroupChatMemberPostingAction(member, { can_mute_members: null }, "owner-user"), null);
});

test("uses privacy-safe names for null pending invitees", () => {
  assert.equal(getGroupChatMemberDisplayName(null, "invited", "patient"), "Invited learner");
  assert.equal(getGroupChatMemberDisplayName(null, "pending", "patient"), "Invited learner");
  assert.equal(getGroupChatMemberDisplayName("  ", "invited", "provider"), "Invited Provider");
  assert.equal(getGroupChatMemberDisplayName(null, "active", "patient"), "Group member");
});

test("builds minimal Group Chat update payloads", () => {
  assert.deepEqual(buildUpdateGroupDetailsPayload(" Group name ", " Description "), { name: "Group name", description: "Description" });
  assert.deepEqual(buildUpdateGroupSettingsPayload(true), { admins_only_posting: true });
  assert.deepEqual(buildUpdateGroupSettingsPayload(false), { admins_only_posting: false });
  assert.deepEqual(buildUpdateGroupSettingsPayload(undefined, "from_date", "2026-01-02T03:04:05Z", "Approved history change"), { history_visibility: "from_date", history_visible_from: "2026-01-02T03:04:05Z", reason: "Approved history change" });
  assert.deepEqual(buildUpdateGroupPreferencesPayload(true, false), { muted: true, pinned: false });
  assert.deepEqual(buildUpdateGroupPreferencesPayload(false, true), { muted: false, pinned: true });
  assert.deepEqual(buildUpdateGroupPreferencesPayload(null, true), { muted: null, pinned: true });
});

test("validates history visibility settings and blocks privacy-expanding changes", () => {
  assert.equal(getGroupChatHistoryVisibilityValidationError({ visibility: "from_join_date" }), null);
  assert.equal(getGroupChatHistoryVisibilityValidationError({ visibility: "from_date" }), "date_required");
  assert.equal(getGroupChatHistoryVisibilityValidationError({ visibility: "from_date", visibleFromUtc: "2026-01-02T03:04:05+00:00" }), "date_invalid");
  assert.equal(getGroupChatHistoryVisibilityValidationError({ visibility: "from_date", visibleFromUtc: "2026-01-02T03:04:05Z", reason: "r".repeat(256) }), "reason_too_long");
  assert.equal(isPrivacySafeGroupChatHistoryVisibilityChange({ currentVisibility: "from_join_date", currentVisibleFromUtc: null, nextVisibility: "full_history", nextVisibleFromUtc: null }), false);
  assert.equal(isPrivacySafeGroupChatHistoryVisibilityChange({ currentVisibility: "full_history", currentVisibleFromUtc: null, nextVisibility: "from_join_date", nextVisibleFromUtc: null }), true);
  assert.equal(isPrivacySafeGroupChatHistoryVisibilityChange({ currentVisibility: "from_date", currentVisibleFromUtc: "2026-01-02T03:04:05Z", nextVisibility: "from_date", nextVisibleFromUtc: "2026-01-03T03:04:05Z" }), true);
  assert.equal(isPrivacySafeGroupChatHistoryVisibilityChange({ currentVisibility: "from_date", currentVisibleFromUtc: "2026-01-02T03:04:05Z", nextVisibility: "from_date", nextVisibleFromUtc: "2026-01-01T03:04:05Z" }), false);
});

test("preserves UTC history dates through the browser-local input conversion", () => {
  const utc = "2026-01-02T03:04:05Z";
  assert.equal(parseGroupChatHistoryLocalDateTime(formatGroupChatHistoryLocalDateTime(utc)), "2026-01-02T03:04:05.000Z");
});

test("requires the Backend permission and active program membership for history changes", () => {
  const base = { kind: "program", status: "open", membership_status: "active" as const, permissions: { can_change_history_visibility: true } };
  assert.equal(canChangeGroupChatHistoryVisibility(base), true);
  assert.equal(canChangeGroupChatHistoryVisibility({ ...base, kind: "care" }), false);
  assert.equal(canChangeGroupChatHistoryVisibility({ ...base, membership_status: "left" }), false);
  assert.equal(canChangeGroupChatHistoryVisibility({ ...base, permissions: { can_change_history_visibility: false } }), false);
});

test("enforces documented Group name and description limits without truncating values", () => {
  assert.equal(GROUP_CHAT_NAME_MAX_LENGTH, 120);
  assert.equal(GROUP_CHAT_DESCRIPTION_MAX_LENGTH, 500);
  assert.equal(countGroupChatCharacters("😀"), 1);
  assert.equal(validateGroupChatDetails("n".repeat(120), "d".repeat(500)), null);
  assert.equal(validateGroupChatDetails("n".repeat(121), ""), "name_too_long");
  assert.equal(validateGroupChatDetails("Group", "d".repeat(501)), "description_too_long");
  const createInput = { name: "Group", contextId: "training-1", description: "", userIds: [], adminsOnlyPosting: false };
  assert.equal(buildCreateGroupPayload({ ...createInput, name: "n".repeat(121) }).name.length, 121);
  assert.equal(buildCreateGroupPayload({ ...createInput, description: "d".repeat(501) }).description?.length, 501);
  assert.equal(buildUpdateGroupDetailsPayload("n".repeat(121), "Description").name.length, 121);
  assert.equal(buildUpdateGroupDetailsPayload("Group", "d".repeat(501)).description.length, 501);
  assert.equal(buildUpdateGroupDetailsPayload("n".repeat(120), "d".repeat(500)).description.length, 500);
});

test("describes only verified Group Details changes", () => {
  const changed = getGroupChatDetailsChangedFields({ currentName: " Updated Group ", previousName: "Group", currentDescription: " New description ", previousDescription: "Old description", avatarSelected: true });
  assert.deepEqual(changed, ["name", "description", "avatar"]);
  assert.equal(formatGroupChatDetailsUpdateMessage(changed), "Group updated: Name, description, avatar.");
  assert.deepEqual(getGroupChatDetailsChangedFields({ currentName: "Group", previousName: " Group ", currentDescription: " ", previousDescription: null, avatarSelected: false }), []);
  assert.equal(formatGroupChatDetailsUpdateMessage([]), "Group details saved. No field values changed.");
});

test("explains when Group update audit details are not supplied", () => {
  assert.equal(GROUP_CHAT_AUDIT_GROUP_UPDATED_FALLBACK, "Group details or settings were updated. The Backend did not return field-level old and new values.");
});

test("normalizes authoritative personal Group preferences and fails closed when absent", () => {
  assert.deepEqual(normalizeGroupChatPreferences({ muted: true, pinned: false, is_archived: false }), { muted: true, pinned: false, is_archived: false });
  assert.deepEqual(normalizeGroupChatPreferences({ muted: "true", pinned: null, is_archived: 0 }), { muted: null, pinned: null, is_archived: null });
});

test("returns only the enabled personal Group preference indicators", () => {
  assert.deepEqual(getGroupChatPersonalPreferenceIndicators({ muted: false, pinned: false }), []);
  assert.deepEqual(getGroupChatPersonalPreferenceIndicators({ muted: false, pinned: true }), ["pinned"]);
  assert.deepEqual(getGroupChatPersonalPreferenceIndicators({ muted: true, pinned: false }), ["muted"]);
  assert.deepEqual(getGroupChatPersonalPreferenceIndicators({ muted: true, pinned: true }), ["pinned", "muted"]);
});

test("orders pinned groups first without changing activity order within either category", () => {
  const groups = [
    { id: "unpinned-old", pinned: false, last_message_at: "2026-10-20T08:00:00Z" },
    { id: "pinned-old", pinned: true, last_message_at: "2026-10-19T08:00:00Z" },
    { id: "unpinned-new", pinned: false, last_message_at: "2026-10-21T08:00:00Z" },
    { id: "pinned-new", pinned: true, last_message_at: "2026-10-21T09:00:00Z" },
  ] as GroupChatSummary[];
  assert.deepEqual(orderGroupChatSummariesByPersonalPin(groups).map((group) => group.id), ["pinned-old", "pinned-new", "unpinned-old", "unpinned-new"]);
});

test("normalizes the documented Group Chat message response", () => {
  const message = normalizeGroupChatMessage({
    id: "message-1",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "text",
    content: "Hello everyone",
    attachment_id: null,
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: ["user-2"],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    read_by: ["user-1"],
    created_at: "2026-10-19T09:00:00Z",
  });
  assert.equal(message?.sender_name, "Provider One");
  assert.equal(message?.content, "Hello everyone");
  assert.equal(normalizeGroupChatMessage({ id: "missing-contract-fields" }), null);
});

test("normalizes deployed read summaries and preserves them through history-shaped responses", () => {
  const baseMessage = {
    id: "message-summary",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "text",
    content: "Hello",
    attachment_id: null,
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    read_by: null,
    created_at: "2026-10-19T09:00:00Z",
  };
  const available = normalizeGroupChatMessage({ ...baseMessage, read_summary: { available: true, read_count: 1, recipient_count: 2, all_read: false, reason: null } });
  assert.deepEqual(available?.read_summary, { available: true, read_count: 1, recipient_count: 2, all_read: false, reason: null });
  const unavailable = normalizeGroupChatMessage({ ...baseMessage, id: "other-message", read_summary: { available: false, read_count: null, recipient_count: null, all_read: null, reason: "not_your_message" } });
  assert.deepEqual(unavailable?.read_summary, { available: false, read_count: null, recipient_count: null, all_read: null, reason: "not_your_message" });
  const history = normalizeGroupChatMessageHistory({ items: [{ ...baseMessage, read_summary: { available: true, read_count: 2, recipient_count: 2, all_read: true, reason: null } }], has_more: false, next_cursor: null, unread_count: 0, first_unread_message_id: null, pinned_count: 1 });
  assert.equal(history?.items[0]?.read_summary?.all_read, true);
  const pinned = normalizeGroupChatPinnedMessageHistory({ items: [{ ...baseMessage, read_summary: { available: false, read_count: null, recipient_count: null, all_read: null, reason: "system_message" } }], has_more: false, next_cursor: null, unread_count: 0, first_unread_message_id: null, pinned_count: 1 });
  assert.equal(pinned?.items[0]?.read_summary?.reason, "system_message");
  assert.equal(normalizeGroupChatMessageMutationResponse({ ...baseMessage, read_summary: { available: false, read_count: null, recipient_count: null, all_read: null, reason: "hidden" } })?.read_summary?.reason, "hidden");
  assert.equal(normalizeGroupChatMessage({ ...baseMessage, read_summary: { available: true, read_count: 1, recipient_count: 2, all_read: false, reason: "hidden" } })?.read_summary, undefined);
  assert.equal(normalizeGroupChatMessage({ ...baseMessage, read_summary: { available: false, read_count: 0, recipient_count: null, all_read: null, reason: "not_your_message" } })?.read_summary, undefined);
});

test("uses read-summary ticks for full, partial and zero-recipient states without per-message fallback", () => {
  assert.equal(getGroupChatReadSummaryTickState({ available: true, read_count: 2, recipient_count: 2, all_read: true, reason: null }), "double-blue");
  assert.equal(getGroupChatReadSummaryTickState({ available: true, read_count: 1, recipient_count: 2, all_read: false, reason: null }), "double-neutral");
  assert.equal(getGroupChatReadSummaryTickState({ available: true, read_count: 0, recipient_count: 0, all_read: false, reason: null }), "single");
  assert.equal(getGroupChatReadSummaryTickState({ available: false, read_count: null, recipient_count: null, all_read: null, reason: "hidden" }), "unknown");
  assert.equal(shouldFetchGroupChatMessageReadStatus(undefined), true);
  assert.equal(shouldFetchGroupChatMessageReadStatus({ available: true, read_count: 0, recipient_count: 1, all_read: false, reason: null }), false);
  assert.equal(shouldFetchGroupChatMessageReadStatus({ available: false, read_count: null, recipient_count: null, all_read: null, reason: "system_message" }), false);
});

test("opens detailed read status on demand even when history already has an aggregate summary", () => {
  assert.equal(shouldFetchGroupChatMessageReadStatusOnDemand("message-1", true), true);
  assert.equal(shouldFetchGroupChatMessageReadStatusOnDemand("message-1", false), false);
  assert.equal(shouldFetchGroupChatMessageReadStatusOnDemand(" ", true), false);
  assert.equal(shouldFetchGroupChatMessageReadStatusOnDemand(null, true), false);
});

test("preserves attachment metadata in Group Chat history", () => {
  const message = normalizeGroupChatMessage({
    id: "image-message",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "image",
    content: null,
    attachment_id: "attachment-1",
    file_name: "photo.png",
    mime_type: "image/png",
    attachment: { attachment_id: "attachment-1", file_name: "photo.png", attachment_type: "image", mime_type: "image/png" },
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    read_by: [],
    created_at: "2026-10-19T09:00:00Z",
  });
  assert.equal(message?.attachment_id, "attachment-1");
  assert.equal(message?.file_name, "photo.png");
  assert.equal(message?.attachment?.attachment_type, "image");
});

test("allows an attachment author to retract without exposing edit", () => {
  const message = normalizeGroupChatMessage({
    id: "attachment-message",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "image",
    content: null,
    attachment_id: "attachment-1",
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    read_by: [],
    created_at: "2026-10-19T09:00:00Z",
  })!;
  assert.equal(canRetractGroupChatMessage(message, "user-1"), true);
  assert.equal(canRetractGroupChatMessage(message, "user-2"), false);
  assert.equal(canEditGroupChatMessage(message, "user-1"), false);
  assert.equal(canRetractGroupChatMessage({ ...message, message_type: "system" }, "user-1"), false);
  assert.equal(canRetractGroupChatMessage({ ...message, status: "removed_by_admin" }, "user-1"), false);
});

test("resolves authorized attachment metadata and keeps a safe fallback", () => {
  const message = normalizeGroupChatMessage({
    id: "attachment-metadata",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "image",
    content: null,
    attachment_id: "attachment-1",
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    created_at: "2026-10-19T09:00:00Z",
  })!;
  assert.deepEqual(resolveGroupChatAttachmentMetadata(message, { fileName: "Castlevania_S4.webp", mimeType: "image/webp", fileSize: 893 * 1024 }), { file_name: "Castlevania_S4.webp", mime_type: "image/webp", file_size: 893 * 1024 });
  assert.equal(formatGroupChatAttachmentSummary({ file_name: "report.pdf", mime_type: "application/pdf", file_size: Math.round(1.34 * 1024 * 1024) }), "PDF document · 1.34 MB");
  assert.equal(formatGroupChatAttachmentSummary({ file_name: "Attachment", mime_type: null, file_size: null }), "Protected file");
  assert.deepEqual(resolveGroupChatAttachmentMetadata(message), { file_name: "Attachment", mime_type: null, file_size: null });
});

test("keeps audio attachment filenames available for compact voice layouts", () => {
  const longFileName = "provider-voice-message-with-a-descriptive-session-name-2026-10-19.webm";
  const message = normalizeGroupChatMessage({
    id: "voice-attachment",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "audio",
    content: null,
    attachment_id: "attachment-audio",
    file_name: longFileName,
    mime_type: "audio/webm",
    file_size: 16_384,
    attachment: { attachment_id: "attachment-audio", file_name: longFileName, attachment_type: "audio", mime_type: "audio/webm", file_size: 16_384 },
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    read_by: [],
    created_at: "2026-10-19T09:00:00Z",
  })!;

  assert.equal(message.message_type, "audio");
  assert.equal(resolveGroupChatAttachmentMetadata(message).file_name, longFileName);
  assert.equal(resolveGroupChatAttachmentMetadata({ ...message, file_name: null, filename: null, attachment: null }).file_name, "Attachment");
});

test("normalizes safe reply references and hides backend content when marked hidden", () => {
  assert.deepEqual(normalizeGroupChatReplyReference({ id: "message-1", sender_name: "Provider One", preview: "See you then", is_hidden: false }), { id: "message-1", sender_name: "Provider One", preview: "See you then", is_hidden: false });
  assert.deepEqual(normalizeGroupChatReplyReference({ id: "message-2", sender_name: "Provider Two", preview: "Private content", is_hidden: true }), { id: "message-2", sender_name: "Provider Two", preview: "Original message unavailable.", is_hidden: true });
  assert.equal(normalizeGroupChatReplyReference({ preview: "No identifier" }), null);
});

test("allows replies only for visible non-system messages when posting is allowed", () => {
  const message = normalizeGroupChatMessage({ id: "reply-target", conversation_id: "group-1", sender_id: "user-1", sender_name: "Provider One", sender_kind: "provider", message_type: "text", content: "See you then", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], created_at: "2026-10-19T09:00:00Z" })!;
  assert.equal(canReplyToGroupChatMessage(message, "open", true, false), true);
  assert.equal(canReplyToGroupChatMessage(message, "closed", true, false), false);
  assert.equal(canReplyToGroupChatMessage(message, "open", false, false), false);
  assert.equal(canReplyToGroupChatMessage(message, "open", true, true), false);
  assert.equal(canReplyToGroupChatMessage({ ...message, message_type: "system" }, "open", true, false), false);
  assert.equal(getGroupChatReplyPreview(message), "See you then");
  assert.equal(getGroupChatReplyPreview({ ...message, message_type: "image", content: null }), "Image");
  assert.equal(getGroupChatReplyPreview({ ...message, status: "removed_by_admin", content: "Private content" }), "Original message unavailable.");
});

test("uses loaded visible attachment types without overriding backend privacy", () => {
  const base = {
    id: "attachment-target",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    content: null,
    attachment_id: "attachment-1",
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    read_by: [],
    created_at: "2026-10-19T09:00:00Z",
  };
  const visibleImage = normalizeGroupChatMessage({ ...base, message_type: "image" })!;
  const visibleDocument = normalizeGroupChatMessage({ ...base, id: "document-target", message_type: "document" })!;
  const visibleAudio = normalizeGroupChatMessage({ ...base, id: "audio-target", message_type: "audio" })!;
  const visibleVideo = normalizeGroupChatMessage({ ...base, id: "video-target", message_type: "video" })!;
  const reply = normalizeGroupChatReplyReference({ id: "attachment-target", sender_name: "Provider One", preview: "Original message unavailable.", is_hidden: false })!;
  assert.equal(getGroupChatReplyReferencePreview(reply, visibleImage), "Image");
  assert.equal(getGroupChatReplyReferencePreview(reply, visibleDocument), "Document");
  assert.equal(getGroupChatReplyReferencePreview(reply, visibleAudio), "Audio");
  assert.equal(getGroupChatReplyReferencePreview(reply, visibleVideo), "Video");
  assert.equal(getGroupChatReplyReferencePreview({ ...reply, is_hidden: true }, visibleImage), "Original message unavailable.");
  assert.equal(getGroupChatReplyReferencePreview(reply, { ...visibleImage, status: "retracted" }), "Original message unavailable.");
  assert.equal(getGroupChatReplyReferencePreview(normalizeGroupChatReplyReference({ id: "text-target", sender_name: "Provider One", preview: "Thanks", is_hidden: false })!, normalizeGroupChatMessage({ ...base, id: "text-target", message_type: "text", content: "Thanks" })!), "Thanks");
});

test("parses standard Content-Disposition filename forms safely", () => {
  assert.equal(parseGroupChatAttachmentFileName("attachment; filename*=UTF-8''Attachment%20%281%29.pdf"), "Attachment (1).pdf");
  assert.equal(parseGroupChatAttachmentFileName('attachment; filename="spaces and (parentheses).pdf"'), "spaces and (parentheses).pdf");
  assert.equal(parseGroupChatAttachmentFileName("attachment; filename=Events_User_Flow.pdf"), "Events_User_Flow.pdf");
  assert.equal(parseGroupChatAttachmentFileName("attachment; filename=ordinary.pdf; filename*=UTF-8''preferred%20name.pdf"), "preferred name.pdf");
  assert.equal(parseGroupChatAttachmentFileName(null), null);
  assert.equal(parseGroupChatAttachmentFileName("attachment; filename*=UTF-8''bad%ZZ.pdf; filename=Fallback.pdf"), "Fallback.pdf");
  assert.equal(parseGroupChatAttachmentFileName("attachment; filename*=UTF-16''ignored.pdf; filename=Fallback.pdf"), "Fallback.pdf");
});

test("keeps metadata resolution independent for multiple attachments", () => {
  const createMessage = (id: string, attachmentId: string) => normalizeGroupChatMessage({
    id,
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider One",
    sender_kind: "provider",
    message_type: "document",
    content: null,
    attachment_id: attachmentId,
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    created_at: "2026-10-19T09:00:00Z",
  })!;
  const first = resolveGroupChatAttachmentMetadata(createMessage("message-1", "attachment-1"), { fileName: "Attachment (1).pdf", mimeType: "application/pdf", fileSize: 1024 });
  const second = resolveGroupChatAttachmentMetadata(createMessage("message-2", "attachment-2"), { fileName: "Events_User_Flow.pdf", mimeType: "application/pdf", fileSize: 2048 });
  assert.equal(first.file_name, "Attachment (1).pdf");
  assert.equal(second.file_name, "Events_User_Flow.pdf");
});

test("normalizes cursor history and preserves safe hidden-message placeholders", () => {
  const visible = normalizeGroupChatMessage({ id: "visible", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Visible", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-19T09:00:00Z" });
  const removed = normalizeGroupChatMessage({ id: "removed", conversation_id: "group-1", sender_id: "user-2", sender_name: "Admin", sender_kind: "provider", message_type: "text", content: "secret content", attachment_id: null, status: "removed_by_admin", placeholder: "Message removed by an administrator", reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-19T09:01:00Z" });
  const history = normalizeGroupChatMessageHistory({ items: [visible, removed], has_more: true, next_cursor: "older-cursor", unread_count: 1, first_unread_message_id: "removed", pinned_count: 0 });
  assert.equal(history?.has_more, true);
  assert.equal(history?.next_cursor, "older-cursor");
  assert.equal(getGroupChatMessageDisplayText(removed!), "This message was removed by group management.");
  assert.notEqual(getGroupChatMessageDisplayText(removed!), "secret content");
});

test("keeps author retractions distinct from moderation removals", () => {
  const retracted = normalizeGroupChatMessage({ id: "retracted", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "secret content", attachment_id: null, status: "retracted", placeholder: "Message retracted", reply_to: null, mentions: [], mentions_all: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-19T09:01:00Z" });
  const retractedWithoutPlaceholder = { ...retracted, placeholder: null };
  assert.equal(getGroupChatMessageDisplayText(retracted!), "Message retracted");
  assert.equal(getGroupChatMessageDisplayText(retractedWithoutPlaceholder!), "This message was retracted by the author.");
  assert.notEqual(getGroupChatMessageDisplayText(retracted!), "This message was removed by group management.");
});

test("builds text-message payloads and restores chronological order without duplicates", () => {
  assert.deepEqual(buildGroupChatTextMessagePayload(" Hello everyone "), { content: "Hello everyone" });
  assert.deepEqual(buildGroupChatTextMessagePayload("Thanks", " reply-1 "), { content: "Thanks", reply_to_id: "reply-1" });
  assert.equal(buildGroupChatTextMessagePayload("   "), null);
  const first = normalizeGroupChatMessage({ id: "first", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "First", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-19T09:00:00Z" })!;
  const second = { ...first, id: "second", content: "Second" };
  const duplicate = { ...first, content: "Updated first" };
  const pages = [
    { items: [second], has_more: true, next_cursor: "older", unread_count: 0, first_unread_message_id: null, pinned_count: 0 },
    { items: [duplicate], has_more: false, next_cursor: null, unread_count: 0, first_unread_message_id: null, pinned_count: 0 },
  ];
  assert.deepEqual(mergeGroupChatMessagePages(pages).map((message) => message.id), ["first", "second"]);
  assert.equal(mergeGroupChatMessagePages(pages)[0].content, "Updated first");
});

test("validates message edit and moderation payloads", () => {
  assert.deepEqual(buildEditGroupChatMessagePayload(" Updated text "), { content: "Updated text" });
  assert.equal(buildEditGroupChatMessagePayload("   "), null);
  assert.deepEqual(buildHideGroupChatMessagePayload(" Shared private contact information "), { reason: "Shared private contact information" });
  assert.equal(buildHideGroupChatMessagePayload("   "), null);
});

test("enforces message author, type, status, and edit-window eligibility", () => {
  const createdAt = "2026-10-21T09:00:00.000Z";
  const message = normalizeGroupChatMessage({ id: "message-1", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Original", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: createdAt })!;
  const atFifteenMinutes = Date.parse(createdAt) + 15 * 60 * 1000;
  assert.equal(canEditGroupChatMessage(message, "user-1", atFifteenMinutes), true);
  assert.equal(canEditGroupChatMessage(message, "user-1", atFifteenMinutes + 1), false);
  assert.equal(canEditGroupChatMessage(message, "user-2", atFifteenMinutes), false);
  assert.equal(canEditGroupChatMessage({ ...message, status: "retracted" }, "user-1", atFifteenMinutes), false);
  assert.equal(canEditGroupChatMessage({ ...message, status: "removed_by_admin" }, "user-1", atFifteenMinutes), false);
  assert.equal(canRetractGroupChatMessage(message, "user-1"), true);
  assert.equal(canRetractGroupChatMessage({ ...message, status: "retracted" }, "user-1"), false);
  assert.equal(canEditGroupChatMessage({ ...message, message_type: "system" }, "user-1", atFifteenMinutes), false);
  assert.equal(canHideGroupChatMessage(message, true, "active"), true);
  assert.equal(canHideGroupChatMessage(message, false, "active"), false);
  assert.equal(canHideGroupChatMessage(message, true, "invited"), false);
  assert.equal(canHideGroupChatMessage({ ...message, message_type: "system" }, true, "active"), false);
});

test("treats timezone-less backend message timestamps as UTC for edit eligibility", () => {
  const createdAt = "2026-10-21T07:25:45.000000";
  const message = normalizeGroupChatMessage({ id: "message-utc", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Recent", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], created_at: createdAt })!;
  const oneMinuteLater = Date.parse("2026-10-21T07:26:45.000Z");

  assert.equal(parseGroupChatMessageTimestamp(createdAt), Date.parse("2026-10-21T07:25:45.000Z"));
  assert.equal(parseGroupChatMessageTimestamp("2026-10-21T07:25:45.000000+05:30"), Date.parse("2026-10-21T01:55:45.000Z"));
  assert.equal(canEditGroupChatMessage(message, "user-1", oneMinuteLater), true);
  assert.equal(canEditGroupChatMessage(message, "user-1", Date.parse("2026-10-21T07:40:45.000Z")), true);
  assert.equal(canEditGroupChatMessage(message, "user-1", Date.parse("2026-10-21T07:40:45.001Z")), false);
});

test("normalizes complete mutation messages and treats acknowledgements as refresh-required", () => {
  const edited = normalizeGroupChatMessageMutationResponse({ id: "message-1", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Updated", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: true, edited_at: "2026-10-21T09:05:00Z", pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-21T09:00:00Z" });
  assert.equal(edited?.is_edited, true);
  assert.equal(edited?.content, "Updated");
  assert.equal(normalizeGroupChatMessageMutationResponse(undefined), null);
  assert.equal(normalizeGroupChatMessageMutationResponse({ ok: true }), null);
  const retracted = normalizeGroupChatMessageMutationResponse({ id: "message-1", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Original", attachment_id: null, status: "retracted", placeholder: "Message retracted", reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-21T09:00:00Z" });
  assert.equal(getGroupChatMessageDisplayText(retracted!), "Message retracted");
  assert.notEqual(getGroupChatMessageDisplayText(retracted!), "Original");
});

test("uses only documented history pagination and backend posting permission", () => {
  assert.equal(buildGroupChatMessageHistoryQuery().toString(), "limit=50");
  assert.equal(buildGroupChatMessageHistoryQuery(25, " older cursor ").toString(), "limit=25&cursor=older+cursor");
  assert.equal(canSendGroupChatMessage("open", true), true);
  assert.equal(canSendGroupChatMessage("closed", true), false);
  assert.equal(canSendGroupChatMessage("open", false), false);
  assert.equal(canSendGroupChatMessage("open", null), false);
});

test("uses the correct Group Chat posting restriction priority", () => {
  assert.equal(getGroupChatPostingRestrictionMessage("closed", false, true), "This group is closed. It is read-only.");
  assert.equal(getGroupChatPostingRestrictionMessage("open", true, true), "An admin has muted you in this group. You can read but not post.");
  assert.equal(getGroupChatPostingRestrictionMessage("open", false, false), "You cannot send messages in this group.");
  assert.equal(canSendGroupChatMessage("open", true, true), false);
});

test("keeps pending, muted, closed and permitted composer state aligned with its notice", () => {
  assert.deepEqual(getGroupChatPostingRestrictionState("open", true, false, true), {
    blocked: true,
    message: "Group posting permission is being verified. Posting is temporarily paused.",
    reason: "permission-refresh",
  });
  assert.deepEqual(getGroupChatPostingRestrictionState("open", true, true), {
    blocked: true,
    message: "An admin has muted you in this group. You can read but not post.",
    reason: "muted",
  });
  assert.deepEqual(getGroupChatPostingRestrictionState("closed", true, false), {
    blocked: true,
    message: "This group is closed. It is read-only.",
    reason: "closed",
  });
  assert.deepEqual(getGroupChatPostingRestrictionState("open", true, false), { blocked: false, message: null, reason: null });
});

test("normalizes backend reaction settings without inventing emojis", () => {
  assert.deepEqual(normalizeGroupChatReactionSettings({ enabled: true, emojis: ["👍", " ❤️ ", "", "abcdefghijklmnopq", "👍"] }), { enabled: true, emojis: ["👍", "❤️"] });
  assert.deepEqual(normalizeGroupChatReactionSettings({ enabled: false, emojis: [] }), { enabled: false, emojis: [] });
  assert.equal(normalizeGroupChatReactionSettings({ enabled: true }), null);
});

test("normalizes paginated reaction identities and groups only Backend records", () => {
  const messageId = "95a2d2a3-5ad7-47c4-99d2-831d4ed0de6c";
  const firstUserId = "ac0fda4a-92b0-42aa-800f-54d18044c979";
  const secondUserId = "2a6d5b42-6e38-4b05-a777-c2d6ac0f6c2a";
  const result = normalizeGroupChatReactionDetails({
    message_id: messageId,
    counts: { "👍": 2, "❤️": 1 },
    items: [
      { user_id: firstUserId, emoji: "👍", reacted_at: "2026-12-08T10:00:00Z", display_name: "Provider One" },
      { user_id: secondUserId, emoji: "👍", reacted_at: "2026-12-08T10:01:00Z", display_name: null },
      { user_id: firstUserId, emoji: "❤️", reacted_at: "2026-12-08T10:02:00Z", display_name: "Provider One" },
    ],
    total: 3,
    page: 1,
    page_size: 50,
  });
  assert.ok(result);
  assert.equal(result.items[1]?.display_name, null);
  assert.deepEqual(groupGroupChatReactionDetailsByEmoji(result.items).map((group) => [group.emoji, group.items.length]), [["👍", 2], ["❤️", 1]]);
});

test("rejects malformed reaction identity records without exposing untrusted values", () => {
  const valid = {
    message_id: "95a2d2a3-5ad7-47c4-99d2-831d4ed0de6c",
    counts: {},
    items: [],
    total: 0,
    page: 1,
    page_size: 50,
  };
  assert.ok(normalizeGroupChatReactionDetails(valid));
  assert.equal(normalizeGroupChatReactionDetails({ ...valid, message_id: "message-1" }), null);
  assert.equal(normalizeGroupChatReactionDetails({ ...valid, items: [{ user_id: "user-1", emoji: "👍", reacted_at: "2026-12-08T10:00:00Z", display_name: "Name" }], total: 1 }), null);
  assert.equal(normalizeGroupChatReactionDetails({ ...valid, items: [{ user_id: "ac0fda4a-92b0-42aa-800f-54d18044c979", emoji: "👍", reacted_at: "not-a-date", display_name: "Name" }], total: 1 }), null);
});

test("isolates reaction identity cache entries by Group and message", () => {
  assert.deepEqual(groupChatReactionDetailsQueryKey("group-1", "message-1"), ["group-chat", "reaction-details", "group-1", "message-1"]);
  assert.notDeepEqual(groupChatReactionDetailsQueryKey("group-1", "message-1"), groupChatReactionDetailsQueryKey("group-1", "message-2"));
  assert.notDeepEqual(groupChatReactionDetailsQueryKey("group-1", "message-1"), groupChatReactionDetailsQueryKey("group-2", "message-1"));
});

test("builds the exact reaction mutation body and encoded removal query", () => {
  assert.deepEqual(buildGroupChatReactionPayload(" 👍 "), { emoji: "👍" });
  assert.equal(buildGroupChatReactionPayload(""), null);
  assert.equal(buildGroupChatReactionPayload("12345678901234567"), null);
  const query = buildGroupChatReactionQuery("❤️");
  assert.equal(query?.get("emoji"), "❤️");
  assert.match(query?.toString() ?? "", /^emoji=/);
});

test("serializes reaction replacement without removing another user's reaction", () => {
  assert.deepEqual(buildGroupChatReactionMutationPlan("❤️", ["👍"]), [
    { kind: "remove", emoji: "👍" },
    { kind: "add", emoji: "❤️" },
  ]);
  assert.deepEqual(buildGroupChatReactionMutationPlan("❤️", ["👍", "❤️", "👍"]), [
    { kind: "remove", emoji: "👍" },
    { kind: "remove", emoji: "❤️" },
  ]);
  assert.deepEqual(buildGroupChatReactionMutationPlan("❤️", []), [{ kind: "add", emoji: "❤️" }]);
  assert.deepEqual(buildGroupChatReactionMutationPlan("", ["👍"]), []);
});

test("normalizes reaction counts and enforces visible non-system reaction controls", () => {
  const message = normalizeGroupChatMessage({ id: "reaction-message", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Hello", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: { "👍": 2.9, "❤️": -1, invalid: "3" }, my_reactions: [" 👍 ", "👍", ""], read_by: null, created_at: "2026-10-21T09:00:00Z" })!;
  assert.deepEqual(message.reactions, { "👍": 2 });
  assert.deepEqual(message.my_reactions, ["👍"]);
  assert.equal(canReactToGroupChatMessage(message), true);
  assert.equal(isGroupChatReactionSelected(message, "👍"), true);
  assert.equal(isGroupChatReactionSelected(message, "❤️"), false);
  assert.deepEqual(normalizeGroupChatReactionCounts({ "👏": 1, bad: null }), { "👏": 1 });
  assert.equal(canReactToGroupChatMessage({ message_type: "system", status: "visible" }), false);
  assert.equal(canReactToGroupChatMessage({ message_type: "text", status: "hidden" }), false);
});

test("pins only visible non-system messages for authorized Provider members", () => {
  const message = normalizeGroupChatMessage({ id: "pinned", conversation_id: "group-1", sender_id: "user-1", sender_name: "Provider", sender_kind: "provider", message_type: "text", content: "Important", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: true, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-21T09:00:00Z" })!;
  assert.equal(message.pinned, true);
  assert.equal(canPinGroupChatMessage(message, true, "provider"), true);
  assert.equal(canPinGroupChatMessage(message, true, "learner"), false);
  assert.equal(canPinGroupChatMessage(message, false, "provider"), false);
  assert.equal(canPinGroupChatMessage({ ...message, status: "retracted" }, true, "provider"), false);
  assert.equal(canPinGroupChatMessage({ ...message, message_type: "system" }, true, "provider"), false);
});

test("exposes read status only for visible outgoing messages with a stable current-user match", () => {
  const outgoing = normalizeGroupChatMessage({ id: "outgoing", conversation_id: "group-1", sender_id: "user-1", sender_name: "Current user", sender_kind: "provider", message_type: "text", content: "Sent", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-21T09:00:00Z" })!;
  const incoming = { ...outgoing, id: "incoming", sender_id: "user-2" };
  const eligibility = ["program", "provider", "active"] as const;
  assert.equal(canShowGroupChatReadStatusIndicator(outgoing, "user-1", ...eligibility), true);
  assert.equal(canShowGroupChatReadStatusIndicator(incoming, "user-1", ...eligibility), false);
  assert.equal(canShowGroupChatReadStatusIndicator(outgoing, null, ...eligibility), false);
  assert.equal(canShowGroupChatReadStatusIndicator(outgoing, "user-1", "program", "patient", "active"), false);
});

test("normalizes the pinned-message list with existing privacy-safe message fields", () => {
  const response = normalizeGroupChatPinnedMessageHistory({ items: [{ id: "pinned", conversation_id: "group-1", sender_id: "user-1", sender_name: "Provider", sender_kind: "provider", message_type: "text", content: "Important", attachment_id: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: true, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-21T09:00:00Z" }], has_more: false, next_cursor: null, unread_count: 0, first_unread_message_id: null, pinned_count: 1 });
  assert.equal(response?.pinned_count, 1);
  assert.equal(response?.items[0]?.pinned, true);
  assert.equal(normalizeGroupChatPinnedMessageHistory({ items: [], has_more: false }), null);
});

test("builds confirmed message-search and Shared Files queries", () => {
  assert.equal(buildGroupChatSearchQuery(" x "), null);
  assert.equal(buildGroupChatSearchQuery("  blood pressure  ")?.toString(), "q=blood+pressure&limit=50");
  assert.equal(buildGroupChatSearchQuery("term", 100)?.get("limit"), "100");
  assert.equal(buildGroupChatSearchQuery("term", 0), null);
  assert.equal(buildGroupChatSearchQuery("term", 101), null);
  assert.equal(buildGroupChatFilesQuery().toString(), "limit=100");
  assert.equal(buildGroupChatFilesQuery(200)?.get("limit"), "200");
  assert.equal(buildGroupChatFilesQuery(0), null);
  assert.equal(buildGroupChatFilesQuery(201), null);
});

test("keeps search idle until a valid query is submitted", () => {
  assert.equal(getGroupChatSearchViewState("", "", false, false, null), "idle");
  assert.equal(getGroupChatSearchViewState("x", "", false, false, null), "idle");
  assert.equal(getGroupChatSearchViewState("term", "", false, false, null), "idle");
  assert.equal(getGroupChatSearchViewState("term", "term", true, false, null), "loading");
  assert.equal(getGroupChatSearchViewState("term", "term", false, false, 0), "empty");
  assert.equal(getGroupChatSearchViewState("term", "term", false, false, 2), "results");
  assert.equal(getGroupChatSearchViewState("term", "term", false, true, null), "error");
});

test("does not leave cancelled or stale searches in a loading state", () => {
  assert.equal(getGroupChatSearchViewState("term", "term", false, false, null), "idle");
  assert.equal(getGroupChatSearchViewState("new term", "old term", false, false, 1), "idle");
  assert.equal(getGroupChatSearchViewState("new term", "new term", true, false, null), "loading");
});

test("normalizes the confirmed Shared Files response and rejects malformed records", () => {
  const item = { attachment_id: "attachment-1", message_id: "message-1", sender_id: "sender-1", file_name: "report.pdf", mime_type: "application/pdf", file_size: 123, attachment_type: "document", created_at: "2026-10-21T09:00:00Z" };
  const response = normalizeGroupChatSharedFilesResponse({ items: [item, { ...item, attachment_id: "attachment-2", file_name: "photo.webp", mime_type: "image/webp", attachment_type: "image" }, { ...item, attachment_id: "attachment-3", file_name: "meeting.mp4", mime_type: "video/mp4", attachment_type: "video" }] });
  assert.equal(response?.items.length, 3);
  assert.deepEqual(response?.items[0], item);
  assert.equal(response?.items[1]?.file_name, "photo.webp");
  assert.equal(response?.items[2]?.attachment_type, "video");
  assert.deepEqual(normalizeGroupChatSharedFilesResponse({ items: [item, { ...item, file_size: -1 }, null] }), { items: [item] });
  assert.deepEqual(normalizeGroupChatSharedFilesResponse({ items: [] }), { items: [] });
  assert.equal(normalizeGroupChatSharedFilesResponse([]), null);
  assert.equal(formatGroupChatSharedFileSize(123), "123 B");
  assert.equal(formatGroupChatSharedFileSize(1.34 * 1024 * 1024), "1.34 MB");
});

test("creates privacy-safe search previews for text, attachments and unavailable messages", () => {
  const base = {
    id: "search-message",
    conversation_id: "group-1",
    sender_id: "user-1",
    sender_name: "Provider",
    sender_kind: "provider",
    message_type: "text",
    content: "Visible text",
    attachment_id: null,
    status: "visible",
    placeholder: null,
    reply_to: null,
    mentions: [],
    mentions_all: false,
    mentions_me: false,
    is_edited: false,
    edited_at: null,
    pinned: false,
    reactions: {},
    my_reactions: [],
    read_by: null,
    created_at: "2026-10-21T09:00:00Z",
  };
  const text = normalizeGroupChatMessage(base)!;
  assert.equal(getGroupChatSafeMessagePreview(text), "Visible text");
  const image = normalizeGroupChatMessage({ ...base, message_type: "image", content: null, attachment_id: "attachment-1" })!;
  assert.equal(getGroupChatSafeMessagePreview(image), "Image attachment");
  const hidden = normalizeGroupChatMessage({ ...base, status: "hidden", content: "secret" })!;
  assert.equal(getGroupChatSafeMessagePreview(hidden), "Message unavailable.");
});

test("normalizes read status and resolves only authorized member names", () => {
  assert.equal(buildGroupChatMessageReadStatusPath("group/1", "message/1"), "/group%2F1/messages/message%2F1/read-status");
  assert.equal(buildGroupChatMessageReadStatusPath(" ", "message-1"), null);
  const status = normalizeGroupChatMessageReadStatus({
    message_id: "message-1",
    seen_by_count: 2,
    recipient_count: 3,
    label: "Seen by 2 members",
    seen_by: ["provider-1", "unknown-user", "provider-1"],
    readers: [{ user_id: "provider-1", display_name: "Backend Provider", read_at: "2026-12-09T09:24:00Z", read_at_is_approximate: false }],
  });
  assert.deepEqual(status, {
    message_id: "message-1",
    seen_by_count: 2,
    recipient_count: 3,
    label: "Seen by 2 members",
    seen_by: ["provider-1", "unknown-user"],
    readers: [{ user_id: "provider-1", display_name: "Backend Provider", read_at: "2026-12-09T09:24:00Z", read_at_is_approximate: false }],
  });
  assert.deepEqual(getGroupChatReadStatusMemberNames(status!, [{ user_id: "provider-1", name: "Provider One" }]), ["Backend Provider", "Group member"]);
  assert.deepEqual(getGroupChatReadStatusMembers(status!, [{ user_id: "provider-1", name: "Provider One" }]), [
    { user_id: "provider-1", name: "Backend Provider", read_at: "2026-12-09T09:24:00Z", read_at_is_approximate: false },
    { user_id: "unknown-user", name: "Group member", read_at: null, read_at_is_approximate: false },
  ]);
  assert.deepEqual(getGroupChatReadStatusMemberNames(status!, []), ["Backend Provider", "Group member"]);
  assert.deepEqual(normalizeGroupChatMessageReadStatus({ message_id: "message-1", seen_by_count: 0, recipient_count: 0, label: "Not seen", seen_by: [] })?.seen_by, []);
  assert.deepEqual(normalizeGroupChatMessageReadStatus({ message_id: "message-1", seen_by_count: 1, recipient_count: 1, label: "Seen", seen_by: null, readers: [{ user_id: "reader-1", display_name: null, read_at: null, read_at_is_approximate: true }, { user_id: "reader-1", display_name: "Reader One", read_at: "invalid", read_at_is_approximate: false }, null] })?.readers, [{ user_id: "reader-1", display_name: "Reader One", read_at: null, read_at_is_approximate: true }]);
  assert.equal(normalizeGroupChatMessageReadStatus({ items: [] }), null);
});

test("enforces Group read-status eligibility and privacy restrictions", () => {
  const visible = { message_type: "text", status: "visible" } as const;
  assert.equal(canViewGroupChatReadStatus(visible, "program", "provider", "active"), true);
  assert.equal(canViewGroupChatReadStatus(visible, "program", "patient", "active"), false);
  assert.equal(canViewGroupChatReadStatus(visible, "program", "learner", "active"), false);
  assert.equal(canViewGroupChatReadStatus(visible, "care", "patient", "active"), true);
  assert.equal(canViewGroupChatReadStatus(visible, "care", "provider", "active"), true);
  assert.equal(canViewGroupChatReadStatus(visible, "unknown", "provider", "active"), false);
  assert.equal(canViewGroupChatReadStatus({ message_type: "system", status: "visible" }, "program", "provider", "active"), false);
  assert.equal(canViewGroupChatReadStatus({ message_type: "text", status: "retracted" }, "program", "provider", "active"), false);
  assert.equal(canViewGroupChatReadStatus(visible, "program", "provider", "invited"), false);
});

test("shows the read-status indicator only for eligible outgoing messages", () => {
  const message = { id: "message-1", sender_id: "provider-1", message_type: "text", status: "visible" } as GroupChatMessage;
  assert.equal(canShowGroupChatReadStatusIndicator(message, "provider-1", "program", "provider", "active"), true);
  assert.equal(canShowGroupChatReadStatusIndicator(message, "other-user", "program", "provider", "active"), false);
  assert.equal(canShowGroupChatReadStatusIndicator(message, "provider-1", "program", "patient", "active"), false);
  assert.equal(canShowGroupChatReadStatusIndicator({ ...message, status: "retracted" }, "provider-1", "program", "provider", "active"), false);
});

test("derives read ticks only from authoritative counts", () => {
  assert.equal(getGroupChatReadStatusTickState(null), "unknown");
  assert.equal(getGroupChatReadStatusTickState({ seen_by_count: 0, recipient_count: 1 }), "single");
  assert.equal(getGroupChatReadStatusTickState({ seen_by_count: 1, recipient_count: 3 }), "double-neutral");
  assert.equal(getGroupChatReadStatusTickState({ seen_by_count: 3, recipient_count: 3 }), "double-blue");
  assert.equal(getGroupChatReadStatusTickState({ seen_by_count: 4, recipient_count: 3 }), "double-blue");
  assert.equal(getGroupChatReadStatusTickState({ seen_by_count: 1, recipient_count: 0 }), "single");
});

test("normalizes personal consent records and preserves only safe backend notice data", () => {
  assert.deepEqual(normalizeGroupChatConsentRecord({
    id: "consent-1",
    conversation_id: "group-1",
    group_name: "Training Group",
    granted_at: "2026-10-21T07:00:00Z",
    withdrawn_at: null,
    is_minor: false,
    guardian_name: null,
    guardian_relationship: null,
    notice: { version: 2, text: "backend supplied" },
  }), {
    record_id: "consent-1",
    conversation_id: "group-1",
    group_name: "Training Group",
    granted_at: "2026-10-21T07:00:00Z",
    withdrawn_at: null,
    is_minor: false,
    guardian_name: null,
    guardian_relationship: null,
    notice: { version: 2, text: "backend supplied" },
  });
  assert.deepEqual(normalizeGroupChatConsentList({
    items: [
      { conversation_id: "group-1", group_name: null, granted_at: null, withdrawn_at: "2026-10-21T08:00:00Z", is_minor: true, guardian_name: "Guardian", guardian_relationship: "Parent", notice: null },
      { group_name: "Missing id" },
    ],
  }), {
    items: [{
      record_id: null,
      conversation_id: "group-1",
      group_name: null,
      granted_at: null,
      withdrawn_at: "2026-10-21T08:00:00Z",
      is_minor: true,
      guardian_name: "Guardian",
      guardian_relationship: "Parent",
      notice: {},
    }],
  });
  assert.deepEqual(normalizeGroupChatConsentNotice({
    name: "Historical group",
    kind: "program",
    purpose: "Care coordination",
    invited_at: "2026-10-20T09:00:00Z",
    description: "Snapshot description",
    member_count: 3,
    provider_names: ["Provider One", "", 4],
    invited_by_name: "Admin",
    visibility_notice: "Members can see shared group messages.",
    what_members_can_see: "Training updates",
    emergency_notice: { text: "Call support", number: "555-0100", internal_id: "do-not-display" },
    requires_guardian_consent: true,
    private_identifier: "do-not-display",
  }), {
    name: "Historical group",
    kind: "program",
    purpose: "Care coordination",
    invited_at: "2026-10-20T09:00:00Z",
    description: "Snapshot description",
    member_count: 3,
    provider_names: ["Provider One"],
    invited_by_name: "Admin",
    visibility_notice: "Members can see shared group messages.",
    what_members_can_see: "Training updates",
    emergency_notice: { text: "Call support", number: "555-0100" },
    requires_guardian_consent: true,
  });
  const emergencyNotice = normalizeGroupChatConsentNotice({ emergency_notice: { text: "Not for emergencies. In an emergency call 112.", number: "112" } });
  assert.deepEqual(getGroupChatEmergencyNoticeDisplay(emergencyNotice), { text: "Not for emergencies. In an emergency call 112.", number: null });
  assert.deepEqual(getGroupChatEmergencyNoticeDisplay(normalizeGroupChatConsentNotice({ emergency_notice: { text: "Call support.", number: "112" } })), { text: "Call support.", number: "112" });
  assert.deepEqual(getGroupChatEmergencyNoticeDisplay(normalizeGroupChatConsentNotice({ emergency_notice: { text: "Call support." } })), { text: "Call support.", number: null });
  assert.deepEqual(getGroupChatEmergencyNoticeDisplay(normalizeGroupChatConsentNotice({ emergency_notice: { number: "112" } })), { text: null, number: "112" });
  assert.deepEqual(getGroupChatEmergencyNoticeDisplay(normalizeGroupChatConsentNotice({ emergency_notice: null })), { text: null, number: null });
  assert.deepEqual(getGroupChatEmergencyNoticeDisplay(normalizeGroupChatConsentNotice({ emergency_notice: { text: "Call 1122.", number: "112" } })), { text: "Call 1122.", number: "112" });
  const historicalRecords = normalizeGroupChatConsentList({ items: [
    { conversation_id: "group-1", granted_at: "2026-10-20T09:00:00Z", withdrawn_at: "2026-10-21T09:00:00Z", notice: {} },
    { conversation_id: "group-1", granted_at: "2026-10-22T09:00:00Z", withdrawn_at: null, notice: {} },
  ] }).items;
  assert.equal(getGroupChatConsentStatusLabel(historicalRecords[0]), "Withdrawn");
  assert.equal(getGroupChatConsentStatusLabel(historicalRecords[1]), "Consent recorded");
  assert.notEqual(getGroupChatConsentRecordKey(historicalRecords[0], 0), getGroupChatConsentRecordKey(historicalRecords[1], 1));
  assert.notEqual(getGroupChatConsentRecordKey(historicalRecords[0], 0), getGroupChatConsentRecordKey(historicalRecords[0], 1));
});

test("preserves consent notice meanings, missing fields, and long Backend descriptions", () => {
  const longDescription = ("Member-visible content: " + "message history and group updates. ".repeat(40)).trim();
  const notice = normalizeGroupChatConsentNotice({
    visibility_notice: "1 person can see this",
    what_members_can_see: longDescription,
    emergency_notice: { text: "Use the supplied support notice", number: "Backend supplied" },
    requires_guardian_consent: false,
  });

  assert.equal(notice.visibility_notice, "1 person can see this");
  assert.equal(notice.what_members_can_see, longDescription);
  assert.deepEqual(notice.emergency_notice, { text: "Use the supplied support notice", number: "Backend supplied" });
  assert.equal(notice.requires_guardian_consent, false);
  assert.deepEqual(normalizeGroupChatConsentNotice({}), {
    name: null,
    kind: null,
    purpose: null,
    invited_at: null,
    description: null,
    member_count: null,
    provider_names: [],
    invited_by_name: null,
    visibility_notice: null,
    what_members_can_see: null,
    emergency_notice: null,
    requires_guardian_consent: null,
  });
  assert.deepEqual(GROUP_CHAT_CONSENT_NOTICE_COPY, {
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
  });
});

test("accepts the observed consent withdrawal response only for the requested Group Chat", () => {
  assert.deepEqual(normalizeGroupChatConsentWithdrawalResponse({ conversation_id: "group-1", status: "withdrawn" }, "group-1"), { conversation_id: "group-1", status: "withdrawn" });
  assert.equal(normalizeGroupChatConsentWithdrawalResponse("Consent withdrawn", "group-1"), "Consent withdrawn");
  assert.equal(normalizeGroupChatConsentWithdrawalResponse({ conversation_id: "group-2", status: "withdrawn" }, "group-1"), null);
  assert.equal(normalizeGroupChatConsentWithdrawalResponse({ conversation_id: "group-1", status: "active" }, "group-1"), null);
  assert.equal(normalizeGroupChatConsentWithdrawalResponse({ conversation_id: "group-1" }, "group-1"), null);
  assert.equal(normalizeGroupChatConsentWithdrawalResponse({ conversation_id: "group-1", status: "withdrawn", private_field: "ignored" }, "group-1")?.toString().includes("private_field"), false);
});

test("accepts the observed leave response only for the requested Group Chat", () => {
  assert.deepEqual(normalizeGroupChatLeaveResponse({ conversation_id: "group-1", status: "left" }, "group-1"), { conversation_id: "group-1", status: "left" });
  assert.equal(normalizeGroupChatLeaveResponse("Left group", "group-1"), "Left group");
  assert.equal(normalizeGroupChatLeaveResponse({ conversation_id: "group-2", status: "left" }, "group-1"), null);
  assert.equal(normalizeGroupChatLeaveResponse({ conversation_id: "group-1", status: "withdrawn" }, "group-1"), null);
  assert.equal(normalizeGroupChatLeaveResponse({ conversation_id: "group-1" }, "group-1"), null);
});

test("shows the owner leave explanation without granting leave permission", () => {
  assert.equal(getGroupChatLeaveAction({ myRole: "owner", ownerUserId: "owner-1", currentUserId: "owner-1", canLeave: false }), "disabled-owner");
  assert.equal(getGroupChatLeaveAction({ myRole: "member", ownerUserId: "owner-1", currentUserId: "member-1", canLeave: true }), "enabled");
  assert.equal(getGroupChatLeaveAction({ myRole: "member", ownerUserId: "owner-1", currentUserId: "member-1", canLeave: false }), "hidden");
  assert.equal(getGroupChatLeaveAction({ myRole: "owner", ownerUserId: "owner-1", currentUserId: "owner-1", canLeave: true }), "enabled");
});

test("normalizes only complete personal data request records", () => {
  assert.deepEqual(normalizeGroupChatDataRequestList([
    { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06.641856", completed_at: null, expires_at: "2026-10-29T10:20:06Z", error_code: null },
    { id: "753b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: "6aa9169e-6abf-407d-bd21-091a250e26d6", request_type: "export", status: "completed", note: "Please review", created_at: "2026-10-22T08:00:00Z", completed_at: "2026-10-22T09:00:00Z", expires_at: null, error_code: "DELIVERY_PENDING" },
  ]), [
    { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06.641856", completed_at: null, expires_at: "2026-10-29T10:20:06Z", error_code: null },
    { id: "753b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: "6aa9169e-6abf-407d-bd21-091a250e26d6", request_type: "export", status: "completed", note: "Please review", created_at: "2026-10-22T08:00:00Z", completed_at: "2026-10-22T09:00:00Z", expires_at: null, error_code: "DELIVERY_PENDING" },
  ]);
  assert.deepEqual(normalizeGroupChatDataRequestList([
    { id: "853b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null },
  ]), [{ id: "853b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null, expires_at: null, error_code: null }]);
  assert.deepEqual(normalizeGroupChatDataRequestList([]), []);
  assert.equal(normalizeGroupChatDataRequestList({ items: [] }), null);
  assert.equal(normalizeGroupChatDataRequestList([{ id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "invalid", completed_at: null, expires_at: null, error_code: null }]), null);
  assert.equal(normalizeGroupChatDataRequestList([{ id: "not-a-uuid", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null, expires_at: null, error_code: null }]), null);
  assert.equal(normalizeGroupChatDataRequestList([{ id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null, expires_at: "not-a-date", error_code: null }]), null);
  assert.equal(normalizeGroupChatDataRequestList([{ id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null, expires_at: null, error_code: 42 }]), null);
});

test("builds the confirmed data request payload without request_type", () => {
  assert.deepEqual(buildCreateGroupChatDataRequestPayload(null, "  Please include my records  "), { conversation_id: null, note: "Please include my records" });
  assert.deepEqual(buildCreateGroupChatDataRequestPayload(" group-1 ", ""), { conversation_id: "group-1", note: null });
});

test("guards the optional data-request note at the backend limit", () => {
  assert.equal(GROUP_CHAT_DATA_REQUEST_NOTE_MAX_LENGTH, 500);
  assert.equal(canSubmitGroupChatDataRequest(false, "x".repeat(499)), true);
  assert.equal(canSubmitGroupChatDataRequest(false, "x".repeat(500)), true);
  assert.equal(canSubmitGroupChatDataRequest(false, "x".repeat(501)), false);
  assert.equal(canSubmitGroupChatDataRequest(false, `x${" ".repeat(498)}\n`), true);
  assert.equal(canSubmitGroupChatDataRequest(true, "x".repeat(500)), false);
  assert.throws(() => buildCreateGroupChatDataRequestPayload(null, "x".repeat(501)), /500 characters or fewer/);
});

test("recognizes only the backend note length validation error", () => {
  assert.equal(isGroupChatDataRequestNoteTooLongError({ detail: [{ type: "string_too_long", loc: ["body", "note"] }] }), true);
  assert.equal(isGroupChatDataRequestNoteTooLongError({ detail: [{ type: "string_too_long", loc: ["body", "conversation_id"] }] }), false);
  assert.equal(isGroupChatDataRequestNoteTooLongError({ detail: [{ type: "value_error", loc: ["body", "note"] }] }), false);
});

test("counts spaces and line breaks in the note counter", () => {
  assert.equal(formatGroupChatDataRequestNoteCounter(""), "0 / 500");
  assert.equal(formatGroupChatDataRequestNoteCounter("x".repeat(499)), "499 / 500");
  assert.equal(formatGroupChatDataRequestNoteCounter("x".repeat(500)), "500 / 500");
  assert.equal(formatGroupChatDataRequestNoteCounter("a b\n"), "4 / 500");
  assert.equal(formatGroupChatDataRequestNoteCounter("x".repeat(500).slice(0, 499)), "499 / 500");
});

test("cleans up the data-request textarea without assigning an invalid maxLength", () => {
  const removed: string[] = [];
  cleanupGroupChatDataRequestNoteTextarea({ removeAttribute: (name) => removed.push(name) });
  assert.deepEqual(removed, ["aria-describedby", "maxLength"]);
});

test("renders a POST result once when refreshed history contains the same backend ID", () => {
  const created = { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06.641856", completed_at: null };
  const other = { ...created, id: "753b5556-eed4-4093-a3e6-d4fdf5f0bd5d", status: "completed" };
  assert.deepEqual(mergeGroupChatDataRequestsForDisplay([created, other], created), [created, other]);
  assert.deepEqual(mergeGroupChatDataRequestsForDisplay([created, created, other], created).map((request) => request.id), [created.id, other.id]);
  assert.deepEqual(mergeGroupChatDataRequestsForDisplay([], created), [created]);
});

test("lets a validated retry response replace stale history for the same ID", () => {
  const failed = { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "failed" as const, note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null, expires_at: null, error_code: "generation_failed" };
  const received = { ...failed, status: "received" as const, error_code: null };
  assert.deepEqual(mergeGroupChatDataRequestsForDisplay([failed], received), [received]);
});

test("preserves three distinct backend data-request IDs", () => {
  const requests = [
    { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:20:06.641856", completed_at: null },
    { id: "753b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:21:06.641856", completed_at: null },
    { id: "853b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "received", note: null, created_at: "2026-10-22T10:22:06.641856", completed_at: null },
  ];
  assert.deepEqual(mergeGroupChatDataRequestsForDisplay(requests, null).map((request) => request.id), requests.map((request) => request.id));
});

test("allows only one data-request submission while a mutation is pending", () => {
  assert.equal(canSubmitGroupChatDataRequest(false), true);
  assert.equal(canSubmitGroupChatDataRequest(true), false);
});

test("normalizes only the four backend data-request statuses", () => {
  const base = { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: null, expires_at: null, error_code: null };
  for (const status of ["received", "in_progress", "completed", "failed"]) {
    assert.equal(normalizeGroupChatDataRequestList([{ ...base, status }])?.[0].status, status);
  }
  assert.equal(normalizeGroupChatDataRequestList([{ ...base, status: "expired" }]), null);
});

test("enforces seven-day expiry, completed-only download, and failed-only retry", () => {
  const completed: GroupChatDataRequest = { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "completed", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: "2026-10-22T10:20:06Z", expires_at: null, error_code: null };
  const failed: GroupChatDataRequest = { ...completed, status: "failed", error_code: "generation_failed" };
  assert.equal(getGroupChatDataRequestExpiry(completed), "2026-10-29T10:20:06.000Z");
  assert.equal(canDownloadGroupChatDataRequest(completed, new Date("2026-10-29T10:20:05Z")), true);
  assert.equal(canDownloadGroupChatDataRequest(completed, new Date("2026-10-29T10:20:06Z")), false);
  assert.equal(canDownloadGroupChatDataRequest({ ...completed, status: "received" }, new Date("2026-10-23T10:20:06Z")), false);
  assert.equal(canRetryGroupChatDataRequest(failed), true);
  assert.equal(canRetryGroupChatDataRequest(failed, true), false);
  assert.equal(canRetryGroupChatDataRequest(completed), false);
});

test("keeps data-export filenames safe and falls back to the request ID", () => {
  const requestId = "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d";
  assert.equal(getGroupChatDataRequestDownloadFileName(`attachment; filename="group-data-${requestId}.json"`, requestId), `group-data-${requestId}.json`);
  assert.equal(getGroupChatDataRequestDownloadFileName(`attachment; filename="..\\private.txt"`, requestId), `group-data-${requestId}.json`);
  assert.equal(getGroupChatDataRequestDownloadFileName(null, requestId), `group-data-${requestId}.json`);
});

test("uses the existing Group Chat route for download and retry actions", () => {
  const requestId = "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d";
  assert.equal(buildGroupChatDataRequestDownloadPath(requestId), `/groups/data-requests/${requestId}/download`);
  assert.equal(buildGroupChatDataRequestRetryPath(requestId), `/groups/data-requests/${requestId}/retry`);
  assert.equal(buildGroupChatDataRequestDownloadPath("request/id"), "/groups/data-requests/request%2Fid/download");
});

test("polls only while received or in-progress requests remain", () => {
  const base: GroupChatDataRequest = { id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d", conversation_id: null, request_type: "copy", status: "completed", note: null, created_at: "2026-10-22T10:20:06Z", completed_at: "2026-10-22T10:20:06Z", expires_at: null, error_code: null };
  assert.equal(hasPendingGroupChatDataRequests([{ ...base, status: "received", completed_at: null }]), true);
  assert.equal(hasPendingGroupChatDataRequests([{ ...base, status: "in_progress", completed_at: null }]), true);
  assert.equal(hasPendingGroupChatDataRequests([base, { ...base, id: "753b5556-eed4-4093-a3e6-d4fdf5f0bd5d", status: "failed", error_code: "generation_failed" }]), false);
});

test("builds and normalizes Group Chat reports", () => {
  assert.deepEqual(buildGroupChatReportPayload(null, "  safety ", "  Details "), { message_id: null, reason: "safety", details: "Details" });
  assert.deepEqual(buildGroupChatReportPayload(" message-1 ", "safety", ""), { message_id: "message-1", reason: "safety", details: null });
  assert.equal(buildGroupChatReportPayload(null, "  ", ""), null);
  assert.deepEqual(GROUP_CHAT_REPORT_REASONS.map((option) => [option.value, option.label]), [
    ["harassment", "Harassment"],
    ["privacy", "Privacy concern"],
    ["health_information", "Health information"],
    ["spam", "Spam"],
    ["inappropriate", "Inappropriate content"],
    ["safety", "Safety concern"],
    ["other", "Other"],
  ]);
  for (const reason of ["harassment", "privacy", "health_information", "spam", "inappropriate", "safety", "other"]) {
    assert.equal(buildGroupChatReportPayload(null, reason, "")?.reason, reason);
  }
  assert.equal(buildGroupChatReportPayload(null, "unknown", ""), null);
  const report = normalizeGroupChatReport({ id: "report-1", conversation_id: "group-1", message_id: null, reporter_id: "user-1", reason: "safety", details: null, status: "open", resolution_note: null, resolved_by: null, resolved_at: null, created_at: "2026-10-22T10:00:00Z" });
  assert.equal(report?.message_id, null);
  assert.equal(report?.status, "open");
  assert.equal(normalizeGroupChatReport({ id: "report-1" }), null);
});

test("normalizes Grievance Officer configuration and nullable contacts", () => {
  assert.deepEqual(normalizeGroupChatGrievanceOfficer({ configured: true, name: "Officer", email: null, phone: "123" }), { configured: true, name: "Officer", email: null, phone: "123" });
  assert.deepEqual(normalizeGroupChatGrievanceOfficer({ configured: false, name: null, email: null, phone: null }), { configured: false, name: null, email: null, phone: null });
  assert.equal(normalizeGroupChatGrievanceOfficer({ configured: "true" }), null);
});

test("report actions require backend permission and active visible non-system messages", () => {
  const base = { id: "message-1", conversation_id: "group-1", sender_id: "user-1", sender_name: "User", sender_kind: "provider", message_type: "text", content: "Hi", attachment_id: null, file_name: null, filename: null, download_url: null, file_size: null, mime_type: null, attachment: null, status: "visible", placeholder: null, reply_to: null, mentions: [], mentions_all: false, mentions_me: false, is_edited: false, edited_at: null, pinned: false, reactions: {}, my_reactions: [], read_by: null, created_at: "2026-10-22T10:00:00Z" } as GroupChatMessage;
  assert.equal(canReportGroupChatMessage(base, true, "active"), true);
  assert.equal(canReportGroupChatMessage(base, false, "active"), false);
  assert.equal(canReportGroupChatMessage({ ...base, status: "hidden" }, true, "active"), false);
  assert.equal(canReportGroupChatMessage({ ...base, message_type: "system" }, true, "active"), false);
  assert.equal(canReportGroupChatMessage(base, true, "removed"), false);
});

const complianceReportFixture = {
  id: "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d",
  conversation_id: "02b34821-c6cc-4589-bb8e-9f0780b64d66",
  message_id: null,
  reporter_id: "24444513-e398-4d0c-9a6d-ee9da7fa19da",
  reason: "safety",
  details: null,
  status: "open",
  resolution_note: null,
  resolved_by: null,
  resolved_at: null,
  created_at: "2026-10-22T10:00:00Z",
};

test("builds strict Compliance report filters and review payloads", () => {
  const query = buildGroupChatComplianceReportsQuery({ status: "reviewing", groupId: complianceReportFixture.conversation_id, page: 2, pageSize: 100 });
  assert.equal(query?.toString(), "page=2&page_size=100&status=reviewing&group_id=02b34821-c6cc-4589-bb8e-9f0780b64d66");
  assert.equal(buildGroupChatComplianceReportsQuery({ page: 1, pageSize: 10 })?.get("page_size"), "10");
  assert.equal(buildGroupChatComplianceReportsQuery({ page: 1, pageSize: 50 })?.get("page_size"), "50");
  assert.equal(buildGroupChatComplianceReportsQuery({ pageSize: 101 }), null);
  assert.equal(buildGroupChatComplianceReportsQuery({ groupId: "not-a-uuid" }), null);
  for (const status of ["open", "reviewing", "resolved", "dismissed"] as const) assert.equal(buildGroupChatComplianceReportsQuery({ status })?.get("status"), status);
  assert.deepEqual(buildGroupChatComplianceReportUpdatePayload("resolved", "  Reviewed by Compliance  "), { status: "resolved", note: "Reviewed by Compliance" });
  assert.deepEqual(buildGroupChatComplianceReportUpdatePayload("dismissed", ""), { status: "dismissed", note: null });
  assert.equal(buildGroupChatComplianceReportUpdatePayload("open" as never, ""), null);
});

test("normalizes valid, empty and malformed Compliance report responses distinctly", () => {
  assert.deepEqual(normalizeGroupChatComplianceReport(complianceReportFixture), { ...complianceReportFixture });
  assert.deepEqual(normalizeGroupChatComplianceReportList({ items: [], total: 0 }), { items: [], total: 0 });
  assert.deepEqual(normalizeGroupChatComplianceReportList({ items: [complianceReportFixture], total: 1 })?.items[0], complianceReportFixture);
  assert.equal(normalizeGroupChatComplianceReportList({ items: [complianceReportFixture], total: 0 }), null);
  assert.equal(normalizeGroupChatComplianceReportList({ items: "not-an-array", total: 0 }), null);
  assert.equal(normalizeGroupChatComplianceReport({ ...complianceReportFixture, status: "unknown" }), null);
  assert.equal(normalizeGroupChatComplianceReport({ ...complianceReportFixture, conversation_id: "group-1" }), null);
});

test("Compliance navigation follows the existing tenant admin convention", () => {
  const adminRoles: AuthRoles = { tenantRole: "tenant_admin", tenantSlug: "clinic", tenantName: "Clinic", userRole: "", tenantRbacRoles: [], tenantPermissions: [], knowledgeRoles: [], canInviteUsers: false };
  const internalRoles: AuthRoles = { ...adminRoles, tenantRole: "internal_user" };
  assert.equal(canAccessGroupChatComplianceReports(adminRoles), true);
  assert.equal(canAccessGroupChatComplianceReports(internalRoles), false);
  assert.equal(canAccessGroupChatComplianceReports(null), false);
});

test("Event Group creation is limited to tenant administrators", () => {
  const ownerRoles: AuthRoles = { tenantRole: "tenant_owner", tenantSlug: "clinic", tenantName: "Clinic", userRole: "", tenantRbacRoles: [], tenantPermissions: [], knowledgeRoles: [], canInviteUsers: false };
  const adminRoles: AuthRoles = { ...ownerRoles, tenantRole: "tenant_admin" };
  const providerRoles: AuthRoles = { ...ownerRoles, tenantRole: "internal_user" };
  assert.equal(canCreateEventGroup(ownerRoles), true);
  assert.equal(canCreateEventGroup(adminRoles), true);
  assert.equal(canCreateEventGroup(providerRoles), false);
  assert.equal(canCreateEventGroup(null), false);
});

test("Legal Hold state preserves booleans and keeps malformed values unknown", () => {
  assert.equal(normalizeGroupChatLegalHoldState(true), true);
  assert.equal(normalizeGroupChatLegalHoldState(false), false);
  assert.equal(normalizeGroupChatLegalHoldState(undefined), null);
  assert.equal(normalizeGroupChatLegalHoldState("false"), null);
  assert.equal(normalizeGroupChatLegalHoldState({ value: true }), null);
  assert.equal(canManageGroupChatLegalHold({ can_set_legal_hold: true }, false, false), true);
  assert.equal(canManageGroupChatLegalHold({ can_set_legal_hold: false }, false, false), false);
  assert.equal(canManageGroupChatLegalHold({ can_set_legal_hold: null }, false, false), false);
  assert.equal(canManageGroupChatLegalHold({ can_set_legal_hold: true }, null, false), false);
  assert.equal(canManageGroupChatLegalHold({ can_set_legal_hold: true }, true, true), false);
  assert.equal(shouldShowGroupChatLegalHoldNotice(true), true);
  assert.equal(shouldShowGroupChatLegalHoldNotice(false), false);
  assert.equal(shouldShowGroupChatLegalHoldNotice(null), false);
  assert.equal(canSendGroupChatMessage("open", true), true);
  assert.equal(canSendGroupChatMessage("open", false), false);
});

test("Legal Hold request builders enforce the reason boundaries and documented methods", () => {
  const groupId = "253b5556-eed4-4093-a3e6-d4fdf5f0bd5d";
  assert.equal(buildGroupChatLegalHoldPath(` ${groupId} `), `/${groupId}/legal-hold`);
  assert.equal(buildGroupChatLegalHoldPath("not-a-uuid"), null);
  assert.equal(buildGroupChatLegalHoldPath(`${groupId}/other`), null);
  assert.equal(buildGroupChatLegalHoldPayload("ab"), null);
  assert.deepEqual(buildGroupChatLegalHoldPayload("abc"), { reason: "abc" });
  assert.deepEqual(buildGroupChatLegalHoldPayload("  valid reason  "), { reason: "valid reason" });
  assert.equal(buildGroupChatLegalHoldPayload("x".repeat(500))?.reason.length, 500);
  assert.equal(buildGroupChatLegalHoldPayload("x".repeat(501)), null);
  const postRequest = buildGroupChatLegalHoldRequest(groupId, "POST", "Preserve records");
  const deleteRequest = buildGroupChatLegalHoldRequest(groupId, "DELETE");
  assert.deepEqual(postRequest, { path: `/${groupId}/legal-hold`, method: "POST", body: { reason: "Preserve records" } });
  assert.deepEqual(deleteRequest, { path: `/${groupId}/legal-hold`, method: "DELETE" });
  assert.equal("body" in deleteRequest!, false);
  const resolvedPostPath = `/groups${postRequest!.path}`;
  const resolvedDeletePath = `/groups${deleteRequest!.path}`;
  assert.equal(resolvedPostPath, `/groups/${groupId}/legal-hold`);
  assert.equal(resolvedDeletePath, `/groups/${groupId}/legal-hold`);
  assert.equal((resolvedPostPath.match(/\/groups\//g) ?? []).length, 1);
  assert.equal((resolvedDeletePath.match(/\/groups\//g) ?? []).length, 1);
  assert.equal(buildGroupChatLegalHoldRequest("not-a-uuid", "POST", "Preserve records"), null);
});
