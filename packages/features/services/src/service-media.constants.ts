/** Same-origin upload path routed to the configured Marketplace API. */
export const SERVICE_BANNER_UPLOAD_PATH = "/api/v1/uploads/services/";
/** One backend-generated banner filename; path traversal and arbitrary subpaths are rejected. */
export const SERVICE_BANNER_UPLOAD_FILE_PATTERN = /^\/api\/v1\/uploads\/services\/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
