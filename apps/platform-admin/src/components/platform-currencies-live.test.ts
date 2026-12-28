import assert from "node:assert/strict";
import test from "node:test";

test("currency integration preserves authoritative base currency values", { timeout: 15000 }, async () => {
  const { readBaseCurrency } = await import(new URL("./platform-currencies-live.ts", import.meta.url).href);
  assert.equal(readBaseCurrency("INR"), "INR");
  assert.equal(readBaseCurrency({ base_currency: "INR" }), "INR");
  assert.equal(readBaseCurrency(undefined, "INR"), "INR");
  assert.equal(readBaseCurrency({ loaded_rates: 1912 }), "");
});

test("rate history uses requested pagination when the live response omits echoed fields", async () => {
  const { resolveRateHistoryPagination } = await import(new URL("./platform-currencies-live.ts", import.meta.url).href);
  const result = resolveRateHistoryPagination({ items: [], total: 1916 }, 1, 25);
  assert.deepEqual(result, { page: 1, pageSize: 25, total: 1916, totalPages: 77 });
  assert.equal(resolveRateHistoryPagination({ items: [], total: 1916 }, 2, 25).page, 2);
});

test("stale-rate detection uses the configured age and exempts pinned rates", async () => {
  const { isStaleExchangeRate, readRateMaxAgeHours } = await import(new URL("./platform-currencies-live.ts", import.meta.url).href);
  const now = Date.parse("2026-12-24T12:00:00Z");
  const updatedAt = "2026-12-23T12:00:00Z";
  assert.equal(readRateMaxAgeHours({ max_age_hours: 12 }), 12);
  assert.equal(readRateMaxAgeHours(undefined), 48);
  assert.equal(isStaleExchangeRate(updatedAt, 12, now), true);
  assert.equal(isStaleExchangeRate(updatedAt, 72, now), false);
  assert.equal(isStaleExchangeRate("2026-12-22T11:59:59Z", 48, now), true);
  assert.equal(isStaleExchangeRate("2026-12-22T11:59:59Z", 12, now, true), false);
  assert.equal(isStaleExchangeRate(null, 12, now), false);
});

test("RATES_UNAVAILABLE parsing preserves the exact missing currency codes", async () => {
  const [{ CommerceApiError }, { readRatesUnavailableError }] = await Promise.all([
    import("@ihp/commerce"),
    import(new URL("./platform-currencies-live.ts", import.meta.url).href),
  ]);
  const error = new CommerceApiError(503, "Automatic rates are unavailable.", {
    code: "RATES_UNAVAILABLE",
    message: "Automatic rates are unavailable.",
    missing: ["AED", "ALL"],
  });

  assert.deepEqual(readRatesUnavailableError(error), {
    missing: ["AED", "ALL"],
  });
  assert.equal(readRatesUnavailableError(new CommerceApiError(502, error.message, error.errorDetail)), null);
});
