import assert from "node:assert/strict";
import test from "node:test";

import { getReportBaseCurrencyStatus, omitReportFields, shouldGroupBaseCurrencyTotals } from "./report-currency.ts";

test("base currency status is consistent only when all report rows are available and match", () => {
  assert.equal(getReportBaseCurrencyStatus([{ base_currency: "usd" }, { base_currency: "USD" }], "USD", 2), "consistent");
  assert.equal(getReportBaseCurrencyStatus([], "USD", 0), "consistent");
  assert.equal(getReportBaseCurrencyStatus([{ base_currency: "INR" }], "USD", 1), "mixed");
  assert.equal(getReportBaseCurrencyStatus([{ base_currency: "INR" }, { base_currency: "USD" }], "USD", 2), "mixed");
});

test("base currency status is unknown when pagination or missing currency prevents verification", () => {
  assert.equal(getReportBaseCurrencyStatus([{ base_currency: "USD" }], "USD", 2), "unknown");
  assert.equal(getReportBaseCurrencyStatus([{ payment_id: "payment-1" }], "USD", 1), "unknown");
  assert.equal(getReportBaseCurrencyStatus([], undefined, 0), "unknown");
});

test("backend mixed flag selects grouped totals while false is trusted when the base currency is known", () => {
  assert.equal(shouldGroupBaseCurrencyTotals(true, [{ base_currency: "INR" }], "USD", 1), true);
  assert.equal(shouldGroupBaseCurrencyTotals(false, [{ base_currency: "USD" }], "USD", 2), false);
  assert.equal(shouldGroupBaseCurrencyTotals(undefined, [{ base_currency: "USD" }], "USD", 2), true);
  assert.equal(shouldGroupBaseCurrencyTotals(false, [{ base_currency: "INR" }], "USD", 1), true);
});

test("ambiguous aggregate filtering preserves per-payment base values", () => {
  const record = {
    base_collected: "250.00",
    base_currency: "INR",
    base_total: "250.00",
    payments: 2,
  };
  assert.deepEqual(omitReportFields(record, ["base_collected"]), {
    base_currency: "INR",
    base_total: "250.00",
    payments: 2,
  });
});
