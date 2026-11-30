import {
  SERVICE_BANNER_UPLOAD_FILE_PATTERN,
  SERVICE_BANNER_UPLOAD_PATH,
} from "./service-media.constants.ts";
import { serviceMediaCopy } from "./service-media-copy.en.ts";

/** MIME types accepted by the Service banner control before server validation. */
export const SERVICE_BANNER_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

/** Five-megabyte client-side limit for Service banner files. */
export const SERVICE_BANNER_MAX_BYTES = 5 * 1024 * 1024;

/** Exact successful response shape returned by the generic upload endpoint. */
export type ServiceBannerUploadResponse = {
  url: string;
  name: string;
  size: number;
  type: string;
};

/** Result of the user-experience validation applied before an upload request. */
export type ServiceBannerFileValidation = {
  isValid: boolean;
  error: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password && !url.hash;
  } catch {
    return false;
  }
}

/** Validates the client-side Service banner rules; the backend remains authoritative. */
export function validateServiceBannerFile(file: File | null | undefined): ServiceBannerFileValidation {
  if (!file) {
    return { isValid: false, error: serviceMediaCopy.invalidSelection };
  }

  if (!(SERVICE_BANNER_ALLOWED_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase())) {
    return { isValid: false, error: serviceMediaCopy.invalidType };
  }

  if (file.size > SERVICE_BANNER_MAX_BYTES) {
    return { isValid: false, error: serviceMediaCopy.oversized };
  }

  return { isValid: true, error: null };
}

/** Validates and narrows the exact upload response required by the Service banner contract. */
export function parseServiceBannerUploadResponse(value: unknown): ServiceBannerUploadResponse {
  if (
    !isRecord(value) ||
    typeof value.url !== "string" ||
    !value.url.trim() ||
    !isServiceBannerImageUrl(value.url) ||
    typeof value.name !== "string" ||
    typeof value.size !== "number" ||
    !Number.isFinite(value.size) ||
    value.size < 0 ||
    typeof value.type !== "string" ||
    !(SERVICE_BANNER_ALLOWED_MIME_TYPES as readonly string[]).includes(value.type.toLowerCase())
  ) {
    throw new Error(serviceMediaCopy.invalidResponse);
  }

  return {
    url: value.url.trim(),
    name: value.name,
    size: value.size,
    type: value.type,
  };
}

/** Accepts backend-relative upload paths and safe absolute HTTP(S) media URLs only. */
export function isServiceBannerImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith(SERVICE_BANNER_UPLOAD_PATH)) {
    return SERVICE_BANNER_UPLOAD_FILE_PATTERN.test(trimmed);
  }

  return isHttpUrl(trimmed);
}

/** Resolves a stored Service banner without inventing a host or routing through Event media. */
export function resolveServiceBannerImageUrl(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed && isServiceBannerImageUrl(trimmed) ? trimmed : null;
}

/** Builds a compact, safe initials fallback for a Service name. */
export function getServiceNameInitials(value: string | null | undefined): string {
  const words = typeof value === "string" ? value.trim().split(/\s+/).filter(Boolean) : [];
  const initials = words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();

  return initials || "S";
}

/** Builds the explicit Service banner transition for an edit payload. */
export function buildServiceBannerUpdatePayload(
  originalValue: string | null | undefined,
  currentValue: string | null | undefined,
): { banner_image?: string | null } {
  const original = originalValue?.trim() || null;
  const current = currentValue?.trim() || null;

  if (original === current) {
    return {};
  }

  return { banner_image: current };
}

/** Maps upload HTTP statuses to actionable UI-safe messages without exposing response bodies. */
export function serviceBannerUploadErrorMessage(status: number): string {
  if (status === 401) return serviceMediaCopy.expiredSession;
  if (status === 403) return serviceMediaCopy.forbidden;
  if (status === 413) return serviceMediaCopy.serverOversized;
  if (status === 415 || status === 422) return serviceMediaCopy.serverRejected;
  return serviceMediaCopy.networkFailure;
}

/** Error raised when the Service banner upload endpoint rejects the request. */
export class ServiceBannerUploadError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ServiceBannerUploadError";
  }
}
