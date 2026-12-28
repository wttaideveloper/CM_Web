/**
 * Safely parses product media string containing URLs (https://) or Base64 data URLs (data:image/... or data:video/...).
 * Does NOT split on the internal comma of a data URL (e.g. data:image/jpeg;base64,xyz).
 */
export function parseProductImages(value: string | undefined | null): string[] {
  if (!value) return [];
  const trimmed = value.trim();
  if (!trimmed) return [];

  // 1. If JSON array string, parse directly
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is string => typeof item === "string" && item.trim().length > 0,
        );
      }
    } catch {
      // fallback to delimiter parsing
    }
  }

  // 2. Split on comma or newline ONLY when immediately followed by a new media URL or data URL
  // Matches commas followed by http://, https://, data:image/, or data:video/
  const delimiterRegex = /,(?=\s*(?:data:(?:image|video)\/|https?:\/\/))|\r?\n+/gi;
  const parts = trimmed.split(delimiterRegex);

  if (parts.length > 1) {
    return parts
      .map((url) => url.trim())
      .filter((url) => url.length > 0 && !url.includes("undefined"));
  }

  // 3. If there is no data: URL, split by standard comma
  if (!trimmed.includes("data:")) {
    return trimmed
      .split(",")
      .map((url) => url.trim())
      .filter((url) => url.length > 0 && !url.includes("undefined"));
  }

  // 4. Otherwise, it is a single data URL that should never be split
  return [trimmed];
}

import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_VIDEO_BYTES,
} from "./product-media-limits";

export {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_VIDEO_BYTES,
  MAX_PRODUCT_IMAGES,
} from "./product-media-limits";

export interface ProductImageItem {
  url: string;
  name: string;
  type?: string;
}

export interface ProductMediaReadResult {
  items: ProductImageItem[];
  /** File names rejected because they exceed the size limit for their media type. */
  oversized: string[];
  /** Files rejected for invalid format or other reasons, with a descriptive reason. */
  rejected: Array<{ name: string; reason: string }>;
}

export type ProductImageReadResult = ProductMediaReadResult;

const ACCEPTED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

function isAcceptedMediaFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return ACCEPTED_VIDEO_MIME_TYPES.has(file.type);
}

function mediaSizeLimit(file: File): number {
  if (file.type.startsWith("image/")) return MAX_PRODUCT_IMAGE_BYTES;
  return MAX_PRODUCT_VIDEO_BYTES;
}

/** Reads picked or dropped media files into data URLs, rejecting oversized or invalid files. */
export async function readProductMediaFiles(files: File[]): Promise<ProductMediaReadResult> {
  const oversized: string[] = [];
  const rejected: Array<{ name: string; reason: string }> = [];
  const accepted: File[] = [];

  for (const file of files) {
    if (!isAcceptedMediaFile(file)) {
      rejected.push({ name: file.name, reason: `Unsupported format (${file.type || "unknown"}).` });
      continue;
    }
    const limit = mediaSizeLimit(file);
    if (file.size > limit) {
      const limitMb = Math.round(limit / (1024 * 1024));
      if (file.type.startsWith("image/")) oversized.push(file.name);
      rejected.push({ name: file.name, reason: `Exceeds ${limitMb}MB size limit.` });
      continue;
    }
    accepted.push(file);
  }

  const items = await Promise.all(
    accepted.map(
      (file) =>
        new Promise<ProductImageItem>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const url = typeof reader.result === "string" ? reader.result : "";
            if (url) resolve({ url, name: file.name });
            else reject(new Error(`Unable to read ${file.name}.`));
          };
          reader.onerror = () => reject(new Error(`Unable to read ${file.name}.`));
          reader.readAsDataURL(file);
        }),
    ),
  );

  return { items, oversized, rejected };
}

/** Backward-compatible alias for image-only callers. */
export async function readProductImageFiles(files: File[]): Promise<ProductMediaReadResult> {
  return readProductMediaFiles(files);
}

/**
 * Detects whether a media URL points to a video resource.
 */
export function isVideoMedia(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith("data:video/")) return true;
  return /\.(mp4|webm|mov|m4v|ogg|ogv)(\?|#|$)/i.test(trimmed);
}

/**
 * Detects whether a media URL points to an image resource.
 */
export function isImageMedia(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith("data:image/")) return true;
  if (isVideoMedia(trimmed)) return false;
  if (/\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|#|$)/i.test(trimmed)) return true;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("blob:")) return true;
  return false;
}

export function extractImageName(url: string, index = 0): string {
  return extractMediaName(url, index);
}

export function extractMediaName(url: string, index = 0): string {
  if (url.startsWith("data:video/")) {
    const mime = url.substring(url.indexOf(":") + 1, url.indexOf(";"));
    const ext = mime.split("/")[1] || "mp4";
    return `uploaded-video-${index + 1}.${ext === "quicktime" ? "mov" : ext}`;
  }
  if (url.startsWith("data:image/")) {
    const mime = url.substring(url.indexOf(":") + 1, url.indexOf(";"));
    const ext = mime.split("/")[1] || "jpg";
    return `uploaded-image-${index + 1}.${ext}`;
  }
  const clean = url.split("/").pop()?.split("?")[0]?.trim();
  return clean || `media-${index + 1}`;
}

export function serializeProductImages(images: string[]): string {
  return images.filter((img) => Boolean(img && img.trim())).join(", ");
}
