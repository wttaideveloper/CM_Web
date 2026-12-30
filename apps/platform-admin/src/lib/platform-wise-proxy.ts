const accountStatuses = new Set(["active", "not_actionable"]);
const sweepStatuses = new Set(["submitting", "pending", "completed", "cancelled", "reversed", "failed", "unknown"]);
const fundingModes = new Set(["manual", "gateway_settlement"]);
const reconcileOutcomes = new Set(["completed", "failed", "cancelled", "reversed"]);

/** Identifies the Wise Treasury subresource under Super Admin Finance. */
export function isWiseFinancePath(path: readonly string[]): boolean {
  return path[0] === "finance" && path[1] === "wise";
}

/** Returns whether the path is one of the documented Wise JSON read endpoints. */
export function isPlatformWiseCommerceReadPath(path: readonly string[]): boolean {
  if (!isWiseFinancePath(path) || !path.every(Boolean)) return false;
  if (path.length === 3 && path[2] === "status") return true;
  if (path.length === 3 && (path[2] === "accounts" || path[2] === "sweeps")) return true;
  if (path.length === 4 && path[2] === "accounts" && isWiseAccountId(path[3] ?? "")) return true;
  return path.length === 4 && path[2] === "sweeps" && isWiseSweepId(path[3] ?? "");
}

/** Returns whether the path is one of the documented Wise mutation endpoints. */
export function isPlatformWiseCommerceMutationPath(path: readonly string[]): boolean {
  if (!isWiseFinancePath(path) || !path.every(Boolean)) return false;
  if (path.length === 3 && path[2] === "settings") return true;
  if (path.length === 4 && path[2] === "sweeps" && path[3] === "quote") return true;
  if (path.length === 3 && path[2] === "sweeps") return true;
  return path.length === 5 && path[2] === "sweeps" && isWiseSweepId(path[3] ?? "")
    && (path[4] === "retry" || path[4] === "reconcile");
}

/** Restricts each Wise mutation endpoint to its contract HTTP method. */
export function isPlatformWiseCommerceMutationPathForMethod(
  path: readonly string[],
  method: "POST" | "PATCH" | "PUT" | "DELETE",
): boolean {
  if (!isPlatformWiseCommerceMutationPath(path)) return false;
  if (path.length === 3 && path[2] === "settings") return method === "PUT";
  return method === "POST";
}

/** Validates the exact Wise body keys and string representations before BFF forwarding. */
export function isValidWiseMutationBody(path: readonly string[], method: string, rawBody: string): boolean {
  if (!isWiseFinancePath(path)) return true;
  let value: unknown;
  try {
    value = JSON.parse(rawBody);
  } catch {
    return false;
  }
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  const hasOnly = (allowed: readonly string[]) => keys.every((key) => allowed.includes(key));
  const isNonEmptyString = (item: unknown) => typeof item === "string" && item.length > 0;
  const isCurrency = (item: unknown) => typeof item === "string" && /^[A-Z]{3}$/i.test(item);
  const isCountry = (item: unknown) => typeof item === "string" && /^[A-Z]{2}$/i.test(item);
  const isDecimal = (item: unknown) => typeof item === "string" && /^\d+(?:\.\d+)?$/.test(item);
  const isWiseAccount = (item: unknown) => typeof item === "string" && isWiseAccountId(item);

  if (method === "PUT" && path.length === 3 && path[2] === "settings") {
    return hasOnly(["wise_account_country", "wise_target_sweep_currency", "wise_funding_mode", "unsupported_countries"])
      && (value.wise_account_country === undefined || value.wise_account_country === null || isCountry(value.wise_account_country))
      && (value.wise_target_sweep_currency === undefined || value.wise_target_sweep_currency === null || isCurrency(value.wise_target_sweep_currency))
      && (value.wise_funding_mode === undefined || value.wise_funding_mode === null
        || (typeof value.wise_funding_mode === "string" && fundingModes.has(value.wise_funding_mode)))
      && (value.unsupported_countries === undefined || value.unsupported_countries === null
        || (Array.isArray(value.unsupported_countries) && value.unsupported_countries.every(isCountry)));
  }
  if (method === "POST" && path.length === 4 && path[2] === "sweeps" && path[3] === "quote") {
    return hasOnly(["source_account_id", "amount"])
      && isWiseAccount(value.source_account_id)
      && (value.amount === undefined || isDecimal(value.amount));
  }
  if (method === "POST" && path.length === 3 && path[2] === "sweeps") {
    return hasOnly(["source_account_id", "amount", "quote_key"])
      && isWiseAccount(value.source_account_id)
      && isDecimal(value.amount)
      && typeof value.quote_key === "string"
      && isNonEmptyString(value.quote_key)
      && value.quote_key.length <= 64;
  }
  if (method === "POST" && path.length === 5 && path[2] === "sweeps" && isWiseSweepId(path[3] ?? "") && path[4] === "retry") {
    return keys.length === 0;
  }
  if (method === "POST" && path.length === 5 && path[2] === "sweeps" && isWiseSweepId(path[3] ?? "") && path[4] === "reconcile") {
    return hasOnly(["outcome", "note", "wise_movement_id"])
      && typeof value.outcome === "string"
      && reconcileOutcomes.has(value.outcome)
      && typeof value.note === "string"
      && value.note.length >= 3
      && value.note.length <= 255
      && (value.wise_movement_id === undefined
        || (typeof value.wise_movement_id === "string" && value.wise_movement_id.length <= 40));
  }
  return false;
}

/** Validates Wise read query keys, enum values, filters, and offset pagination. */
export function isValidWiseQuery(path: readonly string[], requestUrl: string): boolean {
  try {
    validateWiseQuery(path, requestUrl);
    return true;
  } catch {
    return false;
  }
}

/** Enforces the required sweep idempotency key and rejects undocumented mutation queries. */
export function validateWiseMutationRequest(
  path: readonly string[],
  requestUrl: string,
  method: string,
  idempotencyKey?: string,
): void {
  if (!isWiseFinancePath(path)) return;
  if (new URL(requestUrl).search) throw new Error("Wise mutation requests do not accept query parameters.");
  if (isWiseSweepSubmissionPath(path, method)) {
    if (!isValidWiseIdempotencyKey(idempotencyKey)) throw new Error("A valid Wise sweep Idempotency-Key is required.");
  } else if (idempotencyKey !== undefined) {
    throw new Error("Idempotency-Key is only allowed for Wise sweep submissions.");
  }
}

/** Validates the opaque Wise account identifier without treating it as a UUID. */
export function isWiseAccountId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,40}$/.test(value);
}

/** Validates a UUID sweep identifier. */
export function isWiseSweepId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Returns whether the request is the Wise sweep collection. */
export function isWiseSweepListPath(path: readonly string[]): boolean {
  return isWiseFinancePath(path) && path.length === 3 && path[2] === "sweeps";
}

function isWiseAccountListPath(path: readonly string[]): boolean {
  return isWiseFinancePath(path) && path.length === 3 && path[2] === "accounts";
}

function isWiseSweepSubmissionPath(path: readonly string[], method: string): boolean {
  return method === "POST" && isWiseSweepListPath(path);
}

function isValidWiseIdempotencyKey(value: string | undefined): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 60;
}

function validateWiseQuery(path: readonly string[], requestUrl: string): void {
  if (!isWiseFinancePath(path)) return;
  const params = new URL(requestUrl).searchParams;
  const allowed = isWiseAccountListPath(path)
    ? new Set(["currency", "status", "offset", "limit"])
    : isWiseSweepListPath(path)
      ? new Set(["status", "source_currency", "from", "to", "offset", "limit", "format"])
      : new Set<string>();
  const entries = [...params.entries()];
  if (entries.some(([key]) => !allowed.has(key))) throw new Error("Unsupported Wise query parameter.");
  for (const key of new Set(entries.map(([name]) => name))) {
    if (params.getAll(key).length !== 1) throw new Error("Duplicate Wise query parameter.");
  }
  const currency = isWiseAccountListPath(path) ? params.get("currency") : params.get("source_currency");
  if (currency !== null && !/^[A-Z]{3}$/i.test(currency)) throw new Error("Invalid Wise currency filter.");
  const status = params.get("status");
  if (status !== null && !(isWiseAccountListPath(path) ? accountStatuses : sweepStatuses).has(status)) {
    throw new Error("Invalid Wise status filter.");
  }
  for (const name of ["offset", "limit"]) {
    const raw = params.get(name);
    if (raw !== null && (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || (name === "limit" && Number(raw) < 1))) {
      throw new Error("Invalid Wise pagination filter.");
    }
  }
  for (const name of ["from", "to"]) {
    const raw = params.get(name);
    if (raw !== null && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error("Invalid Wise date filter.");
  }
  const format = params.get("format");
  if (format !== null && format !== "json" && format !== "csv") throw new Error("Invalid Wise response format.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
