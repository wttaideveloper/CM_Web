import type { CommerceJsonValue } from "./common.types";

/** Safe structured fields exposed from an API error detail object. */
export interface CommerceErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly missing?: readonly string[];
  readonly currency?: string;
  readonly reason?: string;
  readonly sweep_id?: string;
  readonly sweep_status?: string;
  readonly available_amount?: string;
  readonly unpaid_payments?: number;
  readonly open_settlements?: number;
}

/** HTTP error that preserves the backend status without exposing response headers or credentials. */
export class CommerceApiError extends Error {
  readonly status: number;
  readonly errorDetail: CommerceErrorDetail | null;

  constructor(status: number, message: string, errorDetail: CommerceErrorDetail | null = null) {
    super(message);
    this.status = status;
    this.errorDetail = errorDetail;
    this.name = "CommerceApiError";
  }
}

function safeErrorMessage(status: number): string {
  if (status === 401) return "Your session has expired. Sign in again.";
  if (status === 403) return "You do not have access to this Commerce data.";
  if (status === 404) return "The requested Commerce resource was not found.";
  if (status === 422) return "The Commerce request was invalid.";
  if (status >= 500) return "Commerce data is temporarily unavailable.";
  return "Unable to load Commerce data.";
}

function readString(value: CommerceJsonValue | undefined): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function isStringArray(value: CommerceJsonValue | undefined): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readStructuredErrorDetail(body: CommerceJsonValue | null): CommerceErrorDetail | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const bodyRecord = body as { readonly [key: string]: CommerceJsonValue };
  const detail = bodyRecord.detail && typeof bodyRecord.detail === "object" && !Array.isArray(bodyRecord.detail)
    ? bodyRecord.detail
    : typeof bodyRecord.code === "string" || typeof bodyRecord.message === "string"
      ? body
      : null;
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
  const record = detail as { readonly [key: string]: CommerceJsonValue };
  const code = readString(record.code);
  const message = readString(record.message);
  const missing = isStringArray(record.missing) ? record.missing : undefined;
  const currency = readString(record.currency);
  const reason = readString(record.reason);
  const sweepId = readString(record.sweep_id);
  const sweepStatus = readString(record.sweep_status);
  const availableAmount = readString(record.available_amount);
  const unpaidPayments = typeof record.unpaid_payments === "number" && Number.isInteger(record.unpaid_payments)
    ? record.unpaid_payments
    : undefined;
  const openSettlements = typeof record.open_settlements === "number" && Number.isInteger(record.open_settlements)
    ? record.open_settlements
    : undefined;
  if (code === null && message === null && missing === undefined && currency === null && reason === null
    && sweepId === null && sweepStatus === null && availableAmount === null
    && unpaidPayments === undefined && openSettlements === undefined) return null;
  return {
    ...(code === null ? {} : { code }),
    ...(message === null ? {} : { message }),
    ...(missing === undefined ? {} : { missing }),
    ...(currency === null ? {} : { currency }),
    ...(reason === null ? {} : { reason }),
    ...(sweepId === null ? {} : { sweep_id: sweepId }),
    ...(sweepStatus === null ? {} : { sweep_status: sweepStatus }),
    ...(availableAmount === null ? {} : { available_amount: availableAmount }),
    ...(unpaidPayments === undefined ? {} : { unpaid_payments: unpaidPayments }),
    ...(openSettlements === undefined ? {} : { open_settlements: openSettlements }),
  };
}

function readValidationErrorMessage(value: CommerceJsonValue | undefined): string | null {
  if (!Array.isArray(value)) return null;
  const messages: string[] = [];
  for (const item of value.slice(0, 5)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as { readonly [key: string]: CommerceJsonValue };
    const message = readString(record.msg);
    if (!message) continue;
    const location = Array.isArray(record.loc)
      ? record.loc.slice(0, 6).filter((part): part is string | number => typeof part === "string" || typeof part === "number").map(String)
      : [];
    messages.push(`${location.length ? `${location.join(".")}: ` : ""}${message.slice(0, 200)}`);
  }
  return messages.length ? messages.join("; ") : null;
}

async function readError(response: Response): Promise<{ message: string; detail: CommerceErrorDetail | null }> {
  const body = await response.json().catch(() => null) as CommerceJsonValue | null;
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const record = body as { detail?: CommerceJsonValue; message?: CommerceJsonValue; title?: CommerceJsonValue };
    const detail = readStructuredErrorDetail(body);
    return {
      message: detail?.message ?? readString(record.detail) ?? readValidationErrorMessage(record.detail) ?? readString(record.message) ?? readString(record.title) ?? safeErrorMessage(response.status),
      detail,
    };
  }
  return { message: safeErrorMessage(response.status), detail: null };
}

/** Converts a Commerce response into typed JSON or a status-preserving API error. */
export async function readCommerceResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await readError(response);
    throw new CommerceApiError(response.status, error.message, error.detail);
  }

  try {
    return await response.json() as T;
  } catch {
    throw new CommerceApiError(502, "The Commerce service returned invalid JSON.");
  }
}
