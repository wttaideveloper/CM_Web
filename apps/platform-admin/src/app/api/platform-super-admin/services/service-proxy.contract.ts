const SERVICE_SUBRESOURCES = new Set(["booking-settings", "available-slots"]);

/** Builds only the Service paths that the Platform Admin is allowed to proxy. */
export function buildServiceUpstreamPath(path: readonly string[]): string | null {
  if (path.length === 0) return "/api/v1/services/";
  if (path.length === 1 && path[0] === "uploads") return "/api/v1/uploads/";
  if (path.length === 1 && path[0]) return `/api/v1/services/${encodeURIComponent(path[0])}`;
  if (path.length === 2 && path[0] && SERVICE_SUBRESOURCES.has(path[1])) {
    return `/api/v1/services/${encodeURIComponent(path[0])}/${path[1]}`;
  }
  return null;
}
