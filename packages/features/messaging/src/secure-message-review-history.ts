import type { GroupChatMember, GroupChatOriginalMessage } from "./group-chat/group-chat.types";
import { resolveGroupChatAuditMemberName } from "./group-chat-models.ts";

type ContentValue = string | null | undefined;

/** A safely recognized historical version field set for secure message review. */
export type SecureMessageReviewVersion = {
  sourceIndex: number;
  versionNumber: number | null;
  editedAt: string | null;
  editorId: string | null;
  editorName: string | null;
  previousContent: ContentValue;
  updatedContent: ContentValue;
  contentSnapshot: ContentValue;
  metadata: readonly [string, string | number | boolean | null][];
};

/** Returns the chronological review sequence without inventing absent message snapshots. */
export type SecureMessageReviewHistoryEntry =
  | { kind: "original"; content: string | null; createdAt: string }
  | { kind: "edit"; version: SecureMessageReviewVersion }
  | { kind: "current"; content: string | null };

const VERSION_NUMBER_KEYS = ["version", "version_number", "number"] as const;
const EDITED_AT_KEYS = ["edited_at", "updated_at", "created_at", "timestamp"] as const;
const EDITOR_ID_KEYS = ["editor_id", "edited_by", "updated_by", "actor_id"] as const;
const EDITOR_NAME_KEYS = ["editor_name", "editor_display_name", "edited_by_name", "updated_by_name", "display_name"] as const;
const PREVIOUS_CONTENT_KEYS = ["previous_content", "content_before", "old_content", "before"] as const;
const UPDATED_CONTENT_KEYS = ["updated_content", "new_content", "content_after", "after"] as const;
const SNAPSHOT_CONTENT_KEYS = ["content_snapshot", "snapshot", "content", "body", "text", "message"] as const;
const PRESENTATION_KEYS = new Set([...VERSION_NUMBER_KEYS, ...EDITED_AT_KEYS, ...EDITOR_ID_KEYS, ...EDITOR_NAME_KEYS, ...PREVIOUS_CONTENT_KEYS, ...UPDATED_CONTENT_KEYS, ...SNAPSHOT_CONTENT_KEYS].map((key) => key.toLowerCase()));

function readOptionalString(record: Record<string, unknown>, keys: readonly string[]): string | null | undefined {
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
    const value = record[key];
    if (value === null) return null;
    if (typeof value === "string") return value;
    return undefined;
  }
  return undefined;
}

function readOptionalNumber(record: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

function readContent(record: Record<string, unknown>, keys: readonly string[]): ContentValue {
  const value = readOptionalString(record, keys);
  return value === undefined ? undefined : value;
}

function readMetadata(record: Record<string, unknown>): readonly [string, string | number | boolean | null][] {
  return Object.entries(record).filter(([key, value]) => !PRESENTATION_KEYS.has(key.trim().toLowerCase()) && (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean")) as [string, string | number | boolean | null][];
}

function readVersion(value: Record<string, unknown>, sourceIndex: number, members: readonly Pick<GroupChatMember, "user_id" | "name" | "membership_status">[]): SecureMessageReviewVersion {
  const editorId = readOptionalString(value, EDITOR_ID_KEYS);
  const backendEditorName = readOptionalString(value, EDITOR_NAME_KEYS);
  const memberEditorName = editorId ? resolveGroupChatAuditMemberName(editorId, members) : null;
  return {
    sourceIndex,
    versionNumber: readOptionalNumber(value, VERSION_NUMBER_KEYS),
    editedAt: readOptionalString(value, EDITED_AT_KEYS) ?? null,
    editorId: editorId ?? null,
    editorName: backendEditorName?.trim() || memberEditorName,
    previousContent: readContent(value, PREVIOUS_CONTENT_KEYS),
    updatedContent: readContent(value, UPDATED_CONTENT_KEYS),
    contentSnapshot: readContent(value, SNAPSHOT_CONTENT_KEYS),
    metadata: readMetadata(value),
  };
}

function compareVersions(left: SecureMessageReviewVersion, right: SecureMessageReviewVersion): number {
  if (left.versionNumber !== null && right.versionNumber !== null && left.versionNumber !== right.versionNumber) {
    return left.versionNumber - right.versionNumber;
  }
  const leftTime = left.editedAt ? Date.parse(left.editedAt) : Number.NaN;
  const rightTime = right.editedAt ? Date.parse(right.editedAt) : Number.NaN;
  if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) return leftTime - rightTime;
  return left.sourceIndex - right.sourceIndex;
}

/** Normalizes only explicit version fields and resolves names from one authorized Group roster. */
export function normalizeSecureMessageReviewVersions(versions: readonly Record<string, unknown>[], members: readonly Pick<GroupChatMember, "user_id" | "name" | "membership_status">[] = []): readonly SecureMessageReviewVersion[] {
  return versions.map((version, sourceIndex) => readVersion(version, sourceIndex, members)).sort(compareVersions);
}

/** Builds the display sequence while keeping the backend's original and current snapshots authoritative. */
export function buildSecureMessageReviewHistory(result: Pick<GroupChatOriginalMessage, "content" | "current_content" | "created_at">, versions: readonly SecureMessageReviewVersion[]): readonly SecureMessageReviewHistoryEntry[] {
  return [
    { kind: "original", content: result.content, createdAt: result.created_at },
    ...versions.map((version) => ({ kind: "edit" as const, version })),
    { kind: "current", content: result.current_content },
  ];
}
