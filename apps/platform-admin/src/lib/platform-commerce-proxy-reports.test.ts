import assert from "node:assert/strict";
import test from "node:test";

const CHAT_API_BASE_URL = "https://chat.example.test/api/v1";

async function getProxyHelpers() {
  return import(new URL("./platform-commerce-proxy.ts", import.meta.url).href);
}

test("Platform BFF allowlists report, tax report, audit and reconciliation GET resources only", async () => {
  const { isPlatformCommerceReadPath, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const runId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const allowed = [
    ["payment-reports", "payments"], ["payment-reports", "refunds"], ["payment-reports", "settlements"],
    ["payment-reports", "currency"], ["payment-reports", "exchange-rates"], ["payment-reports", "reconciliation"],
    ["tax", "reports"], ["finance", "audit"], ["finance", "reconciliation"], ["finance", "reconciliation", runId], ["finance", "export"],
  ];
  for (const path of allowed) assert.equal(isPlatformCommerceReadPath(path), true, path.join("/"));
  for (const path of [["finance", "audit", "export"], ["tax", "reports", "export"], ["payment-reports", "payments", "export"], ["finance", "reconciliation", "not-a-uuid", "resolve"]]) {
    assert.equal(isPlatformCommerceReadPath(path), false, path.join("/"));
  }
  const request = buildPlatformCommerceProxyRequest(
    ["payment-reports", "payments"],
    "http://localhost:3002/api/platform-super-admin/commerce/payment-reports/payments?date_from=2026-10-01&page=2&page_size=25",
    CHAT_API_BASE_URL,
  );
  assert.equal(request.upstreamUrl, "https://chat.example.test/api/v1/payment-reports/payments?date_from=2026-10-01&page=2&page_size=25");
  assert.equal(request.init.method, "GET");
  assert.deepEqual(request.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in (request.init.headers ?? {}), false);
});
