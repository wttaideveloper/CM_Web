const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DOCUMENT_TYPE_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const MAX_FILE_NAME_LENGTH = 255;
export const MAX_TENANT_APPLICATION_UPLOAD_BYTES = 310 * 1024 * 1024;

/** Validates upload metadata before it is sent to the authenticated registration API. */
export function validateTenantApplicationUploadMetadata(value: {
  applicationId: string | null;
  userId: string | null;
  documentType: string | null;
  fileName: string | null;
  contentType: string | null;
  fileSizeBytes: string | null;
}): { applicationId: string; userId: string; documentType: string; fileName: string; contentType: string; fileSizeBytes: number } | null {
  if (!value.applicationId || !UUID_PATTERN.test(value.applicationId)) return null;
  if (!value.userId || !UUID_PATTERN.test(value.userId)) return null;
  if (!value.documentType || !DOCUMENT_TYPE_PATTERN.test(value.documentType)) return null;
  if (!value.fileName || value.fileName.length > MAX_FILE_NAME_LENGTH || /[\u0000-\u001f\u007f]/.test(value.fileName)) return null;
  if (!value.contentType || !/^[\w.+-]+\/[\w.+-]+$/.test(value.contentType)) return null;

  const fileSizeBytes = Number(value.fileSizeBytes);
  if (!Number.isSafeInteger(fileSizeBytes) || fileSizeBytes <= 0 || fileSizeBytes > MAX_TENANT_APPLICATION_UPLOAD_BYTES) return null;

  return {
    applicationId: value.applicationId,
    userId: value.userId,
    documentType: value.documentType,
    fileName: value.fileName,
    contentType: value.contentType,
    fileSizeBytes,
  };
}

/** Accepts only a backend-issued upload URL for this application and document in the configured bucket. */
export function resolveAllowedTenantApplicationUploadUrl(
  value: unknown,
  expectedOrigin: string,
  applicationId: string,
  documentType: string,
  storageKey: string,
): URL | null {
  if (typeof value !== "string" || !expectedOrigin || !storageKey) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.origin !== expectedOrigin || url.username || url.password || url.hash) return null;

    const decodedPath = decodeURIComponent(url.pathname);
    const expectedPrefix = `/tenant-applications/${applicationId}/${documentType}/`;
    if (!decodedPath.startsWith(expectedPrefix) || decodedPath.slice(1) !== storageKey) return null;
    if (!url.searchParams.has("Signature") && !url.searchParams.has("X-Amz-Signature")) return null;

    return url;
  } catch {
    return null;
  }
}
