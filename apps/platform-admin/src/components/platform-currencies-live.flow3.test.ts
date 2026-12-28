import { describe, expect, it } from "vitest";
import { CommerceApiError } from "@ihp/commerce";
import {
  hasStaleExchangeRates,
  isStaleExchangeRate,
  readRateMaxAgeHours,
  readCurrencyDeactivationError,
  readRatesUnavailableError,
} from "./platform-currencies-live";

describe("Platform currency stale-rate and missing-rate handling", () => {
  it("uses configured rate age and falls back to the backend default", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const updatedAt = "2026-12-23T12:00:00Z";
    expect(readRateMaxAgeHours({ max_age_hours: 12 })).toBe(12);
    expect(readRateMaxAgeHours(undefined)).toBe(48);
    expect(isStaleExchangeRate(updatedAt, 12, now)).toBe(true);
    expect(isStaleExchangeRate(updatedAt, 72, now)).toBe(false);
    expect(isStaleExchangeRate("2026-12-22T12:00:00Z", 48, now)).toBe(false);
    expect(isStaleExchangeRate("2026-12-22T11:59:59Z", 48, now)).toBe(true);
    expect(isStaleExchangeRate(null, 12, now)).toBe(false);
  });

  it("does not include old pinned rates in the stale-rate banner check", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const oldPinnedRate = {
      updated_at: "2026-12-20T12:00:00Z",
      pinned: true,
    };
    expect(isStaleExchangeRate(oldPinnedRate.updated_at, 12, now, true)).toBe(false);
    expect(hasStaleExchangeRates([oldPinnedRate], 12, now)).toBe(false);
    expect(
      hasStaleExchangeRates([{ ...oldPinnedRate, pinned: false }], 12, now),
    ).toBe(true);
  });

  it("preserves missing currency codes from RATES_UNAVAILABLE", () => {
    const error = new CommerceApiError(503, "Rates unavailable", {
      code: "RATES_UNAVAILABLE",
      missing: ["AED", "ALL"],
    });
    expect(readRatesUnavailableError(error)).toEqual({ missing: ["AED", "ALL"] });
  });

  it("parses both currency deactivation 409 shapes", () => {
    const unsettled = new CommerceApiError(409, "Cannot disable", {
      code: "CURRENCY_HAS_UNSETTLED_BALANCE",
      currency: "USD",
      unpaid_payments: 3,
      open_settlements: 2,
    });
    expect(readCurrencyDeactivationError(unsettled)).toEqual({
      kind: "unsettled_balance",
      currency: "USD",
      unpaidPayments: 3,
      openSettlements: 2,
    });
    expect(readCurrencyDeactivationError(new CommerceApiError(409, "The base currency cannot be switched off"))).toEqual({
      kind: "base_currency",
      currency: null,
      unpaidPayments: 0,
      openSettlements: 0,
    });
  });
});
