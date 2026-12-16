import { describe, expect, it } from "vitest";

import {
  buildCouponEditableFields,
  couponToFormDraft,
  createEmptyCouponDraft,
  parseCouponExpiry,
  parseCouponUsageLimit,
} from "./coupons.validation";

describe("coupon form validation", () => {
  it("omits blank expiration dates and usage limits", () => {
    expect(parseCouponExpiry("", 0)).toEqual({ ok: true, value: undefined });
    expect(parseCouponUsageLimit(" ")).toEqual({ ok: true, value: undefined });
  });

  it("normalizes future expiration dates and accepts positive integer limits", () => {
    expect(parseCouponExpiry("2030-01-01T10:00", 0).ok).toBe(true);
    expect(parseCouponUsageLimit("25")).toEqual({ ok: true, value: 25 });
  });

  it("rejects malformed or past expiration dates and non-positive/non-integer limits", () => {
    expect(parseCouponExpiry("not-a-date", 0)).toEqual({ ok: false, error: "invalid_expiry" });
    expect(parseCouponExpiry("2000-01-01T10:00", Date.now())).toEqual({ ok: false, error: "expired_coupon" });
    expect(parseCouponUsageLimit("1.5")).toEqual({ ok: false, error: "invalid_usage_limit" });
    expect(parseCouponUsageLimit("0")).toEqual({ ok: false, error: "invalid_usage_limit" });
  });

  it("builds the backend payload shape and normalizes code, currencies, modules, and dates", () => {
    const result = buildCouponEditableFields({
      ...createEmptyCouponDraft(),
      code: " spring-10 ",
      modules: ["product", "training", "product"],
      value: "10.00",
      currency: "usd",
      min_order_amount: "25.00",
      starts_at: "2030-01-01T10:00",
      ends_at: "2030-02-01T10:00",
      usage_limit: "100",
      per_customer_limit: "2",
    }, { now: 0 });

    expect(result).toEqual({
      ok: true,
      value: {
        code: "SPRING-10",
        name: null,
        description: null,
        modules: ["product", "training"],
        discount_type: "percent",
        value: "10.00",
        currency: "USD",
        max_discount: null,
        min_order_amount: "25.00",
        starts_at: new Date("2030-01-01T10:00").toISOString(),
        ends_at: new Date("2030-02-01T10:00").toISOString(),
        usage_limit: 100,
        per_customer_limit: 2,
        is_active: true,
      },
    });
  });

  it("requires a currency for fixed discounts and rejects invalid values or date ranges", () => {
    const draft = { ...createEmptyCouponDraft(), code: "FIXED10", discount_type: "fixed" as const, value: "10" };
    expect(buildCouponEditableFields(draft)).toEqual({ ok: false, error: "currency_required" });
    expect(buildCouponEditableFields({ ...draft, currency: "USD", value: "-1" })).toEqual({ ok: false, error: "invalid_value" });
    expect(buildCouponEditableFields({
      ...draft,
      currency: "USD",
      starts_at: "2030-02-01T10:00",
      ends_at: "2030-01-01T10:00",
    }, { now: 0 })).toEqual({ ok: false, error: "ends_before_start" });
  });

  it("maps existing coupons back to local editable values", () => {
    const originalEnd = "2030-01-01T10:20:30.123Z";
    const draft = couponToFormDraft({
      code: "SPRING",
      name: null,
      description: null,
      modules: null,
      discount_type: "percent",
      value: "10",
      currency: null,
      max_discount: null,
      min_order_amount: null,
      starts_at: null,
      ends_at: originalEnd,
      usage_limit: 5,
      per_customer_limit: null,
      is_active: false,
    });
    expect(draft.code).toBe("SPRING");
    expect(draft.usage_limit).toBe("5");
    expect(draft.is_active).toBe(false);
    const parsed = buildCouponEditableFields(draft, { now: 0 });
    expect(parsed.ok && parsed.value.ends_at).toBe(originalEnd);
  });
});
