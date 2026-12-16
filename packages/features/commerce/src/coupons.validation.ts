import type { CouponEditableFields, CouponModule, CouponResponse } from "./coupons.types";

/** Stable validation codes returned by client-side coupon form parsers. */
export type CouponValidationError =
  | "invalid_code"
  | "invalid_value"
  | "invalid_percentage"
  | "currency_required"
  | "invalid_currency"
  | "invalid_amount"
  | "invalid_expiry"
  | "expired_coupon"
  | "invalid_start_date"
  | "ends_before_start"
  | "invalid_usage_limit"
  | "invalid_max_discount"
  | "max_discount_percent_only"
  | "name_too_long"
  | "description_too_long";

/** Discriminated result returned by coupon form parsing helpers. */
export type CouponValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: CouponValidationError };

/** Controlled values shared by the Super Admin and Enterprise coupon forms. */
export interface CouponFormDraft {
  code: string;
  name: string;
  description: string;
  modules: readonly CouponModule[];
  discount_type: "percent" | "fixed";
  value: string;
  currency: string;
  max_discount: string;
  min_order_amount: string;
  starts_at: string;
  ends_at: string;
  usage_limit: string;
  per_customer_limit: string;
  is_active: boolean;
  original_starts_at: string | null;
  original_ends_at: string | null;
}

/** Creates an empty draft suitable for a new coupon form. */
export function createEmptyCouponDraft(): CouponFormDraft {
  return {
    code: "",
    name: "",
    description: "",
    modules: [],
    discount_type: "percent",
    value: "",
    currency: "",
    max_discount: "",
    min_order_amount: "",
    starts_at: "",
    ends_at: "",
    usage_limit: "",
    per_customer_limit: "",
    is_active: true,
    original_starts_at: null,
    original_ends_at: null,
  };
}

/** Maps an API coupon to editable form values, converting UTC timestamps to local input values. */
export function couponToFormDraft(coupon: Pick<CouponResponse, keyof CouponEditableFields>): CouponFormDraft {
  return {
    code: coupon.code,
    name: coupon.name ?? "",
    description: coupon.description ?? "",
    modules: coupon.modules ?? [],
    discount_type: coupon.discount_type,
    value: coupon.value,
    currency: coupon.currency ?? "",
    max_discount: coupon.max_discount ?? "",
    min_order_amount: coupon.min_order_amount ?? "",
    starts_at: toLocalDateTimeInput(coupon.starts_at),
    ends_at: toLocalDateTimeInput(coupon.ends_at),
    usage_limit: coupon.usage_limit === null ? "" : String(coupon.usage_limit),
    per_customer_limit: coupon.per_customer_limit === null ? "" : String(coupon.per_customer_limit),
    is_active: coupon.is_active,
    original_starts_at: coupon.starts_at,
    original_ends_at: coupon.ends_at,
  };
}

/** Validates the coupon form and returns fields in the current backend's exact API shape. */
export function buildCouponEditableFields(
  draft: CouponFormDraft,
  options: { now?: number; allowExpiredEnd?: boolean } = {},
): CouponValidationResult<CouponEditableFields> {
  const code = draft.code.trim();
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(code)) return { ok: false, error: "invalid_code" };
  if (draft.name.trim().length > 120) return { ok: false, error: "name_too_long" };
  if (draft.description.trim().length > 2000) return { ok: false, error: "description_too_long" };

  const value = parseDecimalAmount(draft.value, false, false);
  if (value === null || value === undefined) return { ok: false, error: "invalid_value" };
  if (draft.discount_type === "percent" && Number(value) > 100) {
    return { ok: false, error: "invalid_percentage" };
  }

  const currency = draft.currency.trim().toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "invalid_currency" };
  if (draft.discount_type === "fixed" && !currency) return { ok: false, error: "currency_required" };

  const minOrder = parseDecimalAmount(draft.min_order_amount, true, true);
  if (minOrder === null) return { ok: false, error: "invalid_amount" };
  const maxDiscount = parseDecimalAmount(draft.max_discount, true, false);
  if (maxDiscount === null) return { ok: false, error: "invalid_max_discount" };
  if (draft.discount_type === "fixed" && maxDiscount !== undefined) {
    return { ok: false, error: "max_discount_percent_only" };
  }

  const startsAt = draft.original_starts_at && toLocalDateTimeInput(draft.original_starts_at) === draft.starts_at
    ? draft.original_starts_at
    : parseDateTime(draft.starts_at);
  if (startsAt === undefined) return { ok: false, error: "invalid_start_date" };
  const endsAt = draft.original_ends_at && toLocalDateTimeInput(draft.original_ends_at) === draft.ends_at
    ? draft.original_ends_at
    : parseDateTime(draft.ends_at);
  if (endsAt === undefined) return { ok: false, error: "invalid_expiry" };
  if (endsAt !== null && !options.allowExpiredEnd && Date.parse(endsAt) <= (options.now ?? Date.now())) {
    return { ok: false, error: "expired_coupon" };
  }
  if (startsAt !== null && endsAt !== null && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return { ok: false, error: "ends_before_start" };
  }

  const usageLimit = parseCouponUsageLimit(draft.usage_limit);
  if (!usageLimit.ok) return usageLimit;
  const perCustomerLimit = parseCouponUsageLimit(draft.per_customer_limit);
  if (!perCustomerLimit.ok) return perCustomerLimit;

  return {
    ok: true,
    value: {
      code: code.toUpperCase(),
      name: draft.name.trim() || null,
      description: draft.description.trim() || null,
      modules: draft.modules.length ? [...new Set(draft.modules)] : null,
      discount_type: draft.discount_type,
      value,
      currency: currency || null,
      max_discount: maxDiscount ?? null,
      min_order_amount: minOrder ?? null,
      starts_at: startsAt,
      ends_at: endsAt,
      usage_limit: usageLimit.value ?? null,
      per_customer_limit: perCustomerLimit.value ?? null,
      is_active: draft.is_active,
    },
  };
}

/** Parses an optional local datetime input into an ISO timestamp and rejects invalid or past dates. */
export function parseCouponExpiry(value: string, now = Date.now()): CouponValidationResult<string | undefined> {
  if (!value.trim()) return { ok: true, value: undefined };
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return { ok: false, error: "invalid_expiry" };
  if (timestamp <= now) return { ok: false, error: "expired_coupon" };
  return { ok: true, value: new Date(timestamp).toISOString() };
}

/** Parses an optional coupon usage limit as a positive whole number. */
export function parseCouponUsageLimit(value: string): CouponValidationResult<number | undefined> {
  if (!value.trim()) return { ok: true, value: undefined };
  const limit = Number(value);
  if (!Number.isSafeInteger(limit) || limit <= 0) return { ok: false, error: "invalid_usage_limit" };
  return { ok: true, value: limit };
}

function parseDecimalAmount(value: string, optional: boolean, allowZero: boolean): string | undefined | null {
  const trimmed = value.trim();
  if (!trimmed) return optional ? undefined : null;
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || (allowZero ? numeric < 0 : numeric <= 0)) return null;
  return trimmed;
}

function parseDateTime(value: string): string | null | undefined {
  if (!value.trim()) return null;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
}

function toLocalDateTimeInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
