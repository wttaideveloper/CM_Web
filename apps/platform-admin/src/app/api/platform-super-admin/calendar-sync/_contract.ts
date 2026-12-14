const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ITEM_STATUSES = new Set(["pending", "synced", "failed", "removed", "missing_externally"]);
const INVITE_STATUSES = new Set(["sent", "failed"]);

function validateQueryKeys(searchParams: URLSearchParams, allowed: ReadonlySet<string>): string | null {
  const seen = new Set<string>();
  for (const key of searchParams.keys()) {
    if (!allowed.has(key) || seen.has(key)) return `Unsupported or duplicate Calendar Sync query parameter: ${key}.`;
    seen.add(key);
  }
  return null;
}

function validateTenantId(searchParams: URLSearchParams): string | null {
  const tenantId = searchParams.get("tenant_id");
  if (tenantId !== null && !UUID_PATTERN.test(tenantId)) return "tenant_id must be a valid UUID.";
  return null;
}

function validatePagination(searchParams: URLSearchParams): string | null {
  for (const key of ["page", "page_size"]) {
    const value = searchParams.get(key);
    if (value === null) continue;
    if (!/^[1-9]\d*$/.test(value) || Number(value) > 200) return `${key} must be a positive integer no greater than 200.`;
  }
  return null;
}

/** Validates the parameter-free Super Admin Calendar Sync overview request. */
export function validateCalendarSyncOverviewQuery(searchParams: URLSearchParams): string | null {
  return validateQueryKeys(searchParams, new Set());
}

/** Validates the documented Super Admin tenant-scoped status request. */
export function validateCalendarSyncStatusQuery(searchParams: URLSearchParams): string | null {
  return validateQueryKeys(searchParams, new Set(["tenant_id"])) ?? validateTenantId(searchParams);
}

/** Validates the documented Super Admin synchronization-log request. */
export function validateCalendarSyncItemsQuery(searchParams: URLSearchParams): string | null {
  const keyError = validateQueryKeys(searchParams, new Set(["tenant_id", "status", "page", "page_size"]));
  if (keyError) return keyError;
  const tenantError = validateTenantId(searchParams);
  if (tenantError) return tenantError;
  const status = searchParams.get("status");
  if (status !== null && !ITEM_STATUSES.has(status)) return "status is not a supported Calendar Sync item status.";
  return validatePagination(searchParams);
}

/** Validates the documented Super Admin invitation-log request. */
export function validateCalendarSyncInvitesQuery(searchParams: URLSearchParams): string | null {
  const keyError = validateQueryKeys(searchParams, new Set(["tenant_id", "status", "page", "page_size"]));
  if (keyError) return keyError;
  const tenantError = validateTenantId(searchParams);
  if (tenantError) return tenantError;
  const status = searchParams.get("status");
  if (status !== null && !INVITE_STATUSES.has(status)) return "status is not a supported Calendar Sync invitation status.";
  return validatePagination(searchParams);
}
