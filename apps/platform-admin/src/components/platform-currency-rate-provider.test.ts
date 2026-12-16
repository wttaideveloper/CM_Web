import assert from "node:assert/strict";
import test from "node:test";

import { buildRateProviderPayload, readRateProviderConfig } from "./platform-currency-rate-provider.ts";

test("reads and writes the supported rate source and refresh_minutes setting", () => {
  assert.deepEqual(readRateProviderConfig({ provider: "frankfurter", refresh_minutes: 30 }), {
    provider: "frankfurter",
    refreshMinutes: "30",
  });
  assert.deepEqual(buildRateProviderPayload("frankfurter", "30"), {
    provider: "frankfurter",
    refresh_minutes: 30,
  });
});

test("enforces supported providers and backend refresh interval bounds", () => {
  for (const refreshMinutes of ["4", "1.5", "1441", "-1", ""]) {
    assert.throws(() => buildRateProviderPayload("frankfurter", refreshMinutes));
  }
  assert.throws(() => buildRateProviderPayload("rates-api", "10"));
  assert.deepEqual(buildRateProviderPayload("manual", "1440"), { provider: "manual", refresh_minutes: 1440 });
});
