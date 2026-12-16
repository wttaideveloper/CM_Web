import assert from "node:assert/strict";
import test from "node:test";

import { cancelPayment, getPaymentEligibility, getPaymentPolicy, reviewPayment, savePaymentPolicy } from "./payments.service.ts";

const PAYMENT_POLICY = {
  enterprise_gateway_selection: true,
  platform_gateway: "stripe",
  settlement_mode: "automatic",
  hold_days: 7,
  saved_methods_enabled: true,
} as const;

test("getPaymentPolicy validates and returns the deployed billing policy response", async () => {
  let requestUrl = "";
  const policy = await getPaymentPolicy({
    baseUrl: "/api/enterprise-commerce",
    fetcher: async (input) => {
      requestUrl = String(input);
      return new Response(JSON.stringify(PAYMENT_POLICY), { status: 200 });
    },
  });

  assert.equal(requestUrl, "/api/enterprise-commerce/billing/policy");
  assert.deepEqual(policy, PAYMENT_POLICY);
});

test("getPaymentPolicy rejects incomplete policy responses instead of applying false defaults", async () => {
  await assert.rejects(
    getPaymentPolicy({
      fetcher: async () => new Response(JSON.stringify({ enterprise_gateway_selection: false }), { status: 200 }),
    }),
    /invalid payment policy/,
  );
});

test("savePaymentPolicy sends the exact policy contract to the existing endpoint", async () => {
  let requestMethod = "";
  let requestBody = "";
  const saved = await savePaymentPolicy(PAYMENT_POLICY, {
    fetcher: async (_input, init) => {
      requestMethod = String(init?.method);
      requestBody = String(init?.body);
      return new Response(JSON.stringify(PAYMENT_POLICY), { status: 200 });
    },
  });

  assert.equal(requestMethod, "PUT");
  assert.deepEqual(JSON.parse(requestBody), PAYMENT_POLICY);
  assert.deepEqual(saved, PAYMENT_POLICY);
});

test("getPaymentEligibility uses the existing billing endpoint and preserves backend reasons", async () => {
  let requestUrl = "";
  const eligibility = await getPaymentEligibility("payment-123", {
    baseUrl: "/api/enterprise-commerce",
    fetcher: async (input) => {
      requestUrl = String(input);
      return new Response(JSON.stringify({
        eligible: false,
        eligible_at: "2026-04-15T10:00:00",
        reasons: ["holding_period", "funds_not_cleared"],
      }), { status: 200 });
    },
  });

  assert.equal(requestUrl, "/api/enterprise-commerce/billing/payments/payment-123/eligibility");
  assert.deepEqual(eligibility, {
    eligible: false,
    eligible_at: "2026-04-15T10:00:00",
    reasons: ["holding_period", "funds_not_cleared"],
  });
});

test("payment review sends the deployed action payload through the selected BFF", async () => {
  let requestUrl = "";
  let requestBody = "";
  await reviewPayment(
    "payment-123",
    { action: "approve", note: "Verified by support" },
    {
      baseUrl: "/api/platform-super-admin/commerce",
      fetcher: async (input, init) => {
        requestUrl = String(input);
        requestBody = String(init?.body);
        return new Response(JSON.stringify({ status: "reviewed" }), { status: 200 });
      },
    },
  );

  assert.equal(requestUrl, "/api/platform-super-admin/commerce/payments/payment-123/resolve");
  assert.deepEqual(JSON.parse(requestBody), { action: "approve", note: "Verified by support" });
});

test("payment cancellation uses the documented payment action endpoint", async () => {
  let requestUrl = "";
  let requestMethod = "";
  const response = await cancelPayment("payment-123", {
    baseUrl: "/api/platform-super-admin/commerce",
    fetcher: async (input, init) => {
      requestUrl = String(input);
      requestMethod = String(init?.method);
      return new Response(JSON.stringify({ id: "payment-123", status: "cancelled" }), { status: 200 });
    },
  });

  assert.equal(requestUrl, "/api/platform-super-admin/commerce/payments/payment-123/cancel");
  assert.equal(requestMethod, "POST");
  assert.equal(response.status, "cancelled");
});
