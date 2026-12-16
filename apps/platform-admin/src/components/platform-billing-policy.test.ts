import assert from "node:assert/strict";
import test from "node:test";

import { normalizePlatformBillingPolicy, validatePlatformBillingPolicyDraft } from "./PlatformPaymentPolicyPanel.tsx";

test("normalizePlatformBillingPolicy preserves backend default values without changing them", () => {
  const draft = normalizePlatformBillingPolicy({
    enterprise_gateway_selection: false,
    platform_gateway: "stripe",
    settlement_mode: "manual",
    hold_days: 7,
    saved_methods_enabled: true,
  });
  assert.deepEqual(draft, {
    enterprise_gateway_selection: false,
    platform_gateway: "stripe",
    settlement_mode: "manual",
    hold_days: "7",
    saved_methods_enabled: true,
  });
});

test("normalizePlatformBillingPolicy preserves valid values", () => {
  const draft = normalizePlatformBillingPolicy({
    enterprise_gateway_selection: true,
    platform_gateway: "paypal",
    settlement_mode: "automatic",
    hold_days: 7,
    saved_methods_enabled: true,
  });
  assert.deepEqual(draft, {
    enterprise_gateway_selection: true,
    platform_gateway: "paypal",
    settlement_mode: "automatic",
    hold_days: "7",
    saved_methods_enabled: true,
  });
});

test("validatePlatformBillingPolicyDraft accepts valid payload and trims hold days", () => {
  const result = validatePlatformBillingPolicyDraft({
    enterprise_gateway_selection: false,
    platform_gateway: "plaid",
    settlement_mode: "manual",
    hold_days: " 14 ",
    saved_methods_enabled: true,
  });
  assert.deepEqual(result, {
    value: {
      enterprise_gateway_selection: false,
      platform_gateway: "plaid",
      settlement_mode: "manual",
      hold_days: 14,
      saved_methods_enabled: true,
    },
  });
});

test("validatePlatformBillingPolicyDraft rejects invalid hold days", () => {
  const invalid = validatePlatformBillingPolicyDraft({
    enterprise_gateway_selection: true,
    platform_gateway: "stripe",
    settlement_mode: "automatic",
    hold_days: "2.5",
    saved_methods_enabled: false,
  });
  assert.deepEqual(invalid, { error: "holdDaysWholeNumber" });
});
