"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@ihp/auth";
import { useTranslation } from "react-i18next";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createGroupChatReport, downloadGroupChatAttachment, editGroupChatMessage, getGroupChatMessageReadStatus, getGroupChatMessageReactionDetails, getGroupChatReactions, hideGroupChatMessage, listGroupChatMessages, listGroupChatPinnedMessages, markGroupChatRead, pinGroupChatMessage, replaceGroupChatMessageReaction, retractGroupChatMessage, sendGroupChatAttachmentMessage, sendGroupChatTextMessage, unpinGroupChatMessage, uploadGroupChatAttachment } from "./group-chat/group-chat.service";
import { groupChatReadStatusQueryKey, mergeGroupChatReadStatusCache, reconcileGroupChatReadState, resolveGroupChatReadThroughBoundary, shouldForceGroupChatReadStatusRefresh, shouldQueueGroupChatReadStatuses, shouldReconcileGroupChatReadAfterReconnect, type GroupChatReadReconciliationState } from "./group-chat/group-chat-read-state";
import { buildEditGroupChatMessagePayload, buildGroupChatReportPayload, canDisplayGroupChatHistory, canEditGroupChatMessage, canHideGroupChatMessage, canPinGroupChatMessage, canReactToGroupChatMessage, canReplyToGroupChatMessage, canReportGroupChatMessage, canRetractGroupChatMessage, canSendGroupChatMessage, canShowGroupChatReadStatusIndicator, formatGroupChatAttachmentSummary, getGroupChatMessageDisplayText, getGroupChatPostingRestrictionState, getGroupChatReadStatusMembers, getGroupChatReadStatusTickState, getGroupChatReadSummaryTickState, getGroupChatReplyPreview, getGroupChatReplyReferencePreview, groupChatReactionDetailsQueryKey, groupGroupChatReactionDetailsByEmoji, GROUP_CHAT_REPORT_REASONS, mergeGroupChatMessagePages, normalizeGroupChatReactionCounts, resolveGroupChatAttachmentMetadata, shouldFetchGroupChatMemberOnlyResources, shouldFetchGroupChatMessageReadStatus, shouldFetchGroupChatMessageReadStatusOnDemand } from "./group-chat-models";
import { getGroupChatScrollTopAfterPrepend, isGroupChatNearBottom, shouldFollowGroupChatLatest, shouldScrollGroupChatToLatestOnEntry, GROUP_CHAT_SCROLL_TOP_THRESHOLD, type GroupChatScrollMetrics } from "./group-chat-scroll";
import { createBrowserGroupChatSpeechRecognition, createGroupChatSpeechController, toggleGroupChatSpeech, type GroupChatSpeechController, type GroupChatSpeechError } from "./group-chat-speech";
import { GroupChatAudioPlayer, GroupChatVoiceComposer } from "./GroupChatVoiceMessage";
import GroupChatMessageHeader from "./GroupChatMessageHeader";
import { GroupChatAnchoredPopup } from "./GroupChatAnchoredPopup";
import { GroupChatReadStatusContent } from "./GroupChatReadStatusContent";
import { dismissGroupChatPopup, isGroupChatReactionDetailsOpen, toggleGroupChatPopup } from "./group-chat-popup-position";
import { getGroupChatCenteredScrollTop, getGroupChatPinnedListMaxHeight, getGroupChatPinnedNavigationStage, GROUP_CHAT_PINNED_HIGHLIGHT_MS } from "./group-chat-pinned-navigation";
import { canSubmitGroupChatText, handleGroupChatComposerKeyDown } from "./group-chat-composer";
import { getGroupChatMessageSendRefreshKeys } from "./group-chat-list-search";
import { groupChatMyReportsQueryKeyPrefix } from "./group-chat-my-reports";
import { formatGroupChatMessageTimestamp, getGroupChatMessageDateSeparatorKeys } from "./group-chat-timestamps";
import type { GroupChatAttachment, GroupChatAttachmentType, GroupChatMember, GroupChatMessage, GroupChatMessageReadStatus, GroupChatReactionDetail, GroupChatReactionDetailsResponse, GroupChatReadSummary, GroupChatReactionSettings } from "./group-chat/group-chat.types";
import type { GroupChatReadStatusMember } from "./group-chat-models";

type Props = {
  groupId: string;
  userScope: string;
  tenantScope: string;
  groupStatus: string | null;
  groupKind: string | null;
  memberDirectory: readonly GroupChatMember[];
  canPost: boolean | null;
  postingMuted: boolean | null;
  canHideMessages: boolean | null;
  canPinMessages: boolean | null;
  canReport: boolean | null;
  readOnly?: boolean;
  currentMemberKind: string | null;
  currentMemberStatus: string | null;
  lifecycleRefreshPending?: boolean;
  readStatusRefreshKey: number;
  reconnectRefreshKey: number;
  readThroughMessageId: string | null;
  conversationEntryKey?: number;
  onOpenSubmittedReports?: (reportId?: string) => void;
};

type GroupChatContextualOverlay = { kind: "menu" | "reaction" | "reaction-details" | "read-status"; messageId: string };

const messageKey = (groupId: string) => ["group-chat", "messages", groupId];
const pinnedKey = (groupId: string) => ["group-chat", "pinned", groupId];
const readStatusKey = (groupId: string, userScope: string, tenantScope: string, messageId: string) => `${userScope}:${tenantScope}:${groupId}:${messageId}`;
const READ_STATUS_AUTO_CONCURRENCY = 2;

function mergeGroupChatReactionDetailsPages(pages: readonly GroupChatReactionDetailsResponse[]): GroupChatReactionDetail[] {
  const seen = new Set<string>();
  const items: GroupChatReactionDetail[] = [];
  for (const page of pages) {
    for (const item of page.items) {
      const key = `${item.user_id}:${item.emoji}:${item.reacted_at}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
    }
  }
  return items;
}

type EditVariables = { groupId: string; messageId: string; content: string };
type MessageActionVariables = { groupId: string; messageId: string };
type HideVariables = MessageActionVariables & { reason: string };
type ReportVariables = MessageActionVariables & { reason: string; details: string };
type SendVariables = { content: string; replyToId?: string };
type AttachmentUploadVariables = { groupId: string; file: File; attachmentType: GroupChatAttachmentType };
type AttachmentSendVariables = { groupId: string; attachment: GroupChatAttachment };
type ReactionVariables = { groupId: string; messageId: string; emoji: string; currentReactions: readonly string[] };
type PinVariables = { groupId: string; messageId: string; pinned: boolean };

function getGroupChatAttachmentType(file: File): GroupChatAttachmentType {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("video/")) return "video";
  return "document";
}

function getMessageAttachmentFileName(message: GroupChatMessage): string {
  return message.file_name?.trim() || message.filename?.trim() || message.attachment?.file_name?.trim() || message.attachment?.filename?.trim() || "Attachment";
}

function getMessageAttachmentType(message: GroupChatMessage): string {
  return message.attachment?.attachment_type?.trim().toLowerCase() || message.message_type.trim().toLowerCase();
}

function GroupChatAttachmentMessage({ message }: { message: GroupChatMessage }) {
  const { t } = useTranslation("groupChatSpeech");
  const attachmentId = message.attachment_id;
  const attachmentType = getMessageAttachmentType(message);
  const isImage = attachmentType === "image" || message.mime_type?.toLowerCase().startsWith("image/") || message.attachment?.mime_type?.toLowerCase().startsWith("image/");
  const isAudio = attachmentType === "audio" || message.message_type.trim().toLowerCase() === "audio";
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState(() => resolveGroupChatAttachmentMetadata(message));

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (!attachmentId || isAudio) return undefined;

    void downloadGroupChatAttachment(attachmentId).then((response) => {
      if (!active) return;
      setMetadata(resolveGroupChatAttachmentMetadata(message, response));
      if (!isImage) return;
      if (response.blob.size === 0) throw new Error("empty attachment");
      objectUrl = window.URL.createObjectURL(response.blob);
      setPreviewUrl(objectUrl);
    }).catch(() => {
      if (active && isImage) setPreviewError("Image preview unavailable");
    });

    return () => {
      active = false;
      if (objectUrl) window.URL.revokeObjectURL(objectUrl);
    };
  }, [attachmentId, isAudio, isImage, message]);

  const openAttachment = async (download: boolean) => {
    if (!attachmentId) return;
    try {
      const response = await downloadGroupChatAttachment(attachmentId);
      setMetadata(resolveGroupChatAttachmentMetadata(message, response));
      const objectUrl = window.URL.createObjectURL(response.blob);
      if (download) {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = response.fileName || getMessageAttachmentFileName(message);
        anchor.rel = "noreferrer";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } else {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
      }
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      setPreviewError("Attachment could not be opened right now");
    }
  };

  const hasFileName = metadata.file_name !== "Attachment";
  const voiceLabel = t("voice.previewTitle");
  const audioAriaLabel = hasFileName ? `${voiceLabel}: ${metadata.file_name}` : voiceLabel;

  return <div className={isAudio ? "mt-1 w-full max-w-[min(100%,42rem)] min-w-0 overflow-hidden rounded-xl border border-[#d7e5df] bg-[#f8fbf9] p-2 text-[#16332b]" : "mt-1 max-w-[320px] rounded-xl border border-[#d7e5df] bg-[#f8fbf9] p-2 text-[#16332b]"}>
    {isImage && previewUrl ? <img src={previewUrl} alt={getMessageAttachmentFileName(message)} className="max-h-56 w-full rounded-lg object-contain" onError={() => { setPreviewUrl(null); setPreviewError("Image preview unavailable"); }} /> : null}
    {isAudio ? <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="min-w-0 flex-1 basis-44">
        <span className="shrink-0 rounded-full bg-[#e8f6ee] px-2 py-1 text-[10px] font-semibold text-[#1f6a58]">{voiceLabel}</span>
        <span className="min-w-0 truncate text-xs font-semibold" title={hasFileName ? metadata.file_name : undefined} aria-label={hasFileName ? metadata.file_name : undefined}>{metadata.file_name}</span>
        <p className="mt-1 truncate text-[11px] text-[#52736a]" title={attachmentId ? formatGroupChatAttachmentSummary(metadata) : "File unavailable"}>{attachmentId ? formatGroupChatAttachmentSummary(metadata) : "File unavailable"}</p>
      </div>
      {attachmentId ? <div className="min-w-0 flex-[1.6_1_18rem]"><GroupChatAudioPlayer key={attachmentId} attachmentId={attachmentId} label={audioAriaLabel} /></div> : null}
      <div className="flex shrink-0 gap-1.5">
        <button type="button" disabled={!attachmentId} onClick={() => void openAttachment(false)} className="whitespace-nowrap rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-[#1f6a58] shadow-sm disabled:opacity-50">Open</button>
        <button type="button" disabled={!attachmentId} onClick={() => void openAttachment(true)} className="whitespace-nowrap rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-[#1f6a58] shadow-sm disabled:opacity-50">Download</button>
      </div>
    </div> : null}
    {isImage && !previewUrl && !previewError ? <p className="px-1 py-3 text-xs text-[#52736a]">Loading image preview...</p> : null}
    {previewError ? <p className="px-1 py-1 text-xs text-[#8f3b2f]">{previewError}</p> : null}
    {!isAudio ? <div className="mt-1 flex items-center justify-between gap-2">
      <div className="min-w-0"><p className="truncate text-xs font-semibold">{metadata.file_name}</p><p className="text-[11px] text-[#52736a]">{attachmentId ? formatGroupChatAttachmentSummary(metadata) : "File unavailable"}</p></div>
      <div className="flex shrink-0 gap-1.5"><button type="button" disabled={!attachmentId} onClick={() => void openAttachment(false)} className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-[#1f6a58] shadow-sm disabled:opacity-50">Open</button><button type="button" disabled={!attachmentId} onClick={() => void openAttachment(true)} className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-[#1f6a58] shadow-sm disabled:opacity-50">Download</button></div>
    </div> : null}
    {message.content?.trim() ? <p className="mt-2 whitespace-pre-wrap break-words text-[13px]">{message.content}</p> : null}
  </div>;
}

type MessageAction = "reply" | "edit" | "retract" | "hide" | "report" | "pin" | "unpin" | "read-status";

function getPinnedMessagePreview(message: GroupChatMessage): string {
  if (message.status.trim().toLowerCase() !== "visible") return "Original message unavailable.";
  if (message.attachment_id) {
    const type = getMessageAttachmentType(message);
    if (type === "audio") {
      const fileName = resolveGroupChatAttachmentMetadata(message).file_name;
      return fileName === "Attachment" ? "Audio attachment" : fileName;
    }
    return `${type.charAt(0).toUpperCase()}${type.slice(1)} attachment`;
  }
  return getGroupChatMessageDisplayText(message);
}

type ReactionControlsProps = {
  message: GroupChatMessage;
  settings: GroupChatReactionSettings | null;
  pickerOpen: boolean;
  detailsOpen: boolean;
  canViewDetails: boolean;
  mutationPending: boolean;
  onTogglePicker: () => void;
  onToggleReaction: (emoji: string) => void;
  onOpenReactionDetails: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  detailsTriggerRef: RefObject<HTMLButtonElement | null>;
};

function GroupChatReactionControls({ message, settings, pickerOpen, detailsOpen, canViewDetails, mutationPending, onTogglePicker, onToggleReaction, onOpenReactionDetails, triggerRef, detailsTriggerRef }: ReactionControlsProps) {
  const counts = normalizeGroupChatReactionCounts(message.reactions);
  const entries = Object.entries(counts);
  const canControl = settings?.enabled === true && settings.emojis.length > 0 && canReactToGroupChatMessage(message);
  if (message.status.trim().toLowerCase() !== "visible") return null;
  if (!canControl && entries.length === 0) return null;
  const selected = new Set(message.my_reactions);
  return <div className="mt-1 flex flex-wrap items-center gap-0.5" aria-label="Message reactions">
    {entries.map(([emoji, count]) => {
      const isSelected = selected.has(emoji);
      const canToggleExisting = canControl && (settings?.emojis.includes(emoji) || isSelected);
      return canToggleExisting ? <button key={emoji} type="button" disabled={mutationPending} aria-pressed={isSelected} onClick={() => onToggleReaction(emoji)} className={`rounded-full border px-1.5 py-0.5 text-[11px] transition ${isSelected ? "border-[#1f6a58] bg-[#d8f3e4] text-[#16332b]" : "border-[#d7e5df] bg-white/80 text-[#52736a]"} disabled:opacity-50`}>{emoji} {count}</button> : <span key={emoji} className="rounded-full border border-[#d7e5df] bg-white/70 px-1.5 py-0.5 text-[11px] text-[#52736a]">{emoji} {count}</span>;
    })}
    {canViewDetails && entries.length > 0 ? <button ref={detailsTriggerRef} type="button" aria-label="View reaction members" title="View reaction members" aria-haspopup="dialog" aria-expanded={detailsOpen} onClick={onOpenReactionDetails} className="rounded-full border border-[#d7e5df] bg-white/80 px-1.5 py-0.5 text-[11px] font-semibold text-[#52736a] hover:border-[#1f6a58] hover:text-[#1f6a58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58]">ⓘ</button> : null}
    {canControl ? <button ref={triggerRef} type="button" aria-label="Add reaction" aria-haspopup="menu" aria-expanded={pickerOpen} disabled={mutationPending} onClick={onTogglePicker} className="rounded-full border border-[#d7e5df] bg-white/80 px-1.5 py-0.5 text-[11px] font-semibold text-[#52736a] hover:border-[#1f6a58] hover:text-[#1f6a58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] disabled:opacity-50">+</button> : null}
  </div>;
}

type MessageBubbleProps = {
  message: GroupChatMessage;
  isOwnMessage: boolean;
  isFirstUnread: boolean;
  actions: readonly MessageAction[];
  menuOpen: boolean;
  pendingAction: MessageAction | null;
  editMode: boolean;
  editDraft: string;
  editError: string | null;
  hideReason: string;
  mutationPending: boolean;
  replyTarget: GroupChatMessage | null;
  highlighted: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onCloseReactionPicker: () => void;
  onSelectAction: (action: MessageAction) => void;
  onReplyReference: (messageId: string) => void;
  onEditDraftChange: (value: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onHideReasonChange: (value: string) => void;
  onConfirmAction: () => void;
  onCancelAction: () => void;
  reactionSettings: GroupChatReactionSettings | null;
  readOnly: boolean;
  reactionPickerOpen: boolean;
  reactionDetailsOpen: boolean;
  reactionDetailsLoading: boolean;
  reactionDetailsError: boolean;
  reactionDetailsItems: readonly GroupChatReactionDetail[];
  reactionDetailsHasNextPage: boolean;
  reactionDetailsLoadingMore: boolean;
  reactionMutationPending: boolean;
  onToggleReactionPicker: () => void;
  onToggleReaction: (emoji: string) => void;
  onOpenReactionDetails: () => void;
  onCloseReactionDetails: () => void;
  onRetryReactionDetails: () => void;
  onLoadMoreReactionDetails: () => void;
  readStatusEligible: boolean;
  readStatusOpen: boolean;
  readStatus: GroupChatMessageReadStatus | null;
  readSummary: GroupChatReadSummary | null;
  readStatusLoading: boolean;
  readStatusError: boolean;
  readStatusNames: readonly string[];
  readStatusMembers: readonly GroupChatReadStatusMember[];
  onToggleReadStatus: () => void;
  onRetryReadStatus: () => void;
  onCloseReadStatus: () => void;
  messageRef?: (node: HTMLElement | null) => void;
  popupBoundaryRef: RefObject<HTMLElement | null>;
};

function MessageBubble({ message, isOwnMessage, isFirstUnread, actions, menuOpen, pendingAction, editMode, editDraft, editError, hideReason, mutationPending, replyTarget, highlighted, onToggleMenu, onCloseMenu, onCloseReactionPicker, onSelectAction, onReplyReference, onEditDraftChange, onSaveEdit, onCancelEdit, onHideReasonChange, onConfirmAction, onCancelAction, reactionSettings, readOnly, reactionPickerOpen, reactionDetailsOpen, reactionDetailsLoading, reactionDetailsError, reactionDetailsItems, reactionDetailsHasNextPage, reactionDetailsLoadingMore, reactionMutationPending, onToggleReactionPicker, onToggleReaction, onOpenReactionDetails, onCloseReactionDetails, onRetryReactionDetails, onLoadMoreReactionDetails, readStatusEligible, readStatusOpen, readStatus, readSummary, readStatusLoading, readStatusError, readStatusNames, readStatusMembers, onToggleReadStatus, onRetryReadStatus, onCloseReadStatus, messageRef, popupBoundaryRef }: MessageBubbleProps) {
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const reactionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const reactionDetailsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const readStatusTriggerRef = useRef<HTMLButtonElement | null>(null);
  const isSystemMessage = message.message_type.trim().toLowerCase() === "system";
  const status = message.status.trim().toLowerCase();
  const unavailable = status === "retracted" || status === "removed_by_admin";
  const timestamp = formatGroupChatMessageTimestamp(message.created_at);
  const readStatusTickState = readSummary ? getGroupChatReadSummaryTickState(readSummary) : getGroupChatReadStatusTickState(readStatus);
  const readStatusTick = readStatusTickState === "unknown" ? "·" : readStatusTickState === "single" ? "✓" : "✓✓";
  const readStatusTickClass = readStatusTickState === "double-blue" ? "text-[#7dd3fc]" : readStatusTickState === "double-neutral" ? "text-[#cbd5d1]" : readStatusTickState === "unknown" ? "text-[#9bb3aa]" : "text-[#d8f3e4]";
  const messageClasses = `max-w-[85%] rounded-2xl px-2.5 py-1.5 text-sm shadow-sm ${actions.length > 0 ? "pr-12" : ""} ${highlighted ? "ring-2 ring-[#f0b429]" : ""} ${isOwnMessage ? "bg-[#1f6a58] text-white" : "border border-[#e1ebe6] bg-white text-[#16332b]"}`;
  const menuLabel = pendingAction === "retract" ? "Retract this message?" : pendingAction === "hide" ? "Hide this message?" : pendingAction === "report" ? "Report this message?" : null;
  useEffect(() => {
    if (!menuOpen || !pendingAction) return undefined;
    const frameId = window.requestAnimationFrame(() => {
      document.getElementById(`group-message-menu-${message.id}`)?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [menuOpen, message.id, pendingAction]);
  return <div className="group">
    {isFirstUnread ? <div className="my-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#1f6a58]"><span className="h-px flex-1 bg-[#b7dfc7]" />Unread messages<span className="h-px flex-1 bg-[#b7dfc7]" /></div> : null}
    {isSystemMessage ? <div className="flex flex-col items-center justify-center py-0.5">
      <article className="inline-flex max-w-[90%] items-center gap-2 rounded-full bg-[#e8f6ee] px-3 py-1 text-center text-xs text-[#52736a] shadow-sm">
        <p className={unavailable ? "italic opacity-80" : "break-words"}>{getGroupChatMessageDisplayText(message)}</p>
        <time className="shrink-0 text-[10px] text-[#7f9d94]" dateTime={message.created_at} title={timestamp.fullTime} aria-label={`Sent ${timestamp.fullTime}`}>{timestamp.compactTime}</time>
      </article>
    </div> : null}
    {!isSystemMessage ? <div className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
      <div className="flex w-fit max-w-full flex-col">
      <article ref={messageRef} data-group-message-id={message.id} className={`relative ${messageClasses}`}>
        {actions.length > 0 ? <div className="absolute right-1 top-1 z-10">
          <button ref={menuTriggerRef} type="button" aria-label={`Message actions for ${message.sender_name}`} aria-haspopup="menu" aria-expanded={menuOpen} aria-controls={`group-message-menu-${message.id}`} title="Message actions" disabled={mutationPending} onClick={onToggleMenu} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#52736a] opacity-75 shadow-sm transition-opacity hover:bg-white hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-40"><svg aria-hidden="true" viewBox="0 0 18 6" className="h-2.5 w-4" fill="currentColor"><circle cx="3" cy="3" r="1.5" /><circle cx="9" cy="3" r="1.5" /><circle cx="15" cy="3" r="1.5" /></svg></button>
        </div> : null}
        <GroupChatMessageHeader senderName={message.sender_name} isOwnMessage={isOwnMessage} isEdited={message.is_edited} isPinned={message.pinned} unavailable={unavailable} createdAt={message.created_at} compactTime={timestamp.compactTime} fullTime={timestamp.fullTime} readStatusEligible={readStatusEligible} hasReadStatus={Boolean(readStatus || readSummary)} readStatusOpen={readStatusOpen} readStatusTick={readStatusTick} readStatusTickClass={readStatusTickClass} readStatusTriggerRef={readStatusTriggerRef} onToggleReadStatus={onToggleReadStatus} />
        {!unavailable && message.reply_to ? <div className={`mb-1.5 border-l-2 pl-2 text-xs ${isOwnMessage ? "border-[#d8f3e4] text-[#e5f8eb]" : "border-[#8ccaa2] text-[#52736a]"}`}>
          {replyTarget ? <button type="button" onClick={() => onReplyReference(message.reply_to!.id)} className="block max-w-full text-left hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8f3e4]"><span className={`block truncate font-semibold ${isOwnMessage ? "text-white" : "text-[#1f6a58]"}`}>{message.reply_to.sender_name}</span><span className="block truncate">{getGroupChatReplyReferencePreview(message.reply_to, replyTarget)}</span></button> : <div><span className={`block truncate font-semibold ${isOwnMessage ? "text-white" : "text-[#1f6a58]"}`}>{message.reply_to.sender_name}</span><span className="block truncate">{getGroupChatReplyReferencePreview(message.reply_to)}</span></div>}
        </div> : null}
        {editMode ? <div><label className="sr-only" htmlFor={`edit-group-message-${message.id}`}>Edit message</label><textarea id={`edit-group-message-${message.id}`} value={editDraft} onChange={(event) => onEditDraftChange(event.target.value)} disabled={mutationPending} className="min-h-20 w-full resize-y rounded-lg border border-[#b7dfc7] bg-white p-2 text-sm text-[#16332b] outline-none focus:border-[#1f6a58]" />{editError ? <p className="mt-1 text-xs text-[#b42318]" role="alert">{editError}</p> : null}<div className="mt-2 flex gap-2"><button type="button" disabled={mutationPending || !editDraft.trim()} onClick={onSaveEdit} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50">{mutationPending ? "Saving..." : "Save"}</button><button type="button" disabled={mutationPending} onClick={onCancelEdit} className="rounded-full border border-white/70 px-3 py-1.5 text-xs font-semibold text-current">Cancel</button></div></div> : unavailable ? <p className="italic opacity-80">{getGroupChatMessageDisplayText(message)}</p> : message.attachment_id ? <GroupChatAttachmentMessage message={message} /> : <div className="flex flex-wrap items-end gap-x-1.5 gap-y-1"><p className="min-w-0 flex-[1_1_auto] whitespace-pre-wrap break-words">{getGroupChatMessageDisplayText(message)}</p><GroupChatReactionControls message={message} settings={reactionSettings} pickerOpen={reactionPickerOpen} detailsOpen={reactionDetailsOpen} canViewDetails={!readOnly} mutationPending={reactionMutationPending} onTogglePicker={onToggleReactionPicker} onToggleReaction={onToggleReaction} onOpenReactionDetails={onOpenReactionDetails} triggerRef={reactionTriggerRef} detailsTriggerRef={reactionDetailsTriggerRef} /></div>}
        {editMode || unavailable || message.attachment_id ? <GroupChatReactionControls message={message} settings={reactionSettings} pickerOpen={reactionPickerOpen} detailsOpen={reactionDetailsOpen} canViewDetails={!readOnly} mutationPending={reactionMutationPending} onTogglePicker={onToggleReactionPicker} onToggleReaction={onToggleReaction} onOpenReactionDetails={onOpenReactionDetails} triggerRef={reactionTriggerRef} detailsTriggerRef={reactionDetailsTriggerRef} /> : null}
        {readStatusOpen ? <GroupChatAnchoredPopup anchorRef={readStatusTriggerRef} boundaryRef={popupBoundaryRef} alignment="end" className="w-64 rounded-xl border border-[#d7e5df] bg-white p-3 text-left text-[#16332b] shadow-lg" id={`group-read-status-${message.id}`} role="dialog" ariaLabel="Read status" onDismiss={onCloseReadStatus}>
          <div className="flex items-start justify-between gap-3"><p className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Read status</p><button type="button" aria-label="Close read status" onClick={onCloseReadStatus} className="rounded-full px-1 text-sm text-[#52736a] hover:bg-[#e8f6ee]">×</button></div>
          <GroupChatReadStatusContent readSummary={readSummary} readStatus={readStatus} readStatusLoading={readStatusLoading} readStatusError={readStatusError} readStatusNames={readStatusNames} readStatusMembers={readStatusMembers} onRetryReadStatus={onRetryReadStatus} />
        </GroupChatAnchoredPopup> : null}
      </article>
      {menuOpen ? <GroupChatAnchoredPopup anchorRef={menuTriggerRef} boundaryRef={popupBoundaryRef} alignment={isOwnMessage ? "end" : "start"} className="w-56 rounded-xl border border-[#d7e5df] bg-white p-2 text-sm text-[#16332b] shadow-xl" id={`group-message-menu-${message.id}`} role="menu" ariaLabel="Message actions" onDismiss={onCloseMenu}>
        {pendingAction === null ? actions.map((action) => <button key={action} type="button" role="menuitem" onClick={() => onSelectAction(action)} className="block w-full rounded-lg px-3 py-2 text-left font-semibold hover:bg-[#e8f6ee] focus-visible:bg-[#e8f6ee] focus-visible:outline-none">{action === "reply" ? "Reply to message" : action === "edit" ? "Edit message" : action === "retract" ? "Retract message" : action === "hide" ? "Hide message" : action === "report" ? "Report message" : action === "pin" ? "Pin message" : action === "unpin" ? "Unpin message" : "Read status"}</button>) : <div>
          <p className="px-2 py-1 font-semibold">{menuLabel}</p>
          {pendingAction === "retract" ? <p className="px-2 py-1 text-xs text-[#52736a]">The original message will remain available for audit and will no longer be visible here.</p> : pendingAction === "report" ? <label className="mt-2 block px-2 text-xs font-semibold text-[#52736a]">Reason<select required value={hideReason} onChange={(event) => onHideReasonChange(event.target.value)} disabled={mutationPending} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-sm font-normal text-[#16332b] outline-none focus:border-[#1f6a58]"><option value="">Select a reason</option>{GROUP_CHAT_REPORT_REASONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label> : <label className="mt-2 block px-2 text-xs font-semibold text-[#52736a]">Reason<textarea value={hideReason} maxLength={255} onChange={(event) => onHideReasonChange(event.target.value)} disabled={mutationPending} className="mt-1 min-h-20 w-full rounded-lg border border-[#d7e5df] p-2 text-sm font-normal text-[#16332b] outline-none focus:border-[#1f6a58]" /></label>}
          <div className="mt-2 flex gap-2 px-2 pb-1"><button type="button" disabled={mutationPending || ((pendingAction === "hide" || pendingAction === "report") && !hideReason.trim())} onClick={onConfirmAction} className="rounded-full bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{mutationPending ? pendingAction === "retract" ? "Retracting..." : pendingAction === "hide" ? "Hiding..." : "Submitting..." : "Confirm"}</button><button type="button" disabled={mutationPending} onClick={onCancelAction} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#16332b]">Cancel</button></div>
        </div>}
      </GroupChatAnchoredPopup> : null}
      {reactionPickerOpen && reactionSettings?.enabled ? <GroupChatAnchoredPopup anchorRef={reactionTriggerRef} boundaryRef={popupBoundaryRef} className="w-56 rounded-xl border border-[#d7e5df] bg-white p-2 shadow-xl" id={`group-reaction-picker-${message.id}`} role="menu" ariaLabel="Available reactions" onDismiss={onCloseReactionPicker}>
        <div className="flex flex-wrap gap-1">{reactionSettings.emojis.map((emoji) => { const isSelected = message.my_reactions.includes(emoji); return <button key={emoji} type="button" role="menuitemcheckbox" aria-label={isSelected ? `Remove ${emoji} reaction` : `React with ${emoji}`} aria-checked={isSelected} disabled={reactionMutationPending} onClick={() => onToggleReaction(emoji)} className={`rounded-lg px-2 py-1 text-base hover:bg-[#e8f6ee] ${isSelected ? "bg-[#d8f3e4]" : ""}`}>{emoji}</button>; })}</div>
      </GroupChatAnchoredPopup> : null}
      {reactionDetailsOpen ? <GroupChatAnchoredPopup anchorRef={reactionDetailsTriggerRef} boundaryRef={popupBoundaryRef} alignment="end" className="w-72 rounded-xl border border-[#d7e5df] bg-white p-3 text-left text-[#16332b] shadow-xl" id={`group-reaction-details-${message.id}`} role="dialog" ariaLabel="Reaction members" onDismiss={onCloseReactionDetails}>
        <div className="flex items-start justify-between gap-3"><p className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Reaction members</p><button type="button" aria-label="Close reaction members" onClick={onCloseReactionDetails} className="rounded-full px-1 text-sm text-[#52736a] hover:bg-[#e8f6ee]">×</button></div>
        {reactionDetailsLoading ? <p className="mt-2 text-xs text-[#52736a]" role="status">Loading reaction members...</p> : reactionDetailsError ? <div className="mt-2 text-xs text-[#7a271a]" role="alert"><p>Reaction members are unavailable right now.</p><button type="button" onClick={onRetryReactionDetails} className="mt-1 font-semibold underline">Try again</button></div> : reactionDetailsItems.length === 0 ? <p className="mt-2 text-xs text-[#52736a]">No reaction members were returned.</p> : <div className="mt-2 space-y-2">{groupGroupChatReactionDetailsByEmoji(reactionDetailsItems).map((group) => <section key={group.emoji}><p className="text-xs font-semibold text-[#1f6a58]">{group.emoji} <span className="font-normal text-[#52736a]">({group.items.length})</span></p><ul className="mt-1 space-y-1">{group.items.map((item) => <li key={`${item.user_id}:${item.emoji}:${item.reacted_at}`} className="truncate text-xs" title={item.display_name?.trim() || "Name unavailable"}>{item.display_name?.trim() || "Name unavailable"}</li>)}</ul></section>)}</div>}
        {reactionDetailsHasNextPage ? <button type="button" disabled={reactionDetailsLoadingMore} onClick={onLoadMoreReactionDetails} className="mt-3 rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#1f6a58] disabled:opacity-50">{reactionDetailsLoadingMore ? "Loading more..." : "Load more"}</button> : null}
      </GroupChatAnchoredPopup> : null}
      </div>
    </div> : null}
  </div>;
}

/** Renders REST-only Group Chat history and text messaging without using Direct Chat or Socket.IO. */
export default function GroupChatMessages({ groupId, userScope, tenantScope, groupStatus, groupKind, memberDirectory, canPost, postingMuted, canHideMessages, canPinMessages, canReport, readOnly = false, currentMemberKind, currentMemberStatus, lifecycleRefreshPending = false, readStatusRefreshKey, reconnectRefreshKey, readThroughMessageId, conversationEntryKey = 0, onOpenSubmittedReports }: Props) {
  const searchParams = useSearchParams();
  const { userId } = useAuth();
  const { t } = useTranslation("groupChatSpeech");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [speechListening, setSpeechListening] = useState(false);
  const [voiceRecordingActive, setVoiceRecordingActive] = useState(false);
  const [speechError, setSpeechError] = useState<GroupChatSpeechError | null>(null);
  const [speechController] = useState<GroupChatSpeechController>(() =>
    createGroupChatSpeechController({
      createRecognition: createBrowserGroupChatSpeechRecognition,
      onTranscript: setDraft,
      onListeningChange: setSpeechListening,
      onError: setSpeechError,
    }),
  );
  const [readError, setReadError] = useState<string | null>(null);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const initialScrollDone = useRef(false);
  const scrollToBottomOnNextUpdate = useRef(false);
  const previousScroll = useRef<{ height: number; top: number } | null>(null);
  const wasNearBottom = useRef(true);
  const renderedNewestMessageId = useRef<string | null>(null);
  const handledConversationEntryKey = useRef(0);
  const handledNotificationTargetRef = useRef<string | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const replyHighlightTimer = useRef<number | null>(null);
  const [openPopup, setOpenPopup] = useState<GroupChatContextualOverlay | null>(null);
  const [pendingAction, setPendingAction] = useState<{ messageId: string; action: "retract" | "hide" | "report" } | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [hideReason, setHideReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<string | null>(null);
  const [pendingAttachment, setPendingAttachment] = useState<GroupChatAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<GroupChatMessage | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [pinnedPanelOpenConversation, setPinnedPanelOpenConversation] = useState<string | null>(null);
  const [pinnedNavigation, setPinnedNavigation] = useState<{ messageId: string; groupId: string; requestId: number } | null>(null);
  const [pinnedNavigationError, setPinnedNavigationError] = useState<{ groupId: string; message: string } | null>(null);
  const pinnedNavigationRequestRef = useRef(0);
  const pinnedNavigationPageRequestRef = useRef<number | null>(null);
  const [readStatusByMessage, setReadStatusByMessage] = useState<Record<string, GroupChatMessageReadStatus>>({});
  const readStatusQueueRef = useRef<string[]>([]);
  const readStatusInFlightRef = useRef(new Set<string>());
  const readStatusByMessageRef = useRef<Record<string, GroupChatMessageReadStatus>>({});
  const readStatusElementsRef = useRef(new Map<string, HTMLElement>());
  const readStatusObserverRef = useRef<IntersectionObserver | null>(null);
  const readStatusAbortRef = useRef<AbortController | null>(null);
  const readStatusGenerationRef = useRef(0);
  const readStatusReconciliationStateRef = useRef<GroupChatReadReconciliationState>("pending");
  const readStatusRefreshPendingRef = useRef(false);
  const handledReconnectRefreshKey = useRef(reconnectRefreshKey);
  const markReadInFlightRef = useRef<Promise<void> | null>(null);
  const currentGroupIdRef = useRef(groupId);
  const processReadStatusQueueRef = useRef<() => void>(() => undefined);
  const queueReadStatusRef = useRef<(messageId: string, forceRefresh?: boolean) => boolean>(() => false);
  currentGroupIdRef.current = groupId;
  const pinnedConversationKey = `${groupId}:${conversationEntryKey}`;
  const pinnedPanelOpen = pinnedPanelOpenConversation === pinnedConversationKey;
  readStatusByMessageRef.current = readStatusByMessage;
  const groupIsClosed = groupStatus?.trim().toLowerCase() === "closed";
  const postingRestriction = getGroupChatPostingRestrictionState(groupStatus, canPost, postingMuted, lifecycleRefreshPending);
  const effectiveCanPost = readOnly || postingRestriction.blocked ? false : canPost;
  const historyQuery = useInfiniteQuery({
    queryKey: messageKey(groupId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => listGroupChatMessages(groupId, { limit: 50, ...(pageParam ? { cursor: pageParam } : {}), signal }),
    getNextPageParam: (lastPage) => lastPage.has_more && lastPage.next_cursor ? lastPage.next_cursor : undefined,
    retry: false,
  });
  const reactionQuery = useQuery({
    queryKey: ["group-chat", "reactions", groupId],
    queryFn: ({ signal }) => getGroupChatReactions(groupId, signal),
    enabled: shouldFetchGroupChatMemberOnlyResources(groupId, readOnly),
    retry: false,
  });
  const pinnedQuery = useQuery({
    queryKey: pinnedKey(groupId),
    queryFn: ({ signal }) => listGroupChatPinnedMessages(groupId, signal),
    enabled: shouldFetchGroupChatMemberOnlyResources(groupId, readOnly),
    retry: false,
  });
  const pages = historyQuery.data?.pages ?? [];
  const messages = mergeGroupChatMessagePages(pages);
  const reactionDetailsMessageId = openPopup?.kind === "reaction-details" ? openPopup.messageId : null;
  const reactionDetailsMessage = reactionDetailsMessageId ? messages.find((message) => message.id === reactionDetailsMessageId) ?? null : null;
  const reactionDetailsQuery = useInfiniteQuery({
    queryKey: groupChatReactionDetailsQueryKey(groupId, reactionDetailsMessageId ?? ""),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => getGroupChatMessageReactionDetails(groupId, reactionDetailsMessageId!, { page: pageParam, pageSize: 50, signal }),
    getNextPageParam: (lastPage) => lastPage.page * lastPage.page_size < lastPage.total ? lastPage.page + 1 : undefined,
    enabled: shouldFetchGroupChatMemberOnlyResources(groupId, readOnly) && Boolean(reactionDetailsMessageId && reactionDetailsMessage),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const reactionDetailsItems = mergeGroupChatReactionDetailsPages(reactionDetailsQuery.data?.pages ?? []);
  useEffect(() => {
    setOpenPopup((current) => current?.kind === "reaction-details" ? null : current);
  }, [groupId, readOnly]);
  const historicalHistoryVerified = canDisplayGroupChatHistory({ readOnly, isFetchedAfterMount: historyQuery.isFetchedAfterMount, isSuccess: historyQuery.isSuccess, isFetching: historyQuery.isFetching });
  const dateSeparatorKeys = getGroupChatMessageDateSeparatorKeys(messages.map((message) => message.created_at));
  const notificationMessageId = searchParams.get("tab") === "groups" && searchParams.get("groupId") === groupId
    ? searchParams.get("messageId")?.trim() ?? null
    : null;
  const notificationMessageLoaded = notificationMessageId ? messages.some((message) => message.id === notificationMessageId) : false;
  useLayoutEffect(() => {
    if (!notificationMessageId || historyQuery.isPending || !notificationMessageLoaded) return;
    const targetKey = `${groupId}:${notificationMessageId}`;
    if (handledNotificationTargetRef.current === targetKey) return;
    const frameId = window.requestAnimationFrame(() => {
      const target = Array.from(scrollRef.current?.querySelectorAll<HTMLElement>("[data-group-message-id]") ?? [])
        .find((element) => element.dataset.groupMessageId === notificationMessageId);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      handledNotificationTargetRef.current = targetKey;
      setHighlightedMessageId(targetKey);
      if (replyHighlightTimer.current !== null) window.clearTimeout(replyHighlightTimer.current);
      replyHighlightTimer.current = window.setTimeout(() => setHighlightedMessageId(null), 1800);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [groupId, historyQuery.isPending, notificationMessageId, notificationMessageLoaded, messages.length]);
  const firstUnreadMessageId = pages.map((page) => page.first_unread_message_id).find((value): value is string => Boolean(value)) ?? null;
  const readStatusMessageId = openPopup?.kind === "read-status" ? openPopup.messageId : null;
  const selectedReadStatusMessage = readStatusMessageId ? messages.find((message) => message.id === readStatusMessageId) ?? null : null;
  const readStatusAllowed = selectedReadStatusMessage ? canShowGroupChatReadStatusIndicator(selectedReadStatusMessage, userId, groupKind, currentMemberKind, currentMemberStatus) : false;
  const readStatusQuery = useQuery({
    queryKey: groupChatReadStatusQueryKey(groupId, userScope, tenantScope, readStatusMessageId ?? ""),
    queryFn: ({ signal }) => getGroupChatMessageReadStatus(groupId, readStatusMessageId!, signal),
    enabled: shouldFetchGroupChatMessageReadStatusOnDemand(readStatusMessageId, readStatusAllowed),
    staleTime: 5000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const processReadStatusQueue = useCallback(() => {
    const generation = readStatusGenerationRef.current;
    const signal = readStatusAbortRef.current?.signal;
    if (!shouldQueueGroupChatReadStatuses(readStatusReconciliationStateRef.current) || !signal || signal.aborted || currentGroupIdRef.current !== groupId) return;
    while (readStatusInFlightRef.current.size < READ_STATUS_AUTO_CONCURRENCY && readStatusQueueRef.current.length > 0) {
      const messageId = readStatusQueueRef.current.shift();
      if (!messageId) continue;
      const cacheKey = readStatusKey(groupId, userScope, tenantScope, messageId);
      if (readStatusByMessageRef.current[cacheKey] || readStatusInFlightRef.current.has(cacheKey)) continue;
      readStatusInFlightRef.current.add(cacheKey);
      void getGroupChatMessageReadStatus(groupId, messageId, signal).then((status) => {
        if (generation !== readStatusGenerationRef.current || currentGroupIdRef.current !== groupId || status.message_id !== messageId) return;
        queryClient.setQueryData(groupChatReadStatusQueryKey(groupId, userScope, tenantScope, messageId), status);
        setReadStatusByMessage((current) => {
          const next = mergeGroupChatReadStatusCache(current, cacheKey, status);
          readStatusByMessageRef.current = next;
          return next;
        });
      }).catch(() => {
        // Background status failures leave the indicator neutral and are surfaced on demand.
      }).finally(() => {
        if (generation !== readStatusGenerationRef.current) return;
        readStatusInFlightRef.current.delete(cacheKey);
        processReadStatusQueueRef.current();
      });
    }
  }, [groupId, queryClient, tenantScope, userScope]);
  processReadStatusQueueRef.current = processReadStatusQueue;
  const queueReadStatus = useCallback((messageId: string, forceRefresh = false): boolean => {
    if (!shouldQueueGroupChatReadStatuses(readStatusReconciliationStateRef.current)) return false;
    const message = messages.find((candidate) => candidate.id === messageId);
    if (!message || !canShowGroupChatReadStatusIndicator(message, userId, groupKind, currentMemberKind, currentMemberStatus)) return false;
    if (!shouldFetchGroupChatMessageReadStatus(message.read_summary)) return false;
    if (openPopup?.kind === "read-status" && openPopup.messageId === messageId) return false;
    const cacheKey = readStatusKey(groupId, userScope, tenantScope, messageId);
    const statusQueryKey = groupChatReadStatusQueryKey(groupId, userScope, tenantScope, messageId);
    const cachedStatus = readStatusByMessageRef.current[cacheKey] ?? queryClient.getQueryData<GroupChatMessageReadStatus>(statusQueryKey);
    const statusQueryInvalidated = queryClient.getQueryState(statusQueryKey)?.isInvalidated === true;
    if ((!forceRefresh && cachedStatus && !statusQueryInvalidated) || readStatusInFlightRef.current.has(cacheKey) || readStatusQueueRef.current.includes(messageId)) return false;
    readStatusQueueRef.current.push(messageId);
    processReadStatusQueueRef.current();
    return true;
  }, [currentMemberKind, currentMemberStatus, groupId, groupKind, messages, openPopup, queryClient, tenantScope, userId, userScope]);
  queueReadStatusRef.current = queueReadStatus;
  const sendMutation = useMutation({
    mutationFn: ({ content, replyToId }: SendVariables) => sendGroupChatTextMessage(groupId, content, replyToId),
    retry: false,
    onSuccess: async () => {
      setDraft("");
      setReplyingTo(null);
      scrollToBottomOnNextUpdate.current = true;
      await Promise.all(getGroupChatMessageSendRefreshKeys(groupId).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
  const attachmentUploadMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, file, attachmentType }: AttachmentUploadVariables) => uploadGroupChatAttachment(targetGroupId, file, attachmentType),
    retry: false,
    onSuccess: (attachment, variables) => {
      if (variables.groupId !== groupId) return;
      setPendingAttachment(attachment);
      setAttachmentError(null);
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) {
        setPendingAttachment(null);
        setAttachmentError(error.message);
      }
    },
  });
  const attachmentSendMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, attachment }: AttachmentSendVariables) => sendGroupChatAttachmentMessage(targetGroupId, attachment.attachment_type, attachment.id),
    retry: false,
    onSuccess: async (_message, variables) => {
      if (variables.groupId !== groupId) return;
      setAttachmentFile(null);
      setPendingAttachment(null);
      setAttachmentError(null);
      scrollToBottomOnNextUpdate.current = true;
      await Promise.all(getGroupChatMessageSendRefreshKeys(groupId).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) setAttachmentError(`Attachment uploaded, but the message could not be sent: ${error.message}`);
    },
  });
  const refreshMessages = async () => {
    await queryClient.invalidateQueries({ queryKey: messageKey(groupId) });
  };
  const editMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, messageId, content }: EditVariables) => editGroupChatMessage(targetGroupId, messageId, content),
    retry: false,
    onSuccess: async (_message, variables) => {
      if (variables.groupId !== groupId) return;
      setEditingMessageId(null);
      setEditDraft("");
      setEditError(null);
      setActionError(null);
      await refreshMessages();
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) setEditError(error.message);
    },
  });
  const retractMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, messageId }: MessageActionVariables) => retractGroupChatMessage(targetGroupId, messageId),
    retry: false,
    onSuccess: async (_message, variables) => {
      if (variables.groupId !== groupId) return;
        setOpenPopup(dismissGroupChatPopup());
      setPendingAction(null);
      setActionError(null);
      await refreshMessages();
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) setActionError(error.message);
    },
  });
  const hideMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, messageId, reason }: HideVariables) => hideGroupChatMessage(targetGroupId, messageId, reason),
    retry: false,
    onSuccess: async (_message, variables) => {
      if (variables.groupId !== groupId) return;
      setOpenPopup(null);
      setPendingAction(null);
      setHideReason("");
      setActionError(null);
      await refreshMessages();
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) setActionError(error.message);
    },
  });
  const reportMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, messageId, reason, details }: ReportVariables) => {
      const payload = buildGroupChatReportPayload(messageId, reason, details);
      if (!payload) throw new Error("A non-empty report reason is required.");
      return createGroupChatReport(targetGroupId, payload);
    },
    retry: false,
    onSuccess: (report, variables) => {
      if (variables.groupId !== groupId) return;
      setOpenPopup(null);
      setPendingAction(null);
      setHideReason("");
      setActionError("Report submitted. It has not been resolved yet.");
      setSubmittedReportId(report.id);
      void queryClient.invalidateQueries({ queryKey: groupChatMyReportsQueryKeyPrefix(userScope, tenantScope) });
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) setActionError(error.message);
    },
  });
  const reactionMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, messageId, emoji, currentReactions }: ReactionVariables) => replaceGroupChatMessageReaction(targetGroupId, messageId, emoji, currentReactions),
    retry: false,
    onSuccess: async (_result, variables) => {
      if (variables.groupId !== groupId) return;
      setOpenPopup((current) => isGroupChatReactionDetailsOpen(current, variables.messageId) ? current : null);
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: messageKey(groupId), refetchType: "active" }),
        queryClient.invalidateQueries({ queryKey: groupChatReactionDetailsQueryKey(groupId, variables.messageId), exact: true, refetchType: "active" }),
      ]);
    },
    onError: async (error: Error, variables) => {
      if (variables.groupId !== groupId) return;
      setActionError(`Unable to update reaction: ${error.message}`);
      await queryClient.invalidateQueries({ queryKey: messageKey(groupId), refetchType: "active" });
    },
  });
  const pinMutation = useMutation({
    mutationFn: ({ groupId: targetGroupId, messageId, pinned }: PinVariables) => pinned ? pinGroupChatMessage(targetGroupId, messageId) : unpinGroupChatMessage(targetGroupId, messageId),
    retry: false,
    onSuccess: async (_message, variables) => {
      if (variables.groupId !== groupId) return;
      setOpenPopup(null);
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: messageKey(groupId) }),
        queryClient.invalidateQueries({ queryKey: pinnedKey(groupId) }),
      ]);
    },
    onError: (error: Error, variables) => {
      if (variables.groupId === groupId) setActionError(`Unable to ${variables.pinned ? "pin" : "unpin"} message: ${error.message}`);
    },
  });
  const hasLoadedHistory = pages.length > 0;

  const reconcileActiveGroupRead = useCallback(() => {
    if (markReadInFlightRef.current) return markReadInFlightRef.current;
    const request = reconcileGroupChatReadState(groupId, markGroupChatRead, (queryKey) => queryClient.invalidateQueries({ queryKey }), userScope, tenantScope);
    markReadInFlightRef.current = request;
    void request.then(() => undefined, () => undefined).finally(() => {
      if (markReadInFlightRef.current === request) markReadInFlightRef.current = null;
    });
    return request;
  }, [groupId, queryClient, tenantScope, userScope]);

  useEffect(() => {
    readStatusReconciliationStateRef.current = "pending";
    readStatusAbortRef.current?.abort();
    readStatusAbortRef.current = new AbortController();
    readStatusGenerationRef.current += 1;
    readStatusQueueRef.current = [];
    readStatusInFlightRef.current.clear();
    readStatusElementsRef.current.clear();
    readStatusObserverRef.current?.disconnect();
    readStatusObserverRef.current = null;
    readStatusRefreshPendingRef.current = false;
    readStatusByMessageRef.current = {};
    initialScrollDone.current = false;
    scrollToBottomOnNextUpdate.current = false;
    previousScroll.current = null;
    wasNearBottom.current = true;
    renderedNewestMessageId.current = null;
    setShowJumpToLatest(false);
    setDraft("");
    setReadError(null);
    setOpenPopup(dismissGroupChatPopup());
    setPendingAction(null);
    setEditingMessageId(null);
    setEditDraft("");
    setEditError(null);
    setHideReason("");
    setActionError(null);
    setAttachmentFile(null);
    setPendingAttachment(null);
    setAttachmentError(null);
    setReplyingTo(null);
    setHighlightedMessageId(null);
    pinnedNavigationRequestRef.current += 1;
    pinnedNavigationPageRequestRef.current = null;
    setPinnedNavigation(null);
    setPinnedNavigationError(null);
    setPinnedPanelOpenConversation(null);
    setReadStatusByMessage({});
    attachmentUploadMutation.reset();
    attachmentSendMutation.reset();
    reactionMutation.reset();
    pinMutation.reset();
    return () => {
      readStatusAbortRef.current?.abort();
      readStatusGenerationRef.current += 1;
    };
  }, [groupId]);

  const registerReadStatusElement = useCallback((messageId: string, node: HTMLElement | null) => {
    const previous = readStatusElementsRef.current.get(messageId);
    if (previous && previous !== node) readStatusObserverRef.current?.unobserve(previous);
    if (node) {
      readStatusElementsRef.current.set(messageId, node);
      readStatusObserverRef.current?.observe(node);
    } else {
      readStatusElementsRef.current.delete(messageId);
    }
  }, []);

  const queueVisibleReadStatuses = useCallback((forceRefresh = false, boundaryMessageIds?: ReadonlySet<string>) => {
    const root = scrollRef.current;
    if (!root) return;
    const refreshVisibleStatuses = shouldForceGroupChatReadStatusRefresh(forceRefresh, readStatusRefreshPendingRef.current);
    let queuedVisibleStatus = false;
    root.querySelectorAll<HTMLElement>("[data-group-message-id]").forEach((node) => {
      const messageId = node.dataset.groupMessageId;
      if (messageId) readStatusElementsRef.current.set(messageId, node);
    });
    const rootRect = root.getBoundingClientRect();
    readStatusElementsRef.current.forEach((node, messageId) => {
      const rect = node.getBoundingClientRect();
      const withinVerticalMargin = rect.bottom >= rootRect.top - 80 && rect.top <= rootRect.bottom + 80;
      const withinHorizontalMargin = rect.right >= rootRect.left - 80 && rect.left <= rootRect.right + 80;
      if (withinVerticalMargin && withinHorizontalMargin && (!boundaryMessageIds || boundaryMessageIds.has(messageId.toLowerCase()))) queuedVisibleStatus = queueReadStatusRef.current(messageId, refreshVisibleStatuses) || queuedVisibleStatus;
    });
    if (queuedVisibleStatus) readStatusRefreshPendingRef.current = false;
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const messageId = (entry.target as HTMLElement).dataset.groupMessageId;
        if (messageId) queueReadStatusRef.current(messageId);
      });
    }, { root: scrollRef.current, rootMargin: "80px" });
    readStatusObserverRef.current = observer;
    readStatusElementsRef.current.forEach((node) => observer.observe(node));
    const frameId = window.requestAnimationFrame(() => {
      // Seed the initial viewport after history rendering and the initial scroll have settled.
      queueVisibleReadStatuses();
    });
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
      if (readStatusObserverRef.current === observer) readStatusObserverRef.current = null;
    };
  }, [currentMemberKind, currentMemberStatus, groupId, groupKind, messages.length, queueVisibleReadStatuses, userId]);

  useEffect(() => {
    if (canSendGroupChatMessage(groupStatus, effectiveCanPost, postingMuted === true)) return;
    setReplyingTo(null);
  }, [effectiveCanPost, groupStatus, postingMuted]);

  useEffect(() => {
    if (openPopup?.kind === "read-status" && (!selectedReadStatusMessage || !readStatusAllowed)) setOpenPopup(null);
  }, [groupId, openPopup, readStatusAllowed, selectedReadStatusMessage]);

  useEffect(() => {
    if (readStatusRefreshKey <= 0) return undefined;
    readStatusRefreshPendingRef.current = true;
    readStatusAbortRef.current?.abort();
    readStatusAbortRef.current = new AbortController();
    readStatusGenerationRef.current += 1;
    readStatusQueueRef.current = [];
    readStatusInFlightRef.current.clear();
    void queryClient.invalidateQueries({ queryKey: groupChatReadStatusQueryKey(groupId, userScope, tenantScope) });
    const readThroughBoundary = resolveGroupChatReadThroughBoundary(messages, readThroughMessageId);
    const boundaryMessageIds = readThroughBoundary.loaded ? new Set(readThroughBoundary.messageIds.map((messageId) => messageId.toLowerCase())) : undefined;
    const frameId = window.requestAnimationFrame(() => queueVisibleReadStatuses(true, boundaryMessageIds));
    return () => window.cancelAnimationFrame(frameId);
  }, [groupId, messages, queryClient, queueVisibleReadStatuses, readStatusAllowed, readStatusMessageId, readStatusRefreshKey, readThroughMessageId, tenantScope, userScope]);

  useEffect(() => {
    if (openPopup?.kind !== "read-status" || !readStatusQuery.data || readStatusQuery.data.message_id !== openPopup.messageId) return;
    const cacheKey = readStatusKey(groupId, userScope, tenantScope, openPopup.messageId);
    setReadStatusByMessage((current) => current[cacheKey] === readStatusQuery.data ? current : mergeGroupChatReadStatusCache(current, cacheKey, readStatusQuery.data));
  }, [groupId, openPopup, readStatusQuery.data, tenantScope, userScope]);

  useEffect(() => () => {
    pinnedNavigationRequestRef.current += 1;
    if (replyHighlightTimer.current !== null) window.clearTimeout(replyHighlightTimer.current);
  }, []);

  useEffect(() => {
    if (!attachmentFile || !attachmentFile.type.startsWith("image/")) {
      setAttachmentPreviewUrl(null);
      return undefined;
    }
    const objectUrl = window.URL.createObjectURL(attachmentFile);
    setAttachmentPreviewUrl(objectUrl);
    return () => window.URL.revokeObjectURL(objectUrl);
  }, [attachmentFile]);

  useEffect(() => {
    const node = composerRef.current;
    if (!node) return;
    const maxHeight = 128;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, maxHeight)}px`;
    node.style.overflowY = node.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft]);

  useEffect(() => {
    if (!readOnly) return;
    queryClient.removeQueries({ queryKey: ["group-chat", "reactions", groupId] });
    queryClient.removeQueries({ queryKey: pinnedKey(groupId) });
  }, [groupId, queryClient, readOnly]);

  const loadOlder = useCallback(() => {
    const node = scrollRef.current;
    if (!node || !historyQuery.hasNextPage || historyQuery.isFetchingNextPage) return;
    previousScroll.current = { height: node.scrollHeight, top: node.scrollTop };
    return historyQuery.fetchNextPage();
  }, [historyQuery]);

  const jumpToPinnedMessage = (messageId: string) => {
    const requestId = ++pinnedNavigationRequestRef.current;
    setPinnedNavigationError(null);
    setPinnedPanelOpenConversation(null);
    setPinnedNavigation({ messageId, groupId, requestId });
  };

  useEffect(() => {
    if (!pinnedNavigation || pinnedNavigationRequestRef.current !== pinnedNavigation.requestId) return;
    const targetIsLoaded = messages.some((message) => message.id === pinnedNavigation.messageId);
    const stage = getGroupChatPinnedNavigationStage({ sameGroup: pinnedNavigation.groupId === groupId, panelOpen: pinnedPanelOpen, targetLoaded: targetIsLoaded, historyLoading: historyQuery.isPending, pageFetching: historyQuery.isFetchingNextPage, hasNextPage: historyQuery.hasNextPage });
    if (stage === "stale" || stage === "wait-for-panel" || stage === "scroll" || stage === "wait-for-history") return;
    if (stage === "not-found") {
      const requestId = pinnedNavigation.requestId;
      const frame = window.requestAnimationFrame(() => {
        if (pinnedNavigationRequestRef.current !== requestId || currentGroupIdRef.current !== pinnedNavigation.groupId) return;
        setPinnedNavigationError({ groupId, message: "This pinned message could not be found in the available conversation history." });
        setPinnedNavigation(null);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    if (stage !== "fetch-next-page") return;
    const requestId = pinnedNavigation.requestId;
    if (pinnedNavigationPageRequestRef.current === requestId) return;
    const request = loadOlder();
    if (!request) return;
    pinnedNavigationPageRequestRef.current = requestId;
    void request.then((result) => {
      if (pinnedNavigationPageRequestRef.current === requestId) pinnedNavigationPageRequestRef.current = null;
      if (result.isFetchNextPageError && pinnedNavigationRequestRef.current === requestId && currentGroupIdRef.current === pinnedNavigation.groupId) {
        setPinnedNavigationError({ groupId, message: "Conversation history could not be loaded, so this pinned message could not be located." });
        setPinnedNavigation(null);
      }
    }).catch(() => {
      if (pinnedNavigationPageRequestRef.current === requestId) pinnedNavigationPageRequestRef.current = null;
      if (pinnedNavigationRequestRef.current !== requestId || currentGroupIdRef.current !== pinnedNavigation.groupId) return;
      setPinnedNavigationError({ groupId, message: "Conversation history could not be loaded, so this pinned message could not be located." });
      setPinnedNavigation(null);
    });
  }, [groupId, historyQuery.hasNextPage, historyQuery.isFetchingNextPage, historyQuery.isPending, loadOlder, messages, pinnedNavigation, pinnedPanelOpen]);

  useLayoutEffect(() => {
    if (!pinnedNavigation || pinnedNavigationRequestRef.current !== pinnedNavigation.requestId) return;
    const stage = getGroupChatPinnedNavigationStage({ sameGroup: pinnedNavigation.groupId === groupId, panelOpen: pinnedPanelOpen, targetLoaded: messages.some((message) => message.id === pinnedNavigation.messageId), historyLoading: historyQuery.isPending, pageFetching: historyQuery.isFetchingNextPage, hasNextPage: historyQuery.hasNextPage });
    if (stage !== "scroll") return;
    const requestId = pinnedNavigation.requestId;
    // The panel has committed closed before this frame; measure only after the history viewport has reflowed.
    const frame = window.requestAnimationFrame(() => {
      if (pinnedNavigationRequestRef.current !== requestId || currentGroupIdRef.current !== pinnedNavigation.groupId) return;
      const node = scrollRef.current;
      const target = Array.from(node?.querySelectorAll<HTMLElement>("[data-group-message-id]") ?? []).find((element) => element.dataset.groupMessageId === pinnedNavigation.messageId);
      if (!node || !target) {
        setPinnedNavigationError({ groupId, message: "This pinned message is in history but could not be displayed." });
        setPinnedNavigation(null);
        return;
      }
      const containerRect = node.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      node.scrollTo({
        top: getGroupChatCenteredScrollTop({
          scrollTop: node.scrollTop,
          scrollHeight: node.scrollHeight,
          clientHeight: node.clientHeight,
          targetTop: targetRect.top - containerRect.top,
          targetHeight: targetRect.height,
        }),
        behavior: "smooth",
      });
      setHighlightedMessageId(`${pinnedNavigation.groupId}:${pinnedNavigation.messageId}`);
      if (replyHighlightTimer.current !== null) window.clearTimeout(replyHighlightTimer.current);
      replyHighlightTimer.current = window.setTimeout(() => setHighlightedMessageId(null), GROUP_CHAT_PINNED_HIGHLIGHT_MS);
      setPinnedNavigation(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [groupId, historyQuery.hasNextPage, historyQuery.isFetchingNextPage, historyQuery.isPending, messages, pinnedNavigation, pinnedPanelOpen]);

  const handleScroll = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    const metrics: GroupChatScrollMetrics = { scrollHeight: node.scrollHeight, scrollTop: node.scrollTop, clientHeight: node.clientHeight };
    const nearBottom = isGroupChatNearBottom(metrics);
    wasNearBottom.current = nearBottom;
    setShowJumpToLatest(!nearBottom && node.scrollHeight > node.clientHeight);
    if (node.scrollTop <= GROUP_CHAT_SCROLL_TOP_THRESHOLD) loadOlder();
  }, [loadOlder]);

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node || messages.length === 0) return;
    const newestMessageId = messages[messages.length - 1]?.id ?? null;
    const newestMessageChanged = renderedNewestMessageId.current !== null && renderedNewestMessageId.current !== newestMessageId;
    if (scrollToBottomOnNextUpdate.current) {
      node.scrollTop = node.scrollHeight;
      scrollToBottomOnNextUpdate.current = false;
      previousScroll.current = null;
    } else if (previousScroll.current) {
      const previous = previousScroll.current;
      node.scrollTop = getGroupChatScrollTopAfterPrepend(previous.height, previous.top, node.scrollHeight);
      previousScroll.current = null;
    } else if (shouldFollowGroupChatLatest({ initial: !initialScrollDone.current, newestMessageChanged, userWasNearBottom: wasNearBottom.current, explicitLatestRequest: false })) {
      node.scrollTop = node.scrollHeight;
      wasNearBottom.current = true;
    }
    renderedNewestMessageId.current = newestMessageId;
    initialScrollDone.current = true;
    setShowJumpToLatest(!isGroupChatNearBottom({ scrollHeight: node.scrollHeight, scrollTop: node.scrollTop, clientHeight: node.clientHeight }) && node.scrollHeight > node.clientHeight);
  }, [historyQuery.data, messages.length]);

  useLayoutEffect(() => {
    const node = scrollRef.current;
    const entryRequested = conversationEntryKey > handledConversationEntryKey.current;
    if (!node || !shouldScrollGroupChatToLatestOnEntry(entryRequested, messages.length > 0)) return;
    node.scrollTop = node.scrollHeight;
    handledConversationEntryKey.current = conversationEntryKey;
    previousScroll.current = null;
    wasNearBottom.current = true;
    setShowJumpToLatest(false);
  }, [conversationEntryKey, messages.length]);

  useEffect(() => {
    if (!hasLoadedHistory) return;
    let active = true;
    const reconciliationApplies = !groupIsClosed && currentMemberStatus?.trim().toLowerCase() === "active";
    readStatusAbortRef.current?.abort();
    readStatusAbortRef.current = new AbortController();
    readStatusGenerationRef.current += 1;
    readStatusQueueRef.current = [];
    readStatusInFlightRef.current.clear();
    readStatusReconciliationStateRef.current = reconciliationApplies ? "pending" : "ready";
    if (!reconciliationApplies) {
      queueVisibleReadStatuses();
      return () => { active = false; };
    }
    void reconcileActiveGroupRead().then(() => {
      if (!active) return;
      readStatusReconciliationStateRef.current = "ready";
      setReadError(null);
      queueVisibleReadStatuses(true);
    }).catch((error: unknown) => {
      if (!active) return;
      readStatusReconciliationStateRef.current = "ready";
      setReadError(error instanceof Error ? error.message : "Unable to mark Group Chat messages as read.");
      queueVisibleReadStatuses(true);
    });
    return () => { active = false; };
  }, [currentMemberStatus, groupIsClosed, hasLoadedHistory, queueVisibleReadStatuses, reconcileActiveGroupRead]);

  useEffect(() => {
    const previousReconnectRefreshKey = handledReconnectRefreshKey.current;
    handledReconnectRefreshKey.current = Math.max(previousReconnectRefreshKey, reconnectRefreshKey);
    const activeMember = !groupIsClosed && currentMemberStatus?.trim().toLowerCase() === "active";
    if (!shouldReconcileGroupChatReadAfterReconnect(reconnectRefreshKey, previousReconnectRefreshKey, pages[0]?.unread_count, activeMember)) return undefined;
    let active = true;
    void reconcileActiveGroupRead().then(() => {
      if (active) setReadError(null);
    }).catch((error: unknown) => {
      if (active) setReadError(error instanceof Error ? error.message : "Unable to mark Group Chat messages as read after reconnect.");
    });
    return () => { active = false; };
  }, [currentMemberStatus, groupIsClosed, pages, reconnectRefreshKey, reconcileActiveGroupRead]);

  const jumpToLatest = () => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
    wasNearBottom.current = true;
    setShowJumpToLatest(false);
  };

  const locateReplyTarget = (messageId: string) => {
    if (!messages.some((message) => message.id === messageId)) return;
    const target = Array.from(scrollRef.current?.querySelectorAll<HTMLElement>("[data-group-message-id]") ?? []).find((element) => element.dataset.groupMessageId === messageId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(`${groupId}:${messageId}`);
    if (replyHighlightTimer.current !== null) window.clearTimeout(replyHighlightTimer.current);
    replyHighlightTimer.current = window.setTimeout(() => setHighlightedMessageId(null), 1800);
  };
  const clearAttachment = () => {
    setAttachmentFile(null);
    setPendingAttachment(null);
    setAttachmentError(null);
    attachmentUploadMutation.reset();
    attachmentSendMutation.reset();
  };

  const handleAttachmentSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    if (!canSendGroupChatMessage(groupStatus, effectiveCanPost, postingMuted === true)) {
      setAttachmentError(postingRestriction.message ?? "Attachments are unavailable in this group.");
      return;
    }
    const attachmentType = getGroupChatAttachmentType(file);
    setAttachmentFile(file);
    setPendingAttachment(null);
    setAttachmentError(null);
    attachmentUploadMutation.mutate({ groupId, file, attachmentType });
  };

  const retryAttachmentUpload = () => {
    if (!attachmentFile || !canSendGroupChatMessage(groupStatus, effectiveCanPost, postingMuted === true)) return;
    setAttachmentError(null);
    attachmentUploadMutation.mutate({ groupId, file: attachmentFile, attachmentType: getGroupChatAttachmentType(attachmentFile) });
  };

  const submitComposer = () => {
    if (sendMutation.isPending || attachmentUploadMutation.isPending || attachmentSendMutation.isPending || groupIsClosed || effectiveCanPost !== true || postingMuted === true) return;
    if (pendingAttachment) {
      attachmentSendMutation.mutate({ groupId, attachment: pendingAttachment });
      return;
    }
    if (!canSubmitGroupChatText(draft, effectiveCanPost === true, sendMutation.isPending)) return;
    sendMutation.mutate({ content: draft, replyToId: replyingTo?.id });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitComposer();
  };
  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    handleGroupChatComposerKeyDown(event.nativeEvent, submitComposer);
  };
  const postingDisabled = !canSendGroupChatMessage(groupStatus, effectiveCanPost, postingMuted === true);
  const speechScopeToken = JSON.stringify([groupId, userScope, tenantScope, userId]);
  const speechAllowed =
    !postingDisabled &&
    !voiceRecordingActive &&
    currentMemberStatus?.trim().toLowerCase() === "active" &&
    !editingMessageId &&
    !attachmentFile &&
    !attachmentUploadMutation.isPending &&
    !attachmentSendMutation.isPending &&
    !sendMutation.isPending;
  useLayoutEffect(() => {
    speechController.activate();
    speechController.updateScope(speechScopeToken, speechAllowed);
  }, [speechAllowed, speechController, speechScopeToken]);
  useEffect(() => {
    speechController.activate();
    return () => speechController.dispose();
  }, [speechController]);
  const toggleSpeechToText = useCallback(() => {
    setSpeechError(null);
    toggleGroupChatSpeech(speechController, speechListening, speechAllowed, draft, speechScopeToken);
  }, [draft, speechAllowed, speechController, speechListening, speechScopeToken]);
  const voiceEnabled =
    !postingDisabled &&
    currentMemberStatus?.trim().toLowerCase() === "active" &&
    !speechListening &&
    !editingMessageId &&
    !attachmentFile &&
    !replyingTo &&
    !sendMutation.isPending &&
    !attachmentUploadMutation.isPending &&
    !attachmentSendMutation.isPending;
  const handleVoiceRecordingStateChange = useCallback((active: boolean) => setVoiceRecordingActive(active), []);
  const restrictionMessage = postingRestriction.message;
  const mutationPending = editMutation.isPending || retractMutation.isPending || hideMutation.isPending || reportMutation.isPending || attachmentUploadMutation.isPending || attachmentSendMutation.isPending || pinMutation.isPending;
  const reactionSettings = reactionQuery.data ?? null;
  const reactionMutationPending = reactionMutation.isPending;
  const toggleReaction = (message: GroupChatMessage, emoji: string) => {
    if (readOnly || !reactionSettings?.enabled || !reactionSettings.emojis.includes(emoji) || !canReactToGroupChatMessage(message) || reactionMutation.isPending) return;
    reactionMutation.mutate({ groupId, messageId: message.id, emoji, currentReactions: message.my_reactions });
  };
  const pinnedMessages = readOnly ? [] : pinnedQuery.data?.items ?? [];
  const pinnedCount = readOnly ? 0 : pages[0]?.pinned_count ?? pinnedQuery.data?.pinned_count ?? 0;
  const getMessageActions = (message: GroupChatMessage): readonly MessageAction[] => {
    const actions: MessageAction[] = [];
    if (!readOnly && !attachmentFile && canReplyToGroupChatMessage(message, groupStatus, effectiveCanPost, postingMuted === true)) actions.push("reply");
    if (!readOnly && canEditGroupChatMessage(message, userId)) actions.push("edit");
    if (!readOnly && canRetractGroupChatMessage(message, userId)) actions.push("retract");
    if (!readOnly && canHideGroupChatMessage(message, canHideMessages, currentMemberStatus)) actions.push("hide");
    if (!readOnly && canReportGroupChatMessage(message, canReport, currentMemberStatus)) actions.push("report");
    if (!readOnly && canPinGroupChatMessage(message, canPinMessages, currentMemberKind)) actions.push(message.pinned ? "unpin" : "pin");
    if (canShowGroupChatReadStatusIndicator(message, userId, groupKind, currentMemberKind, currentMemberStatus)) actions.push("read-status");
    return actions;
  };

  return <div className="flex min-h-0 flex-1 flex-col" aria-label="Group conversation">
    {pages[0]?.unread_count ? <div className="flex shrink-0 justify-end"><span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-semibold text-[#1f6a58]">{pages[0].unread_count} unread</span></div> : null}
    {!readOnly ? <div className="mt-0.5 shrink-0">
      <button type="button" aria-expanded={pinnedPanelOpen} onClick={() => setPinnedPanelOpenConversation((openConversation) => openConversation === pinnedConversationKey ? null : pinnedConversationKey)} className="rounded-full border border-[#d7e5df] bg-[#f8fbf9] px-2.5 py-1 text-[11px] font-semibold text-[#1f6a58] hover:border-[#1f6a58]">Pinned messages ({pinnedCount})</button>
      {pinnedPanelOpen ? <section className="mt-2 rounded-xl border border-[#d7e5df] bg-[#f8fbf9] p-2" aria-label="Pinned messages">
        {pinnedQuery.isPending ? <p className="p-2 text-xs text-[#52736a]">Loading pinned messages...</p> : pinnedQuery.isError ? <div className="p-2 text-xs text-[#7a271a]" role="alert"><p>Pinned messages are unavailable right now.</p><button type="button" onClick={() => void pinnedQuery.refetch()} className="mt-1 font-semibold underline">Try again</button></div> : pinnedMessages.length === 0 ? <p className="p-2 text-xs text-[#52736a]">No pinned messages.</p> : <div className="space-y-1 overflow-y-auto overscroll-contain" style={{ maxHeight: getGroupChatPinnedListMaxHeight(pinnedMessages.length) }} aria-label="Pinned message list">{pinnedMessages.map((message) => { const preview = getPinnedMessagePreview(message); return <div key={message.id} className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-white px-2 py-1"><button type="button" onClick={() => jumpToPinnedMessage(message.id)} aria-label={`Jump to ${message.sender_name}'s pinned message: ${preview}`} title={preview} className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-semibold text-[#16332b]">{message.sender_name}</span><span className="block truncate text-xs text-[#52736a]">{preview}</span></button><span aria-hidden="true" className="shrink-0 text-[10px] font-semibold text-[#1f6a58]">Jump</span></div>; })}</div>}
      </section> : null}
    </div> : null}
    {!readOnly && pinnedNavigation?.groupId === groupId && !messages.some((message) => message.id === pinnedNavigation.messageId) ? <p className="mt-1 shrink-0 text-xs text-[#52736a]" role="status" aria-live="polite">Finding pinned message in conversation history...</p> : null}
    {!readOnly && pinnedNavigationError?.groupId === groupId ? <p className="mt-1 shrink-0 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-2 text-xs text-[#7a271a]" role="alert">{pinnedNavigationError.message}</p> : null}
    {notificationMessageId && !notificationMessageLoaded && !historyQuery.isPending ? <p className="mt-1 shrink-0 rounded-lg border border-[#d7e5df] bg-[#f9fcfa] p-2 text-xs text-[#52736a]" role="status" aria-live="polite">Message not located in loaded history. Load older messages to search further.</p> : null}
    {restrictionMessage ? <p className={`mt-1 shrink-0 rounded-lg p-2 text-xs [@media(min-height:801px)]:mt-2 ${postingRestriction.reason === "muted" ? "border border-[#f3d5d1] bg-[#fff7f6] text-[#7a271a]" : groupIsClosed || postingRestriction.reason === "permission-refresh" ? "border border-[#f1d8ad] bg-[#fffaf0] text-[#8b5e00]" : "border border-[#d7e5df] bg-white text-[#52736a]"}`} role="status">{restrictionMessage}</p> : null}
    {readError ? <p className="mt-1 shrink-0 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-2 text-xs [@media(min-height:801px)]:mt-2" role="alert">{readError}</p> : null}
    {actionError ? <p className="mt-1 shrink-0 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-2 text-xs [@media(min-height:801px)]:mt-2" role="alert">{actionError}</p> : null}
    {submittedReportId && onOpenSubmittedReports ? <button type="button" onClick={() => onOpenSubmittedReports(submittedReportId)} className="mt-1 self-start text-xs font-semibold text-[#1f6a58] underline">View my submitted reports</button> : null}
    {!readOnly && reactionQuery.isPending ? <p className="mt-1 shrink-0 rounded-lg border border-[#d7e5df] bg-white p-2 text-xs [@media(min-height:801px)]:mt-2" role="status">Loading reactions...</p> : null}
    {!readOnly && reactionQuery.isError ? <p className="mt-1 shrink-0 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-2 text-xs [@media(min-height:801px)]:mt-2" role="alert">Reactions are unavailable right now. <button type="button" onClick={() => void reactionQuery.refetch()} className="font-semibold underline">Try again</button></p> : null}
    {historyQuery.isPending || (readOnly && !historicalHistoryVerified && !historyQuery.isError) ? <div className="mt-1 min-h-0 flex-1 animate-pulse rounded-lg bg-[#f9fcfa] [@media(min-height:801px)]:mt-2" aria-busy="true" aria-label="Loading messages" /> : <>
      {historyQuery.isError ? <div className="mt-2 shrink-0 rounded-lg border border-[#f3d5d1] bg-[#fff7f6] p-2 text-xs text-[#7a271a]" role="alert"><p>{historyQuery.error.message}</p><button type="button" onClick={() => void historyQuery.refetch()} className="mt-1 font-semibold underline">Try again</button></div> : null}
      {historyQuery.isError || (readOnly && !historicalHistoryVerified) ? null : <div className="relative mt-1 min-h-0 flex-1 [@media(min-height:801px)]:mt-2">
      <div ref={scrollRef} onScroll={handleScroll} className="h-full overflow-y-auto px-1 py-2" aria-live="polite">
      <div className="flex min-h-full flex-col justify-end gap-1">
      {historyQuery.hasNextPage ? <button type="button" disabled={historyQuery.isFetchingNextPage} onClick={loadOlder} className="mx-auto block rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50">{historyQuery.isFetchingNextPage ? "Loading older messages..." : "Load older messages"}</button> : null}
      {messages.length === 0 ? <p className="py-12 text-center text-sm text-[#52736a]">No messages yet.</p> : messages.map((message, index) => {
        const actions = getMessageActions(message);
        const messagePendingAction = !readOnly && pendingAction?.messageId === message.id ? pendingAction.action : null;
        const messageIsEditing = !readOnly && editingMessageId === message.id;
        const readSummaryUnavailable = message.read_summary?.available === false;
        const readStatusIndicatorEligible = !readSummaryUnavailable && canShowGroupChatReadStatusIndicator(message, userId, groupKind, currentMemberKind, currentMemberStatus);
        const readStatusOpen = readStatusMessageId === message.id && selectedReadStatusMessage !== null && readStatusAllowed;
        const messageReadStatus = (readStatusOpen && readStatusQuery.data?.message_id === message.id ? readStatusQuery.data : null) ?? readStatusByMessage[readStatusKey(groupId, userScope, tenantScope, message.id)] ?? queryClient.getQueryData<GroupChatMessageReadStatus>(groupChatReadStatusQueryKey(groupId, userScope, tenantScope, message.id)) ?? null;
        const messageReadSummary = message.read_summary ?? null;
        const messageReadStatusMembers = messageReadStatus ? getGroupChatReadStatusMembers(messageReadStatus, memberDirectory) : [];
        const messageReadStatusNames = messageReadStatusMembers.map((member) => member.name);
        const dateSeparatorKey = dateSeparatorKeys[index];
        return <Fragment key={message.id}>
          {dateSeparatorKey ? <div className="my-2 flex items-center justify-center" role="separator" aria-label={`Messages from ${formatGroupChatMessageTimestamp(message.created_at).date}`}><time dateTime={message.created_at} className="rounded-full bg-[#f4faf7] px-2.5 py-0.5 text-[10px] font-semibold text-[#7f9d94]">{formatGroupChatMessageTimestamp(message.created_at).date}</time></div> : null}
          <MessageBubble
          message={message}
          messageRef={(node) => registerReadStatusElement(message.id, node)}
          popupBoundaryRef={scrollRef}
          isOwnMessage={message.sender_id === userId}
          isFirstUnread={message.id === firstUnreadMessageId}
          actions={actions}
          menuOpen={openPopup?.kind === "menu" && openPopup.messageId === message.id}
          pendingAction={messagePendingAction}
          editMode={messageIsEditing}
          editDraft={editDraft}
          editError={messageIsEditing ? editError : null}
          hideReason={hideReason}
          mutationPending={mutationPending}
          replyTarget={message.reply_to ? messages.find((candidate) => candidate.id === message.reply_to?.id) ?? null : null}
          highlighted={highlightedMessageId === `${groupId}:${message.id}`}
          reactionSettings={readOnly ? null : reactionSettings}
          readOnly={readOnly}
          reactionPickerOpen={!readOnly && openPopup?.kind === "reaction" && openPopup.messageId === message.id}
          reactionDetailsOpen={!readOnly && openPopup?.kind === "reaction-details" && openPopup.messageId === message.id}
          reactionDetailsLoading={!readOnly && openPopup?.kind === "reaction-details" && openPopup.messageId === message.id && reactionDetailsQuery.isPending}
          reactionDetailsError={!readOnly && openPopup?.kind === "reaction-details" && openPopup.messageId === message.id && reactionDetailsQuery.isError}
          reactionDetailsItems={reactionDetailsItems}
          reactionDetailsHasNextPage={!readOnly && openPopup?.kind === "reaction-details" && openPopup.messageId === message.id && Boolean(reactionDetailsQuery.hasNextPage)}
          reactionDetailsLoadingMore={reactionDetailsQuery.isFetchingNextPage}
          reactionMutationPending={reactionMutationPending}
          onToggleReactionPicker={() => {
            if (readOnly || reactionMutationPending || !reactionSettings?.enabled) return;
            const next = toggleGroupChatPopup(openPopup, { kind: "reaction", messageId: message.id });
            setOpenPopup(next);
            if (next?.kind === "reaction") {
              setPendingAction(null);
              setHideReason("");
              setActionError(null);
            }
          }}
          onOpenReactionDetails={() => {
            if (readOnly || mutationPending) return;
            const next = toggleGroupChatPopup(openPopup, { kind: "reaction-details", messageId: message.id });
            setOpenPopup(next);
            if (next?.kind === "reaction-details") {
              setPendingAction(null);
              setHideReason("");
              setActionError(null);
            }
          }}
          onToggleReaction={(emoji) => {
            setOpenPopup((current) => isGroupChatReactionDetailsOpen(current, message.id) ? current : dismissGroupChatPopup());
            toggleReaction(message, emoji);
          }}
          onCloseReactionDetails={() => setOpenPopup(dismissGroupChatPopup())}
          onRetryReactionDetails={() => void reactionDetailsQuery.refetch()}
          onLoadMoreReactionDetails={() => { if (reactionDetailsQuery.hasNextPage && !reactionDetailsQuery.isFetchingNextPage) void reactionDetailsQuery.fetchNextPage(); }}
          onToggleMenu={() => {
            if (mutationPending) return;
            const next = toggleGroupChatPopup(openPopup, { kind: "menu", messageId: message.id });
            setOpenPopup(next);
            setPendingAction(null);
            setHideReason("");
            setActionError(null);
          }}
          onCloseMenu={() => {
            setOpenPopup(dismissGroupChatPopup());
            setPendingAction(null);
            setHideReason("");
            setActionError(null);
          }}
          onCloseReactionPicker={() => setOpenPopup(dismissGroupChatPopup())}
          onReplyReference={locateReplyTarget}
          onSelectAction={(action) => {
            if (readOnly && action !== "read-status") return;
            setActionError(null);
            if (action === "reply") {
              setReplyingTo(message);
              setOpenPopup(dismissGroupChatPopup());
              setPendingAction(null);
              return;
            }
            if (action === "edit") {
              setEditingMessageId(message.id);
              setEditDraft(message.content ?? "");
              setEditError(null);
              setPendingAction(null);
              setOpenPopup(dismissGroupChatPopup());
              return;
            }
            if (action === "read-status") {
              setOpenPopup({ kind: "read-status", messageId: message.id });
              setPendingAction(null);
              return;
            }
            if (action === "pin" || action === "unpin") {
              setOpenPopup(dismissGroupChatPopup());
              setPendingAction(null);
              pinMutation.mutate({ groupId, messageId: message.id, pinned: action === "pin" });
              return;
            }
            setPendingAction({ messageId: message.id, action });
            if (action === "hide" || action === "report") setHideReason("");
          }}
          onEditDraftChange={(value) => { setEditDraft(value); setEditError(null); }}
          onSaveEdit={() => {
            if (readOnly) return;
            const payload = buildEditGroupChatMessagePayload(editDraft);
            if (!payload) { setEditError("Message content cannot be empty."); return; }
            editMutation.mutate({ groupId, messageId: message.id, content: payload.content });
          }}
          onCancelEdit={() => { setEditingMessageId(null); setEditDraft(""); setEditError(null); setActionError(null); }}
          onHideReasonChange={(value) => { setHideReason(value); setActionError(null); }}
          onConfirmAction={() => {
            if (readOnly) return;
            if (messagePendingAction === "retract") retractMutation.mutate({ groupId, messageId: message.id });
            if (messagePendingAction === "hide" && hideReason.trim()) hideMutation.mutate({ groupId, messageId: message.id, reason: hideReason });
            if (messagePendingAction === "report" && hideReason.trim()) reportMutation.mutate({ groupId, messageId: message.id, reason: hideReason, details: "" });
          }}
          onCancelAction={() => { setOpenPopup(dismissGroupChatPopup()); setPendingAction(null); setHideReason(""); setActionError(null); }}
          readStatusEligible={readStatusIndicatorEligible}
          readStatusOpen={readStatusOpen}
          readStatus={messageReadStatus}
          readSummary={messageReadSummary}
          readStatusLoading={readStatusOpen && readStatusQuery.isPending && !messageReadStatus}
          readStatusError={readStatusOpen && readStatusQuery.isError}
          readStatusNames={messageReadStatusNames}
          readStatusMembers={messageReadStatusMembers}
          onToggleReadStatus={() => {
            setOpenPopup(toggleGroupChatPopup(openPopup, { kind: "read-status", messageId: message.id }));
            setPendingAction(null);
          }}
          onRetryReadStatus={() => void readStatusQuery.refetch()}
          onCloseReadStatus={() => setOpenPopup(dismissGroupChatPopup())}
          />
        </Fragment>;
      })}
      </div>
      </div>
      {showJumpToLatest ? <button type="button" onClick={jumpToLatest} className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[#b7dfc7] bg-white px-3 py-1.5 text-xs font-semibold text-[#1f6a58] shadow-md hover:bg-[#f4faf7]">↓ Latest message</button> : null}
      </div>}
    </>}
    {replyingTo ? <div className="mt-1 flex items-center gap-2 rounded-xl border border-[#b7dfc7] bg-[#f8fbf9] p-2 text-xs [@media(min-height:801px)]:mt-2" role="status">
      <div className="min-w-0 flex-1"><p className="font-semibold text-[#1f6a58]">Replying to {replyingTo.sender_name}</p><p className="truncate">{getGroupChatReplyPreview(replyingTo)}</p></div>
      <button type="button" onClick={() => setReplyingTo(null)} className="shrink-0 rounded-full border border-[#d7e5df] bg-white px-2 py-1 font-semibold text-[#52736a] hover:border-[#1f6a58] hover:text-[#1f6a58]">Cancel reply</button>
    </div> : null}
    {attachmentFile ? <div className="mt-1 flex items-center gap-2 rounded-xl border border-[#d7e5df] bg-[#f8fbf9] p-2 text-xs [@media(min-height:801px)]:mt-2">
      {attachmentPreviewUrl ? <img src={attachmentPreviewUrl} alt="Selected attachment preview" className="h-12 w-12 rounded-lg object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#e8f6ee] text-[10px] font-bold uppercase text-[#1f6a58]">{getGroupChatAttachmentType(attachmentFile)}</span>}
      <div className="min-w-0 flex-1"><p className="truncate font-semibold text-[#16332b]">{pendingAttachment?.file_name || attachmentFile.name}</p><p>{attachmentUploadMutation.isPending ? "Uploading..." : pendingAttachment ? "Ready to send" : attachmentError ? "Upload failed" : "Preparing attachment..."}</p>{attachmentError ? <p className="mt-1 text-[#8f3b2f]" role="alert">{attachmentError}</p> : null}</div>
      <div className="flex shrink-0 gap-1.5">{attachmentError && !attachmentUploadMutation.isPending ? <button type="button" onClick={retryAttachmentUpload} disabled={postingDisabled} className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-[#1f6a58] shadow-sm disabled:opacity-50">Retry</button> : null}<button type="button" onClick={clearAttachment} disabled={attachmentUploadMutation.isPending || attachmentSendMutation.isPending} className="rounded-full border border-[#d7e5df] bg-white px-2 py-1 text-[10px] font-semibold text-[#52736a] disabled:opacity-50">Remove</button></div>
    </div> : null}
    <form className="mt-1 flex shrink-0 items-end gap-2 [@media(min-height:801px)]:mt-2" onSubmit={submit}>
      <label className="sr-only" htmlFor={`group-message-${groupId}`}>Message</label>
      <button type="button" onClick={() => attachmentInputRef.current?.click()} disabled={postingDisabled || attachmentUploadMutation.isPending || attachmentSendMutation.isPending || Boolean(attachmentFile) || Boolean(replyingTo)} aria-label="Attach file" title={replyingTo ? "Cancel reply before attaching a file" : "Attach file"} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d7e5df] bg-[#f8fbf9] text-[#52736a] transition hover:border-[#1f6a58] hover:text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50">+</button>
      <input ref={attachmentInputRef} type="file" accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,audio/*,video/*" className="hidden" onChange={handleAttachmentSelected} />
      <textarea ref={composerRef} id={`group-message-${groupId}`} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} disabled={postingDisabled || sendMutation.isPending || attachmentUploadMutation.isPending || attachmentSendMutation.isPending || Boolean(attachmentFile)} placeholder={postingDisabled ? "Messaging is unavailable" : attachmentFile ? "Remove attachment to write a message" : "Write a message..."} rows={1} className="min-h-11 max-h-32 min-w-0 flex-1 resize-none overflow-hidden rounded-xl border border-[#d7e5df] bg-white px-3 py-2 text-sm outline-none focus:border-[#1f6a58] disabled:cursor-not-allowed disabled:bg-[#f4faf7]" />
      <button type="button" onClick={toggleSpeechToText} disabled={!speechAllowed} aria-label={t(speechListening ? "stopVoiceToText" : "voiceToText")} aria-pressed={speechListening} title={t(speechListening ? "stopVoiceToText" : "voiceToText")} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-[#1f6a58] transition disabled:cursor-not-allowed disabled:opacity-50 ${speechListening ? "border-[#1f6a58] bg-[#e8f6ee] ring-2 ring-[#b7dfc7]" : "border-[#d7e5df] bg-[#f8fbf9] hover:border-[#1f6a58]"}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" /></svg>
      </button>
      <GroupChatVoiceComposer key={JSON.stringify([speechScopeToken, postingDisabled, currentMemberStatus])} groupId={groupId} scopeToken={speechScopeToken} enabled={voiceEnabled} onRecordingStateChange={handleVoiceRecordingStateChange} />
      <button type="submit" disabled={postingDisabled || sendMutation.isPending || attachmentUploadMutation.isPending || attachmentSendMutation.isPending || (!pendingAttachment && !draft.trim())} className="self-end rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{attachmentSendMutation.isPending ? "Sending..." : sendMutation.isPending ? "Sending..." : pendingAttachment ? "Send file" : "Send"}</button>
    </form>
    {speechListening ? <p className="mt-1 text-xs font-semibold text-[#1f6a58]" role="status" aria-live="polite">{t("listening")}</p> : null}
    {speechError ? <p className="mt-1 text-xs text-[#b42318]" role="alert">{t(`errors.${speechError}`)}</p> : null}
    {sendMutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{sendMutation.error.message}</p> : null}
  </div>;
}
