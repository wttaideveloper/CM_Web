import {
  BLOG_MEDIA_PATH_PATTERN,
  EVENT_MEDIA_PATH_PATTERN,
  TRAINING_MEDIA_PATH_PATTERN,
} from "@ihp/shared";

/** Platform Admin BFF that forwards only allowlisted Blog, Event, and Training media paths. */
export const PLATFORM_REVIEW_MEDIA_PROXY = "/api/platform-super-admin/event-media";
/** Legacy Blog asset proxy retained for relative URLs written by older authoring versions. */
const LEGACY_BLOG_MEDIA_PROXY = "/api/platform-super-admin/blogs";

const ABSOLUTE_HTTP_URL = /^https?:\/\//i;

function pathnameOf(value: string): string {
  if (!ABSOLUTE_HTTP_URL.test(value)) return value.split(/[?#]/, 1)[0] ?? value;
  try {
    return new URL(value).pathname;
  } catch {
    return value.split(/[?#]/, 1)[0] ?? value;
  }
}

function isAbsoluteHttpRequest(value: string): boolean {
  if (!ABSOLUTE_HTTP_URL.test(value)) return false;
  try {
    const parsed = new URL(value);
    return !parsed.username && !parsed.password && !parsed.hash;
  } catch {
    return false;
  }
}

/**
 * Resolves stored Blog, Event, and Training assets to authenticated Platform Admin routes.
 * Only the three approved upstream path shapes are proxied; arbitrary URLs are left unchanged
 * and rejected server-side if a caller tries to send them through the proxy.
 */
export function resolvePlatformReviewAssetUrl(value: string | null | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;

  const pathname = pathnameOf(trimmed);
  const isBlogAsset = BLOG_MEDIA_PATH_PATTERN.test(pathname);
  const isEventAsset = EVENT_MEDIA_PATH_PATTERN.test(pathname);
  const isTrainingAsset = TRAINING_MEDIA_PATH_PATTERN.test(pathname);

  if (isAbsoluteHttpRequest(trimmed) && (isBlogAsset || isEventAsset || isTrainingAsset)) {
    return `${PLATFORM_REVIEW_MEDIA_PROXY}?url=${encodeURIComponent(trimmed)}`;
  }

  // Older Blog values were stored as app-relative paths and are served by the dedicated Blogs BFF.
  if (isBlogAsset && trimmed.startsWith("/api/v1/")) {
    const queryIndex = trimmed.indexOf("?");
    const path = pathname.replace(/^\/api\/v1/, "");
    const query = queryIndex >= 0 ? trimmed.slice(queryIndex) : "";
    return `${LEGACY_BLOG_MEDIA_PROXY}${path}${query}`;
  }

  return trimmed;
}
