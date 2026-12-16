/** Normalizes stored Training media values into browser-safe display items. */

import { getTrainingMediaPreviewUrl } from "./training-media-url";

/** Media categories rendered by the read-only Training views. */
export type TrainingDisplayMediaKind = "image" | "video" | "document" | "url";

/** A normalized media URL ready for an `<img>`, `<video>`, or download link. */
export interface TrainingDisplayMediaItem {
  /** Stable React key derived from the stored value and its position. */
  id: string;
  /** Browser-safe URL from `getTrainingMediaPreviewUrl`. */
  url: string;
  /** Human-readable label for pills and tooltips. */
  label: string;
}

interface RawMediaItem {
  url: string;
  label?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstString(value: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const candidate = value[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return undefined;
}

function looksLikeUrl(value: string): boolean {
  return /^(?:https?:\/\/|\/(?!\/)|data:)/i.test(value);
}

/**
 * Extracts URL candidates from the media shapes returned by the Training API.
 * JSON strings, comma-separated URL lists, and `{url,name}` records are all supported.
 */
export function extractTrainingMediaItems(value: unknown): RawMediaItem[] {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value)) return value.flatMap(extractTrainingMediaItems);

  if (isRecord(value)) {
    const url = firstString(value, "url", "file_url", "fileUrl", "download_url", "downloadUrl", "src", "path", "preview_url", "previewUrl", "value");
    if (!url) return [];
    const label = firstString(value, "name", "title", "label", "file_name", "fileName", "filename");
    return [{ url, ...(label ? { label } : {}) }];
  }

  if (typeof value !== "string") return [];
  const trimmed = value.trim();
  if (!trimmed) return [];

  if ((trimmed.startsWith("[") && trimmed.endsWith("]")) || (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
    try {
      return extractTrainingMediaItems(JSON.parse(trimmed) as unknown);
    } catch {
      // A literal JSON-looking string is still a valid media value below.
    }
  }

  if (trimmed.includes(",") && !trimmed.startsWith("data:")) {
    const parts = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length > 1 && parts.every(looksLikeUrl)) return parts.map((url) => ({ url }));
  }

  return [{ url: trimmed }];
}

/** Normalizes a stored media value through the Training media allowlist, dropping unsafe values. */
export function normalizeTrainingDisplayMedia(
  value: unknown,
  kind: TrainingDisplayMediaKind,
): TrainingDisplayMediaItem[] {
  return extractTrainingMediaItems(value)
    .map((item, index) => {
      const url = getTrainingMediaPreviewUrl(item.url);
      if (!url) return null;
      const fallbackLabel = kind === "document" ? `Document ${index + 1}` : `${kind} ${index + 1}`;
      return {
        id: `${url}-${index}`,
        url,
        label: item.label || fallbackLabel,
      };
    })
    .filter((item): item is TrainingDisplayMediaItem => item !== null);
}

/**
 * Normalizes a single external URL through the same allowlist used for stored media.
 * Strings, arrays, and composite delivery records are accepted; bare domains are
 * promoted to `https://` because the editor lets authors omit the protocol.
 */
export function normalizeTrainingDisplayUrl(value: unknown): string | null {
  if (value === null || value === undefined) return null;

  let rawUrl: string | null = null;
  if (typeof value === "string") {
    rawUrl = value.trim();
  } else if (Array.isArray(value)) {
    return value.length > 0 ? normalizeTrainingDisplayUrl(value[0]) : null;
  } else if (isRecord(value)) {
    const candidate = value.meeting_link ?? value.meetingLink ?? value.url ?? value.link
      ?? value.join_url ?? value.online_meeting_link ?? value.value;
    // The configured-field resolver can wrap a delivery composite inside another composite,
    // so unwrap nested records instead of treating them as leaf values.
    return candidate === value ? null : normalizeTrainingDisplayUrl(candidate);
  }
  if (!rawUrl) return null;

  // URL parsing requires a scheme; only bare domains (not paths or explicit schemes) get one.
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl) && !rawUrl.startsWith("/")) {
    rawUrl = `https://${rawUrl}`;
  }
  return getTrainingMediaPreviewUrl(rawUrl);
}
