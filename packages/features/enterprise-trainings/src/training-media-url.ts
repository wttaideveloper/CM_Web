import { configuredMediaOrigin, TRAINING_MEDIA_PATH_PATTERN } from "@ihp/shared/protected-media";

/** Options that let an app route protected Training media through its authenticated BFF. */
export interface TrainingMediaUrlOptions {
  /** Same-app proxy path that attaches the app's server-side credential. */
  readonly proxyPath?: string | null;
  /** Public origin embedded in backend media URLs; needed to proxy relative stored paths. */
  readonly publicMediaOrigin?: string | null;
}

const TRAINING_DATA_URL_PATTERN = /^data:(?:image\/(?:jpeg|png|webp|gif)|video\/(?:mp4|webm)|application\/pdf);base64,[a-z0-9+/]*={0,2}$/i;
const SAME_APP_PATH_PATTERN = /^\/(?!\/)/;
/** Parse-only base for relative stored paths; it is never used as a fetch destination. */
const RELATIVE_URL_PARSE_BASE = "https://training-media.invalid";

function proxyMediaUrl(proxyPath: string, fetchUrl: string): string {
  return `${proxyPath}?url=${encodeURIComponent(fetchUrl)}`;
}

/**
 * Returns a browser-safe URL for a stored Training media value.
 *
 * Apps that must authenticate media downloads pass their own proxy path. Only exact
 * `/api/v1/trainings/upload/{stored_name}` paths are proxied; the server still enforces the
 * origin and path allowlist before fetching anything from the upstream API.
 */
export function getTrainingMediaPreviewUrl(
  value: string | null | undefined,
  options: TrainingMediaUrlOptions = {},
): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  if (TRAINING_DATA_URL_PATTERN.test(trimmed)) return trimmed;

  const proxyPath = options.proxyPath?.trim() ?? "";
  const hasProxyPath = Boolean(proxyPath && SAME_APP_PATH_PATTERN.test(proxyPath));
  const publicOrigin = configuredMediaOrigin(options.publicMediaOrigin ?? process.env.NEXT_PUBLIC_PROTECTED_MEDIA_ORIGIN ?? undefined);
  const isRelativePath = trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\");

  try {
    if (isRelativePath) {
      const parsed = new URL(trimmed, RELATIVE_URL_PARSE_BASE);
      if (!hasProxyPath || !TRAINING_MEDIA_PATH_PATTERN.test(parsed.pathname)) return trimmed;
      if (!publicOrigin) return trimmed;
      return proxyMediaUrl(proxyPath, `${publicOrigin}${parsed.pathname}${parsed.search}`);
    }

    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.pathname.startsWith("/api/v1/trainings/") || parsed.pathname.startsWith("/api/v1/media/")) {
      if (hasProxyPath && TRAINING_MEDIA_PATH_PATTERN.test(parsed.pathname)) {
        return proxyMediaUrl(proxyPath, `${parsed.origin}${parsed.pathname}${parsed.search}`);
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
