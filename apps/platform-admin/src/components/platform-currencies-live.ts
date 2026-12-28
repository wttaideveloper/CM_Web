import { CommerceApiError, type CommerceJsonValue, type RateHistoryResponse } from "@ihp/commerce";

export const DEFAULT_RATE_MAX_AGE_HOURS = 48;

/** Details needed to explain active currencies missing from the automatic rate feed. */
export interface RatesUnavailableDetails {
  readonly missing: readonly string[];
}

export interface CurrencyDeactivationErrorDetails {
  readonly kind: "unsettled_balance" | "base_currency";
  readonly currency: string | null;
  readonly unpaidPayments: number;
  readonly openSettlements: number;
}

/** Parses the documented 409 currency-deactivation guards for localized rendering. */
export function readCurrencyDeactivationError(error: unknown): CurrencyDeactivationErrorDetails | null {
  if (!(error instanceof CommerceApiError) || error.status !== 409) return null;
  const detail = error.errorDetail;
  if (detail?.code === "CURRENCY_HAS_UNSETTLED_BALANCE") {
    return {
      kind: "unsettled_balance",
      currency: detail.currency?.trim().toUpperCase() || null,
      unpaidPayments:
        typeof detail.unpaid_payments === "number" && Number.isFinite(detail.unpaid_payments)
          ? detail.unpaid_payments
          : 0,
      openSettlements:
        typeof detail.open_settlements === "number" && Number.isFinite(detail.open_settlements)
          ? detail.open_settlements
          : 0,
    };
  }
  if (/base currency/i.test(error.message)) {
    return { kind: "base_currency", currency: null, unpaidPayments: 0, openSettlements: 0 };
  }
  return null;
}

/** Reads the configured backend stale threshold, using its documented default when unavailable. */
export function readRateMaxAgeHours(value: CommerceJsonValue | undefined): number {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return DEFAULT_RATE_MAX_AGE_HOURS;
  }
  const maxAgeHours = (value as { readonly [key: string]: CommerceJsonValue }).max_age_hours;
  return typeof maxAgeHours === "number" &&
    Number.isInteger(maxAgeHours) &&
    maxAgeHours >= 1 &&
    maxAgeHours <= 720
    ? maxAgeHours
    : DEFAULT_RATE_MAX_AGE_HOURS;
}

/** Reports whether an unpinned exchange rate exceeds the configured backend age limit. */
export function isStaleExchangeRate(
  updatedAt: string | null | undefined,
  maxAgeHours: number = DEFAULT_RATE_MAX_AGE_HOURS,
  nowMs: number = Date.now(),
  pinned: boolean = false,
): boolean {
  if (pinned || !updatedAt || !Number.isFinite(maxAgeHours) || maxAgeHours <= 0) return false;
  const timestamp = Date.parse(updatedAt);
  return Number.isFinite(timestamp) && nowMs - timestamp > maxAgeHours * 60 * 60 * 1000;
}

/** Checks a rate set for any stale, unpinned row. */
export function hasStaleExchangeRates(
  rates: readonly { updated_at?: string | null; pinned?: boolean }[],
  maxAgeHours: number,
  nowMs: number = Date.now(),
): boolean {
  return rates.some((rate) =>
    isStaleExchangeRate(rate.updated_at, maxAgeHours, nowMs, rate.pinned === true),
  );
}

/** Reads only a backend-supplied base-currency value without deriving or converting it. */
export function readBaseCurrency(value: CommerceJsonValue | undefined, fallback?: string): string {
  if (typeof value === "string" && value.trim()) return value;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const candidate = (value as { readonly [key: string]: CommerceJsonValue }).base_currency;
    if (typeof candidate === "string" && candidate.trim()) return candidate;
  }
  return fallback?.trim() || "";
}

/** Reads the documented missing-currency detail from a 503 base-currency error. */
export function readRatesUnavailableError(error: unknown): RatesUnavailableDetails | null {
  if (!(error instanceof CommerceApiError) || error.status !== 503) return null;
  const detail = error.errorDetail;
  if (detail?.code !== "RATES_UNAVAILABLE" || !Array.isArray(detail.missing)) return null;
  if (!detail.missing.every((currency) => typeof currency === "string")) return null;
  return { missing: detail.missing };
}

/** Resolves safe UI pagination from the request when the backend omits echoed page fields. */
export function resolveRateHistoryPagination(
  response: RateHistoryResponse | undefined,
  requestedPage: number,
  requestedPageSize: number,
): { page: number; pageSize: number; total: number; totalPages: number } {
  const responsePage = response?.page;
  const responsePageSize = response?.page_size;
  const responseTotal = response?.total;
  const page = typeof responsePage === "number" && Number.isInteger(responsePage) && responsePage > 0 ? responsePage : requestedPage;
  const pageSize = typeof responsePageSize === "number" && Number.isInteger(responsePageSize) && responsePageSize > 0 ? responsePageSize : requestedPageSize;
  const total = typeof responseTotal === "number" && Number.isFinite(responseTotal) && responseTotal >= 0 ? responseTotal : 0;
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
