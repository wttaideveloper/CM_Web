import { CommerceApiError } from "./commerce-response";

export type WiseErrorCode =
  | "WISE_FORBIDDEN"
  | "WISE_ACCOUNT_NOT_FOUND"
  | "WISE_SWEEP_NOT_FOUND"
  | "SWEEP_QUOTE_EXPIRED"
  | "SWEEP_QUOTE_INVALIDATED"
  | "SWEEP_ALREADY_IN_PROGRESS"
  | "DUPLICATE_IDEMPOTENCY_KEY"
  | "SWEEP_NOT_RETRYABLE"
  | "SWEEP_NOT_RECONCILABLE"
  | "SWEEPS_UNSUPPORTED"
  | "BALANCE_NOT_ACTIONABLE"
  | "INSUFFICIENT_BALANCE"
  | "UNSUPPORTED_CURRENCY"
  | "WISE_REJECTED"
  | "INVALID_AMOUNT"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "INVALID_WISE_SETTINGS"
  | "WISE_NOT_CONFIGURED"
  | "WISE_UNAVAILABLE"
  | "WISE_RATE_UNAVAILABLE";

export interface WiseErrorPresentation {
  code: WiseErrorCode | null;
  titleKey: string;
  messageKey: string;
  refreshQuote: boolean;
  reason: string | null;
  sweepId: string | null;
  sweepStatus: string | null;
  availableAmount: string | null;
  currency: string | null;
}

const wiseErrorCodes: ReadonlySet<string> = new Set([
  "WISE_FORBIDDEN", "WISE_ACCOUNT_NOT_FOUND", "WISE_SWEEP_NOT_FOUND", "SWEEP_QUOTE_EXPIRED",
  "SWEEP_QUOTE_INVALIDATED", "SWEEP_ALREADY_IN_PROGRESS", "DUPLICATE_IDEMPOTENCY_KEY",
  "SWEEP_NOT_RETRYABLE", "SWEEP_NOT_RECONCILABLE", "SWEEPS_UNSUPPORTED", "BALANCE_NOT_ACTIONABLE",
  "INSUFFICIENT_BALANCE", "UNSUPPORTED_CURRENCY", "WISE_REJECTED", "INVALID_AMOUNT",
  "IDEMPOTENCY_KEY_REQUIRED", "INVALID_WISE_SETTINGS", "WISE_NOT_CONFIGURED", "WISE_UNAVAILABLE",
  "WISE_RATE_UNAVAILABLE",
]);

function isWiseErrorCode(value: string): value is WiseErrorCode {
  return wiseErrorCodes.has(value);
}

/** Maps every documented Wise API error code to a localized, safe UI message. */
export function mapWiseError(error: unknown): WiseErrorPresentation {
  const apiError = error instanceof CommerceApiError ? error : null;
  const candidate = apiError?.errorDetail?.code;
  const code = candidate && isWiseErrorCode(candidate) ? candidate : null;
  const key = code ?? (apiError?.status === 403 ? "WISE_FORBIDDEN" : apiError?.status === 404 ? "WISE_SWEEP_NOT_FOUND" : null);
  const details = apiError?.errorDetail;
  const reasonCode = code === "SWEEPS_UNSUPPORTED" || code === "BALANCE_NOT_ACTIONABLE" ? details?.reason ?? null : null;
  return {
    code,
    titleKey: key === "WISE_FORBIDDEN" ? "errors.forbiddenTitle" : "errors.requestFailedTitle",
    messageKey: key ? `errors.${key}` : "errors.generic",
    refreshQuote: key === "SWEEP_QUOTE_EXPIRED" || key === "SWEEP_QUOTE_INVALIDATED" || key === "DUPLICATE_IDEMPOTENCY_KEY",
    reason: reasonCode,
    sweepId: key === "SWEEP_ALREADY_IN_PROGRESS" ? details?.sweep_id ?? null : null,
    sweepStatus: key === "SWEEP_ALREADY_IN_PROGRESS" ? details?.sweep_status ?? null : null,
    availableAmount: key === "INSUFFICIENT_BALANCE" ? details?.available_amount ?? null : null,
    currency: key === "INSUFFICIENT_BALANCE" ? details?.currency ?? null : null,
  };
}
