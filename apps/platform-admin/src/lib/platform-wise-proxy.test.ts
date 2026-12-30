import assert from "node:assert/strict";
import { test } from "vitest";

const API_BASE = "https://marketplace.example.test/api/v1";
const SWEEP_ID = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

async function getProxyModules() {
  const [commerceProxy, wiseProxy] = await Promise.all([
    import("./platform-commerce-proxy.ts"),
    import("./platform-wise-proxy.ts"),
  ]);
  return { ...commerceProxy, ...wiseProxy };
}

test("Wise BFF allowlists exact reads and mutations with opaque account IDs and UUID sweep IDs", async () => {
  const {
    isPlatformCommerceReadPath,
    isPlatformCommerceMutationPathForMethod,
    isWiseAccountId,
    isWiseSweepId,
  } = await getProxyModules();

  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "status"]), true);
  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "accounts"]), true);
  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "accounts", "balance_123"]), true);
  assert.equal(isWiseAccountId("balance_123"), true);
  assert.equal(isWiseAccountId(SWEEP_ID), true);
  assert.equal(isWiseAccountId("balance/../other"), false);
  assert.equal(isWiseAccountId("a".repeat(41)), false);
  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "accounts", "balance/../other"]), false);
  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "sweeps", SWEEP_ID]), true);
  assert.equal(isWiseSweepId(SWEEP_ID), true);
  assert.equal(isWiseSweepId("balance_123"), false);
  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "sweeps", "not-a-uuid"]), false);

  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "settings"], "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "settings"], "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "sweeps", "quote"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "sweeps"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "sweeps", SWEEP_ID, "retry"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "sweeps", SWEEP_ID, "reconcile"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "wise", "sweeps", "invalid", "retry"], "POST"), false);
  assert.equal(isPlatformCommerceReadPath(["finance", "wise", "webhooks"]), false);
});

test("Wise BFF forwards an allowed Idempotency-Key only for sweep submission", async () => {
  const { buildPlatformCommerceMutationRequest } = await getProxyModules();
  const request = buildPlatformCommerceMutationRequest(
    ["finance", "wise", "sweeps"],
    "https://platform.example.test/api/platform-super-admin/commerce/finance/wise/sweeps",
    API_BASE,
    "POST",
    "wise-sweep-12345",
  );
  assert.equal(request.upstreamUrl, `${API_BASE}/finance/wise/sweeps`);
  assert.deepEqual(request.init.headers, {
    Accept: "application/json",
    "Content-Type": "application/json",
    "Idempotency-Key": "wise-sweep-12345",
  });
  assert.throws(() => buildPlatformCommerceMutationRequest(
    ["finance", "wise", "sweeps"],
    "https://platform.example.test/api/platform-super-admin/commerce/finance/wise/sweeps",
    API_BASE,
    "POST",
  ));
  assert.throws(() => buildPlatformCommerceMutationRequest(
    ["finance", "wise", "sweeps"],
    "https://platform.example.test/api/platform-super-admin/commerce/finance/wise/sweeps",
    API_BASE,
    "POST",
    "k".repeat(61),
  ));
});

test("Wise BFF accepts explicit null resets and rejects extra or non-string money payload fields", async () => {
  const { isValidWiseMutationBody } = await getProxyModules();
  assert.equal(isValidWiseMutationBody(
    ["finance", "wise", "settings"],
    "PUT",
    JSON.stringify({ wise_account_country: null, wise_target_sweep_currency: null }),
  ), true);
  assert.equal(isValidWiseMutationBody(
    ["finance", "wise", "settings"],
    "PUT",
    JSON.stringify({ wise_account_country: null, arbitrary: true }),
  ), false);
  assert.equal(isValidWiseMutationBody(
    ["finance", "wise", "sweeps", "quote"],
    "POST",
    JSON.stringify({ source_account_id: "balance_123", amount: 10.25 }),
  ), false);
  assert.equal(isValidWiseMutationBody(
    ["finance", "wise", "sweeps", "quote"],
    "POST",
    JSON.stringify({ source_account_id: "balance_123" }),
  ), true);
  assert.equal(isValidWiseMutationBody(
    ["finance", "wise", "sweeps"],
    "POST",
    JSON.stringify({ source_account_id: "balance_123", amount: "10.25", quote_key: "quote-key", injected: true }),
  ), false);
});

test("Wise BFF validates documented list query keys and exact enums", async () => {
  const { isValidWiseQuery } = await getProxyModules();
  assert.equal(isValidWiseQuery(
    ["finance", "wise", "accounts"],
    "https://platform.example.test/api?currency=USD&status=active&offset=0&limit=20",
  ), true);
  assert.equal(isValidWiseQuery(
    ["finance", "wise", "accounts"],
    "https://platform.example.test/api?status=unknown",
  ), false);
  assert.equal(isValidWiseQuery(
    ["finance", "wise", "sweeps"],
    "https://platform.example.test/api?status=unknown&format=csv",
  ), true);
  assert.equal(isValidWiseQuery(
    ["finance", "wise", "sweeps"],
    "https://platform.example.test/api?status=processing",
  ), false);
});
