import assert from "node:assert/strict";
import test from "node:test";
import type { EnterpriseCurrencySettings } from "@ihp/commerce";

import {
  assertEnterpriseCurrencyScope,
  enterpriseCurrencySettingsQueryKey,
  getEnterprisePlanCurrencies,
} from "./enterprise-currencies.ts";

const settings: EnterpriseCurrencySettings = {
  enterprise_id: "enterprise-1",
  tenant_id: "tenant-1",
  allowed_currencies: ["INR", "USD"],
  settlement_currency: "INR",
  base_currency: "INR",
};

test("currency settings must match both authenticated enterprise and tenant", () => {
  assert.equal(assertEnterpriseCurrencyScope(settings, "enterprise-1", "tenant-1"), settings);
  assert.throws(() => assertEnterpriseCurrencyScope(settings, "enterprise-2", "tenant-1"), /authenticated enterprise and tenant/);
  assert.throws(() => assertEnterpriseCurrencyScope(settings, "enterprise-1", "tenant-2"), /authenticated enterprise and tenant/);
});

test("currency settings queries are scoped to the tenant and enterprise", () => {
  assert.deepEqual(enterpriseCurrencySettingsQueryKey("tenant-1", "enterprise-1"), [
    "enterprise-commerce",
    "tenant-1",
    "enterprise-1",
    "currencies",
  ]);
  assert.notDeepEqual(
    enterpriseCurrencySettingsQueryKey("tenant-1", "enterprise-1"),
    enterpriseCurrencySettingsQueryKey("tenant-2", "enterprise-1"),
  );
});

test("enterprise plan currencies must be active and permitted by enterprise settings", () => {
  const currencies = [
    { code: "INR", name: "Indian Rupee", decimals: 2, is_active: true },
    { code: "USD", name: "US Dollar", decimals: 2, is_active: true },
    { code: "EUR", name: "Euro", decimals: 2, is_active: false },
  ];

  assert.deepEqual(getEnterprisePlanCurrencies(currencies, settings).map((currency) => currency.code), ["INR", "USD"]);
  assert.deepEqual(
    getEnterprisePlanCurrencies(currencies, { ...settings, allowed_currencies: null })
      .map((currency) => currency.code),
    ["INR", "USD"],
  );
  assert.deepEqual(
    getEnterprisePlanCurrencies(currencies, { ...settings, allowed_currencies: ["INR"] })
      .map((currency) => currency.code),
    ["INR"],
  );
});
