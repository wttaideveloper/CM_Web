import assert from "node:assert/strict";
import test from "node:test";

const CHAT_API_BASE_URL = "https://chat.example.test/api/v1";
const PAYMENT_ID = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

async function getProxyHelpers() {
  return import(new URL("./platform-commerce-proxy.ts", import.meta.url).href);
}

test("Platform BFF forwards a payment detail request through the server bridge", async () => {
  const { buildPlatformPaymentProxyRequest } = await getProxyHelpers();
  const proxyRequest = buildPlatformPaymentProxyRequest(
    ["payments", PAYMENT_ID],
    `http://localhost:3002/api/platform-super-admin/commerce/payments/${PAYMENT_ID}`,
    CHAT_API_BASE_URL,
  );
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const mockRequestSuperAdminUpstreamJson = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return { status: 200, body: { id: PAYMENT_ID } };
  };

  const response = await mockRequestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, proxyRequest.init);

  assert.equal(response.status, 200);
  assert.equal(calls[0]?.url, `https://chat.example.test/api/v1/payments/${PAYMENT_ID}`);
  assert.equal(calls[0]?.init.method, "GET");
  assert.deepEqual(calls[0]?.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in (calls[0]?.init.headers ?? {}), false);
});

test("Platform BFF allowlists exact service-fee and commission routes with strict UUIDs", async () => {
  const { isPlatformCommerceReadPath, isPlatformCommerceMutationPathForMethod, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const itemId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const itemPath = ["finance", "products", itemId, "commission"];
  assert.equal(isPlatformCommerceReadPath(["finance", "service-fee-policy"]), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["finance", "service-fee-policy"], "PUT"), true);
  assert.equal(isPlatformCommerceReadPath(["finance", "products", "commission"]), true);
  assert.equal(isPlatformCommerceReadPath(itemPath), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(itemPath, "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(itemPath, "POST"), false);
  assert.equal(isPlatformCommerceReadPath(["finance", "products", "not-a-uuid", "commission"]), false);
  assert.equal(isPlatformCommerceReadPath(["finance", "services", "46fcd847-ee32-4f75-1bc8-a3cbb9d6a174", "commission"]), false);

  const request = buildPlatformCommerceProxyRequest(
    ["finance", "products", "commission"],
    `https://platform.test/api/platform-super-admin/commerce/finance/products/commission?enterprise_id=${itemId}&offset=0&limit=25`,
    CHAT_API_BASE_URL,
  );
  assert.equal(request.upstreamUrl, `https://chat.example.test/api/v1/finance/products/commission?enterprise_id=${itemId}&offset=0&limit=25`);
  assert.throws(() => buildPlatformCommerceProxyRequest(
    ["finance", "products", "commission"],
    "https://platform.test/api/platform-super-admin/commerce/finance/products/commission?tenant_id=external",
    CHAT_API_BASE_URL,
  ));
});

test("Platform BFF forwards only read-only settlement list, detail and config paths", async () => {
  const { isPlatformCommerceReadPath, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const settlementId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  for (const path of [["settlements"], ["settlements", settlementId], ["settlements", "config"]]) {
    assert.equal(isPlatformCommerceReadPath(path), true);
  }
  for (const path of [["settlements", "not-a-uuid"], ["settlements", settlementId, "pay"], ["settlements", "run"]]) {
    assert.equal(isPlatformCommerceReadPath(path), false);
  }

  const requests = [
    buildPlatformCommerceProxyRequest(["settlements"], "http://localhost:3002/api/platform-super-admin/commerce/settlements?tenant_id=tenant-1&status=completed&page=2&page_size=25", CHAT_API_BASE_URL),
    buildPlatformCommerceProxyRequest(["settlements", settlementId], `http://localhost:3002/api/platform-super-admin/commerce/settlements/${settlementId}`, CHAT_API_BASE_URL),
    buildPlatformCommerceProxyRequest(["settlements", "config"], "http://localhost:3002/api/platform-super-admin/commerce/settlements/config?tenant_id=tenant-1", CHAT_API_BASE_URL),
  ];
  assert.equal(requests[0]?.upstreamUrl, "https://chat.example.test/api/v1/settlements?tenant_id=tenant-1&status=completed&page=2&page_size=25");
  assert.equal(requests[1]?.upstreamUrl, `https://chat.example.test/api/v1/settlements/${settlementId}`);
  assert.equal(requests[2]?.upstreamUrl, "https://chat.example.test/api/v1/settlements/config?tenant_id=tenant-1");
  for (const request of requests) {
    assert.equal(request.init.method, "GET");
    assert.deepEqual(request.init.headers, { Accept: "application/json" });
    assert.equal("Authorization" in (request.init.headers ?? {}), false);
  }
});

test("Platform BFF forwards nested gateway history with query parameters", async () => {
  const { buildPlatformPaymentProxyRequest } = await getProxyHelpers();
  const proxyRequest = buildPlatformPaymentProxyRequest(
    ["payments", PAYMENT_ID, "transactions"],
    `http://localhost:3002/api/platform-super-admin/commerce/payments/${PAYMENT_ID}/transactions?include=attempts`,
    CHAT_API_BASE_URL,
  );

  assert.equal(
    proxyRequest.upstreamUrl,
    `https://chat.example.test/api/v1/payments/${PAYMENT_ID}/transactions?include=attempts`,
  );
  assert.equal(proxyRequest.init.method, "GET");
});

test("Platform BFF forwards documented coupon reads and exact mutation methods", async () => {
  const { isPlatformCommerceReadPath, isPlatformCommerceMutationPathForMethod, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const couponId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  assert.equal(isPlatformCommerceReadPath(["coupons"]), true);
  assert.equal(isPlatformCommerceReadPath(["coupons", couponId]), true);
  assert.equal(isPlatformCommerceReadPath(["coupons", couponId, "redemptions"]), true);
  assert.equal(isPlatformCommerceReadPath(["coupons", "unexpected"]), false);

  const request = buildPlatformCommerceProxyRequest(
    ["coupons"],
    "http://localhost:3002/api/platform-super-admin/commerce/coupons?scope=enterprise&state=active&page=2&page_size=20",
    CHAT_API_BASE_URL,
  );
  assert.equal(request.upstreamUrl, "https://chat.example.test/api/v1/coupons?scope=enterprise&state=active&page=2&page_size=20");
  assert.equal(request.init.method, "GET");
  assert.throws(() => buildPlatformCommerceProxyRequest(
    ["coupons"],
    "http://localhost:3002/api/platform-super-admin/commerce/coupons?tenant_id=tenant-1",
    CHAT_API_BASE_URL,
  ));

  assert.equal(isPlatformCommerceMutationPathForMethod(["coupons"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["coupons", couponId], "PATCH"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["coupons", couponId], "DELETE"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["coupons", couponId], "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["coupons", "invalid"], "PATCH"), false);
});

test("Currency mutations and reads use exact platform BFF methods", async () => {
  const { isPlatformCommerceMutationPathForMethod, isPlatformCommerceReadPath, buildPlatformCommerceMutationRequest } = await getProxyHelpers();
  assert.equal(isPlatformCommerceReadPath(["currencies", "base"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies", "rate-provider"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies", "enterprises", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"]), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["currencies", "base"], "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["currencies", "rate-provider"], "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["currencies", "USD"], "PATCH"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["tax", "rules", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"], "DELETE"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["tax", "rules"], "DELETE"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["tax", "provider-config"], "DELETE"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["settlements", "run"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["settlements", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", "pay"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["currencies", "base"], "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["currencies", "USD"], "PUT"), false);
  const deleteRule = buildPlatformCommerceMutationRequest(
    ["tax", "rules", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"],
    "https://platform.test/api/platform-super-admin/commerce/tax/rules/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174",
    CHAT_API_BASE_URL,
    "DELETE",
  );
  assert.equal(deleteRule.upstreamUrl, "https://chat.example.test/api/v1/tax/rules/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174");
  assert.equal(deleteRule.init.method, "DELETE");
});

test("Stripe code verification is a POST-only BFF mutation", async () => {
  const { isPlatformCommerceMutationPathForMethod, buildPlatformCommerceMutationRequest } = await getProxyHelpers();
  const path = ["tax", "provider-config", "verify-codes"];
  assert.equal(isPlatformCommerceMutationPathForMethod(path, "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(path, "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(path, "PATCH"), false);

  const request = buildPlatformCommerceMutationRequest(
    path,
    "https://platform.test/api/platform-super-admin/commerce/tax/provider-config/verify-codes",
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(request.upstreamUrl, "https://chat.example.test/api/v1/tax/provider-config/verify-codes");
  assert.deepEqual(request.init.headers, { Accept: "application/json", "Content-Type": "application/json" });
});

test("Platform invoice-logo proxy accepts only generated-logo image paths", async () => {
  const { isPlatformCommerceReadPath, isPlatformCommerceUploadPath, isPlatformInvoiceLogoPath, buildPlatformCommerceProxyRequest, buildPlatformCommerceUploadRequest } = await getProxyHelpers();
  const filename = "0123456789abcdef0123456789abcdef.png";
  const path = ["uploads", "invoice-logos", filename];
  assert.equal(isPlatformCommerceUploadPath(["uploads"]), true);
  assert.equal(isPlatformInvoiceLogoPath(path), true);
  assert.equal(isPlatformCommerceReadPath(path), true);
  assert.equal(isPlatformCommerceReadPath(["uploads", "general", filename]), false);
  assert.equal(isPlatformCommerceReadPath(["uploads", "invoice-logos", "../outside.png"]), false);

  const upload = buildPlatformCommerceUploadRequest(CHAT_API_BASE_URL);
  assert.equal(upload.upstreamUrl, "https://chat.example.test/api/v1/uploads/");
  assert.deepEqual(upload.init.headers, { Accept: "application/json" });
  const image = buildPlatformCommerceProxyRequest(
    path,
    `https://platform.test/api/platform-super-admin/commerce/uploads/invoice-logos/${filename}`,
    CHAT_API_BASE_URL,
  );
  assert.equal(image.upstreamUrl, `https://chat.example.test/api/v1/uploads/invoice-logos/${filename}`);
  assert.deepEqual(image.init.headers, { Accept: "image/*" });
});

test("Payment BFF allowlist rejects unrelated or malformed paths", async () => {
  const { isPlatformCommerceReadPath, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  assert.equal(isPlatformCommerceReadPath(["payments"]), true);
  assert.equal(isPlatformCommerceReadPath(["payments", PAYMENT_ID]), true);
  assert.equal(isPlatformCommerceReadPath(["payments", PAYMENT_ID, "transactions"]), true);
  assert.equal(isPlatformCommerceReadPath(["payments", "payment-123"]), false);
  assert.equal(isPlatformCommerceReadPath(["payments", "payment-123", "transactions"]), false);
  assert.equal(isPlatformCommerceReadPath(["payments", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a17z"]), false);
  assert.throws(() => buildPlatformCommerceProxyRequest(["payments", "payment-123"], "https://platform.test", CHAT_API_BASE_URL));
  assert.equal(isPlatformCommerceReadPath(["payment-reports", "overview"]), true);
  assert.equal(isPlatformCommerceReadPath(["finance", "gateway-status"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies", "admin", "all"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies", "base"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies", "rates"]), true);
  assert.equal(isPlatformCommerceReadPath(["currencies", "rates", "history"]), true);
  assert.equal(isPlatformCommerceReadPath(["refunds", "refund-123"]), false);
  assert.equal(isPlatformCommerceReadPath(["payments", "payment-123", "refunds"]), false);
  assert.equal(isPlatformCommerceReadPath(["currencies", "rates", "history", "extra"]), false);
});

test("Platform BFF forwards paginated currency history without browser credentials", async () => {
  const { buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const proxyRequest = buildPlatformCommerceProxyRequest(
    ["currencies", "rates", "history"],
    "http://localhost:3002/api/platform-super-admin/commerce/currencies/rates/history?quote=USD&page=2&page_size=25",
    CHAT_API_BASE_URL,
  );

  assert.equal(
    proxyRequest.upstreamUrl,
    "https://chat.example.test/api/v1/currencies/rates/history?quote=USD&page=2&page_size=25",
  );
  assert.deepEqual(proxyRequest.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in (proxyRequest.init.headers ?? {}), false);
});

test("Platform BFF forwards gateway status without browser credentials", async () => {
  const { buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const proxyRequest = buildPlatformCommerceProxyRequest(
    ["finance", "gateway-status"],
    "http://localhost:3002/api/platform-super-admin/commerce/finance/gateway-status",
    CHAT_API_BASE_URL,
  );

  assert.equal(proxyRequest.upstreamUrl, "https://chat.example.test/api/v1/finance/gateway-status");
  assert.equal(proxyRequest.init.method, "GET");
  assert.deepEqual(proxyRequest.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in (proxyRequest.init.headers ?? {}), false);
});

test("Platform BFF forwards the overview report with supported query parameters", async () => {
  const { buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const proxyRequest = buildPlatformCommerceProxyRequest(
    ["payment-reports", "overview"],
    "http://localhost:3002/api/platform-super-admin/commerce/payment-reports/overview?date_from=2026-01-01&tenant_id=tenant-7",
    CHAT_API_BASE_URL,
  );

  assert.equal(
    proxyRequest.upstreamUrl,
    "https://chat.example.test/api/v1/payment-reports/overview?date_from=2026-01-01&tenant_id=tenant-7",
  );
  assert.equal(proxyRequest.init.method, "GET");
  assert.deepEqual(proxyRequest.init.headers, { Accept: "application/json" });
});

test("Platform BFF allows only the documented read-only tax paths", async () => {
  const { isPlatformCommerceReadPath } = await getProxyHelpers();
  const ruleId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const newerUuid = "0192ac34-1234-7abc-8def-0123456789ab";
  assert.equal(isPlatformCommerceReadPath(["tax", "rules"]), true);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", ruleId, "versions"]), true);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", newerUuid, "versions"]), true);
  assert.equal(isPlatformCommerceReadPath(["tax", "history"]), true);
  assert.equal(isPlatformCommerceReadPath(["tax", "exemptions"]), true);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", "not-a-uuid", "versions"]), false);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", ruleId]), false);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", ruleId, "versions", "extra"]), false);
  assert.equal(isPlatformCommerceReadPath(["tax", "calculate"]), false);
});

test("Platform BFF allows refund list and UUID detail only", async () => {
  const { isPlatformCommerceReadPath, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const refundId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  assert.equal(isPlatformCommerceReadPath(["refunds"]), true);
  assert.equal(isPlatformCommerceReadPath(["refunds", refundId]), true);
  assert.equal(isPlatformCommerceReadPath(["refunds", "not-a-uuid"]), false);
  assert.equal(isPlatformCommerceReadPath(["refunds", refundId, "decision"]), false);

  const list = buildPlatformCommerceProxyRequest(
    ["refunds"],
    "http://localhost:3002/api/platform-super-admin/commerce/refunds?status=processing&payment_id=46fcd847-ee32-4f75-bbc8-a3cbb9d6a174&page=2&page_size=20",
    CHAT_API_BASE_URL,
  );
  assert.equal(list.upstreamUrl, "https://chat.example.test/api/v1/refunds?status=processing&payment_id=46fcd847-ee32-4f75-bbc8-a3cbb9d6a174&page=2&page_size=20");
  assert.equal(list.init.method, "GET");
  assert.deepEqual(list.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in (list.init.headers ?? {}), false);

  const detail = buildPlatformCommerceProxyRequest(
    ["refunds", refundId],
    `http://localhost:3002/api/platform-super-admin/commerce/refunds/${refundId}`,
    CHAT_API_BASE_URL,
  );
  assert.equal(detail.upstreamUrl, `https://chat.example.test/api/v1/refunds/${refundId}`);
});

test("Platform BFF allows invoice list, detail, templates and PDF only", async () => {
  const { isPlatformCommerceReadPath, buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const invoiceId = "0192ac34-1234-7abc-8def-0123456789ab";
  assert.equal(isPlatformCommerceReadPath(["invoices"]), true);
  assert.equal(isPlatformCommerceReadPath(["invoices", "templates"]), true);
  assert.equal(isPlatformCommerceReadPath(["invoices", invoiceId]), true);
  assert.equal(isPlatformCommerceReadPath(["invoices", invoiceId, "download"]), true);
  assert.equal(isPlatformCommerceReadPath(["invoices", "not-a-uuid"]), false);
  assert.equal(isPlatformCommerceReadPath(["invoices", invoiceId, "email"]), false);
  assert.equal(isPlatformCommerceReadPath(["invoices", "templates", "save"]), false);

  const list = buildPlatformCommerceProxyRequest(
    ["invoices"],
    "http://localhost:3002/api/platform-super-admin/commerce/invoices?doc_type=credit_note&search=INV-10&page=2&page_size=20",
    CHAT_API_BASE_URL,
  );
  assert.equal(list.upstreamUrl, "https://chat.example.test/api/v1/invoices?doc_type=credit_note&search=INV-10&page=2&page_size=20");
  assert.deepEqual(list.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in list.init.headers, false);

  const download = buildPlatformCommerceProxyRequest(
    ["invoices", invoiceId, "download"],
    `http://localhost:3002/api/platform-super-admin/commerce/invoices/${invoiceId}/download`,
    CHAT_API_BASE_URL,
  );
  assert.equal(download.upstreamUrl, `https://chat.example.test/api/v1/invoices/${invoiceId}/download`);
  assert.deepEqual(download.init.headers, { Accept: "application/pdf" });
  assert.equal(download.init.method, "GET");
});

test("invoice PDF response headers enforce a safe attachment filename and no-store", async () => {
  const { buildPlatformInvoiceDownloadHeaders } = await import(new URL("./platform-invoice-download.ts", import.meta.url).href);
  const headers = buildPlatformInvoiceDownloadHeaders("0192ac34-1234-7abc-8def-0123456789ab", new Headers({ "content-type": "application/pdf" }), true);
  assert.ok(headers);
  assert.equal(headers.get("content-type"), "application/pdf");
  assert.equal(headers.get("content-disposition"), 'attachment; filename="invoice-0192ac34-1234-7abc-8def-0123456789ab.pdf"');
  assert.equal(headers.get("cache-control"), "no-store");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(buildPlatformInvoiceDownloadHeaders("0192ac34-1234-7abc-8def-0123456789ab", new Headers({ "content-type": "application/json" }), true), null);
});

test("Platform BFF forwards nested tax versions and filters without browser credentials", async () => {
  const { buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const ruleId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const versions = buildPlatformCommerceProxyRequest(
    ["tax", "rules", ruleId, "versions"],
    `http://localhost:3002/api/platform-super-admin/commerce/tax/rules/${ruleId}/versions`,
    CHAT_API_BASE_URL,
  );
  assert.equal(versions.upstreamUrl, `https://chat.example.test/api/v1/tax/rules/${ruleId}/versions`);
  assert.equal(versions.init.method, "GET");

  const history = buildPlatformCommerceProxyRequest(
    ["tax", "history"],
    "http://localhost:3002/api/platform-super-admin/commerce/tax/history?country=IN&tax_type=GST&page=2&page_size=50",
    CHAT_API_BASE_URL,
  );
  assert.equal(history.upstreamUrl, "https://chat.example.test/api/v1/tax/history?country=IN&tax_type=GST&page=2&page_size=50");
  assert.deepEqual(history.init.headers, { Accept: "application/json" });
  assert.equal("Authorization" in (history.init.headers ?? {}), false);
});

test("Platform BFF forwards exact rules and exemption collection filters", async () => {
  const { buildPlatformCommerceProxyRequest } = await getProxyHelpers();
  const rules = buildPlatformCommerceProxyRequest(
    ["tax", "rules"],
    "http://localhost:3002/api/platform-super-admin/commerce/tax/rules?country=IN&current_only=true",
    CHAT_API_BASE_URL,
  );
  assert.equal(rules.upstreamUrl, "https://chat.example.test/api/v1/tax/rules?country=IN&current_only=true");

  const exemptions = buildPlatformCommerceProxyRequest(
    ["tax", "exemptions"],
    "http://localhost:3002/api/platform-super-admin/commerce/tax/exemptions?status=pending&page=1&page_size=50",
    CHAT_API_BASE_URL,
  );
  assert.equal(exemptions.upstreamUrl, "https://chat.example.test/api/v1/tax/exemptions?status=pending&page=1&page_size=50");
  assert.equal(exemptions.init.method, "GET");
});

test("Tax Rule mutation routes are not part of the read-only BFF allowlist", async () => {
  const { isPlatformCommerceReadPath } = await getProxyHelpers();
  const ruleId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

  assert.equal(isPlatformCommerceReadPath(["tax", "rules"]), true);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", ruleId]), false);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", ruleId, "disable"]), false);
  assert.equal(isPlatformCommerceReadPath(["tax", "rules", ruleId, "versions"]), true);
});

test("Platform BFF allows billing policy reads and Stripe gateway-connection mutations with exact methods", async () => {
  const {
    isPlatformCommerceReadPath,
    isPlatformCommerceMutationPathForMethod,
    buildPlatformCommerceProxyRequest,
    buildPlatformCommerceMutationRequest,
  } = await getProxyHelpers();

  const policyPath = ["billing", "policy"];
  const stripeConnectPath = ["billing", "gateway-connections", "stripe"];
  const stripeRefreshPath = ["billing", "gateway-connections", "stripe", "refresh"];

  assert.equal(isPlatformCommerceReadPath(policyPath), true);
  assert.equal(isPlatformCommerceReadPath(stripeConnectPath), false);
  assert.equal(isPlatformCommerceReadPath(stripeRefreshPath), false);

  assert.equal(isPlatformCommerceMutationPathForMethod(policyPath, "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(policyPath, "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(policyPath, "PATCH"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(policyPath, "DELETE"), false);

  assert.equal(isPlatformCommerceMutationPathForMethod(stripeConnectPath, "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(stripeConnectPath, "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(stripeRefreshPath, "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(stripeRefreshPath, "PUT"), false);

  const readRequest = buildPlatformCommerceProxyRequest(
    policyPath,
    "https://platform.test/api/platform-super-admin/commerce/billing/policy",
    CHAT_API_BASE_URL,
  );
  assert.equal(readRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/policy");
  assert.equal(readRequest.init.method, "GET");
  assert.deepEqual(readRequest.init.headers, { Accept: "application/json" });

  const putRequest = buildPlatformCommerceMutationRequest(
    policyPath,
    "https://platform.test/api/platform-super-admin/commerce/billing/policy",
    CHAT_API_BASE_URL,
    "PUT",
  );
  assert.equal(putRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/policy");
  assert.equal(putRequest.init.method, "PUT");
  assert.deepEqual(putRequest.init.headers, { Accept: "application/json", "Content-Type": "application/json" });

  const connectRequest = buildPlatformCommerceMutationRequest(
    stripeConnectPath,
    "https://platform.test/api/platform-super-admin/commerce/billing/gateway-connections/stripe",
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(connectRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/gateway-connections/stripe");
  assert.equal(connectRequest.init.method, "POST");

  const refreshRequest = buildPlatformCommerceMutationRequest(
    stripeRefreshPath,
    "https://platform.test/api/platform-super-admin/commerce/billing/gateway-connections/stripe/refresh",
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(refreshRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/gateway-connections/stripe/refresh");
  assert.equal(refreshRequest.init.method, "POST");
});

test("Platform BFF allows payment agreement reads, PDF downloads, and agreement mutations with exact methods", async () => {
  const {
    isPlatformCommerceReadPath,
    isPlatformCommerceMutationPathForMethod,
    buildPlatformCommerceProxyRequest,
    buildPlatformCommerceMutationRequest,
  } = await getProxyHelpers();

  const listPath = ["billing", "agreements"];
  const detailPath = ["billing", "agreements", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"];
  const pdfPath = ["billing", "agreements", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", "pdf"];
  const issuePath = ["billing", "agreements", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", "issue"];
  const withdrawPath = ["billing", "agreements", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", "withdraw"];

  assert.equal(isPlatformCommerceReadPath(listPath), true);
  assert.equal(isPlatformCommerceReadPath(detailPath), true);
  assert.equal(isPlatformCommerceReadPath(pdfPath), true);
  assert.equal(isPlatformCommerceReadPath(["billing", "agreements", "not-a-uuid", "pdf"]), false);

  assert.equal(isPlatformCommerceMutationPathForMethod(listPath, "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(listPath, "GET"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(detailPath, "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(detailPath, "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(issuePath, "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(withdrawPath, "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(issuePath, "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "agreements", "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", "sign"], "POST"), false);

  const listRequest = buildPlatformCommerceProxyRequest(
    listPath,
    "https://platform.test/api/platform-super-admin/commerce/billing/agreements?offset=0&limit=20",
    CHAT_API_BASE_URL,
  );
  assert.equal(listRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/agreements?offset=0&limit=20");
  assert.deepEqual(listRequest.init.headers, { Accept: "application/json" });

  const pdfRequest = buildPlatformCommerceProxyRequest(
    pdfPath,
    "https://platform.test/api/platform-super-admin/commerce/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174/pdf",
    CHAT_API_BASE_URL,
  );
  assert.equal(pdfRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174/pdf");
  assert.deepEqual(pdfRequest.init.headers, { Accept: "application/pdf" });

  const createRequest = buildPlatformCommerceMutationRequest(listPath, "https://platform.test/api/platform-super-admin/commerce/billing/agreements", CHAT_API_BASE_URL, "POST");
  assert.equal(createRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/agreements");
  assert.equal(createRequest.init.method, "POST");

  const updateRequest = buildPlatformCommerceMutationRequest(detailPath, "https://platform.test/api/platform-super-admin/commerce/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", CHAT_API_BASE_URL, "PUT");
  assert.equal(updateRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174");
  assert.equal(updateRequest.init.method, "PUT");

  const issueRequest = buildPlatformCommerceMutationRequest(issuePath, "https://platform.test/api/platform-super-admin/commerce/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174/issue", CHAT_API_BASE_URL, "POST");
  assert.equal(issueRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174/issue");
  assert.equal(issueRequest.init.method, "POST");

  const withdrawRequest = buildPlatformCommerceMutationRequest(withdrawPath, "https://platform.test/api/platform-super-admin/commerce/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174/withdraw", CHAT_API_BASE_URL, "POST");
  assert.equal(withdrawRequest.upstreamUrl, "https://chat.example.test/api/v1/billing/agreements/46fcd847-ee32-4f75-bbc8-a3cbb9d6a174/withdraw");
  assert.equal(withdrawRequest.init.method, "POST");
});

test("Platform payment-agreement PDF response headers enforce safe attachment filename and no-store", async () => {
  const { buildPlatformPaymentAgreementDownloadHeaders } = await import("../lib/platform-invoice-download.ts");
  const headers = buildPlatformPaymentAgreementDownloadHeaders(
    "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174",
    new Headers({ "content-type": "application/pdf; charset=binary", "retry-after": "10" }),
    true,
  );
  assert.ok(headers);
  assert.equal(headers.get("content-type"), "application/pdf");
  assert.equal(headers.get("content-disposition"), 'attachment; filename="payment-agreement-46fcd847-ee32-4f75-bbc8-a3cbb9d6a174.pdf"');
  assert.equal(headers.get("cache-control"), "no-store");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(buildPlatformPaymentAgreementDownloadHeaders("46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", new Headers({ "content-type": "application/json" }), true), null);
});


test("Platform BFF allows Step 3 clearing, eligibility, transfer, and payout-attempt routes with exact methods", async () => {
  const { isPlatformCommerceReadPath, isPlatformCommerceMutationPathForMethod, buildPlatformCommerceProxyRequest, buildPlatformCommerceMutationRequest } = await getProxyHelpers();
  const paymentId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const settlementId = "56fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const attemptId = "66fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

  assert.equal(isPlatformCommerceReadPath(["billing", "payments", paymentId, "eligibility"]), true);
  assert.equal(isPlatformCommerceReadPath(["billing", "payout-attempts"]), true);
  assert.equal(isPlatformCommerceReadPath(["billing", "payout-attempts", attemptId]), false);

  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "payments", paymentId, "evidence"], "PUT"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "payments", paymentId, "evidence"], "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "payments", paymentId, "verify-clearing"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["payments", paymentId, "cancel"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["payments", paymentId, "cancel"], "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "settlements", settlementId, "transfer"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "payout-attempts", attemptId, "reconcile"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "payout-attempts", attemptId, "retry"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "payout-attempts", attemptId, "retry"], "PUT"), false);

  const eligibility = buildPlatformCommerceProxyRequest(["billing", "payments", paymentId, "eligibility"], `https://platform.test/api/platform-super-admin/commerce/billing/payments/${paymentId}/eligibility`, CHAT_API_BASE_URL);
  assert.equal(eligibility.upstreamUrl, `https://chat.example.test/api/v1/billing/payments/${paymentId}/eligibility`);
  const cancel = buildPlatformCommerceMutationRequest(["payments", paymentId, "cancel"], `https://platform.test/api/platform-super-admin/commerce/payments/${paymentId}/cancel`, CHAT_API_BASE_URL, "POST");
  assert.equal(cancel.upstreamUrl, `https://chat.example.test/api/v1/payments/${paymentId}/cancel`);
  const evidence = buildPlatformCommerceMutationRequest(["billing", "payments", paymentId, "evidence"], `https://platform.test/api/platform-super-admin/commerce/billing/payments/${paymentId}/evidence`, CHAT_API_BASE_URL, "PUT");
  assert.equal(evidence.init.method, "PUT");
  const transfer = buildPlatformCommerceMutationRequest(["billing", "settlements", settlementId, "transfer"], `https://platform.test/api/platform-super-admin/commerce/billing/settlements/${settlementId}/transfer`, CHAT_API_BASE_URL, "POST");
  assert.equal(transfer.upstreamUrl, `https://chat.example.test/api/v1/billing/settlements/${settlementId}/transfer`);
});

test("Platform BFF allows Step 4 plan, subscription, and invoice debit-note routes", async () => {
  const {
    isPlatformCommerceReadPath,
    isPlatformCommerceMutationPathForMethod,
    buildPlatformCommerceProxyRequest,
    buildPlatformCommerceMutationRequest,
  } = await getProxyHelpers();
  const planId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const tenantId = "66fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const invoiceId = "56fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const subscriptionId = "76fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const cycleId = "86fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

  assert.equal(isPlatformCommerceReadPath(["billing", "plans"]), true);
  assert.equal(isPlatformCommerceReadPath(["billing", "subscriptions"]), true);
  assert.equal(isPlatformCommerceReadPath(["billing", "subscriptions", subscriptionId]), true);
  assert.equal(isPlatformCommerceReadPath(["billing", "subscriptions", subscriptionId, "history"]), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "plans"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "plans", planId], "DELETE"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "plans", planId], "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "subscriptions", subscriptionId, "cancel"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["billing", "subscriptions", subscriptionId, "cancel"], "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["subscription-cycles", cycleId, "complete"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["invoices", invoiceId, "debit-notes"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["invoices", invoiceId, "debit-notes"], "PUT"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["invoices", "generate"], "POST"), true);
  assert.equal(isPlatformCommerceMutationPathForMethod(["invoices", "generate"], "PUT"), false);

  const plans = buildPlatformCommerceProxyRequest(
    ["billing", "plans"],
    `https://platform.test/api/platform-super-admin/commerce/billing/plans?tenant_id=${tenantId}&offset=0&limit=50`,
    CHAT_API_BASE_URL,
  );
  assert.equal(plans.upstreamUrl, `https://chat.example.test/api/v1/billing/plans?tenant_id=${tenantId}&offset=0&limit=50`);
  const subscriptionHistory = buildPlatformCommerceProxyRequest(
    ["billing", "subscriptions", subscriptionId, "history"],
    `https://platform.test/api/platform-super-admin/commerce/billing/subscriptions/${subscriptionId}/history?offset=0&limit=50`,
    CHAT_API_BASE_URL,
  );
  assert.equal(subscriptionHistory.upstreamUrl, `https://chat.example.test/api/v1/billing/subscriptions/${subscriptionId}/history?offset=0&limit=50`);
  const cancelSubscription = buildPlatformCommerceMutationRequest(
    ["billing", "subscriptions", subscriptionId, "cancel"],
    `https://platform.test/api/platform-super-admin/commerce/billing/subscriptions/${subscriptionId}/cancel`,
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(cancelSubscription.upstreamUrl, `https://chat.example.test/api/v1/billing/subscriptions/${subscriptionId}/cancel`);
  const completeCycle = buildPlatformCommerceMutationRequest(
    ["subscription-cycles", cycleId, "complete"],
    `https://platform.test/api/platform-super-admin/commerce/subscription-cycles/${cycleId}/complete`,
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(completeCycle.upstreamUrl, `https://chat.example.test/api/v1/subscription-cycles/${cycleId}/complete`);
  const create = buildPlatformCommerceMutationRequest(
    ["billing", "plans"],
    "https://platform.test/api/platform-super-admin/commerce/billing/plans",
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(create.upstreamUrl, "https://chat.example.test/api/v1/billing/plans");
  const debit = buildPlatformCommerceMutationRequest(
    ["invoices", invoiceId, "debit-notes"],
    `https://platform.test/api/platform-super-admin/commerce/invoices/${invoiceId}/debit-notes`,
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(debit.upstreamUrl, `https://chat.example.test/api/v1/invoices/${invoiceId}/debit-notes`);
  const generate = buildPlatformCommerceMutationRequest(
    ["invoices", "generate"],
    "https://platform.test/api/platform-super-admin/commerce/invoices/generate",
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(generate.upstreamUrl, "https://chat.example.test/api/v1/invoices/generate");
});

test("Platform refund mutations accept only POST for documented actions", async () => {
  const { isPlatformCommerceMutationPathForMethod, buildPlatformCommerceMutationRequest } = await getProxyHelpers();
  const refundId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const paths = [
    ["refunds", refundId, "decision"],
    ["refunds", refundId, "retry"],
    ["refunds", refundId, "complete-manual"],
  ];

  for (const path of paths) {
    assert.equal(isPlatformCommerceMutationPathForMethod(path, "POST"), true);
    assert.equal(isPlatformCommerceMutationPathForMethod(path, "PUT"), false);
    assert.equal(isPlatformCommerceMutationPathForMethod(path, "PATCH"), false);
  }
  assert.equal(isPlatformCommerceMutationPathForMethod(["refunds", "not-a-uuid", "retry"], "POST"), false);
  assert.equal(isPlatformCommerceMutationPathForMethod(["refunds", refundId, "unknown"], "POST"), false);

  const request = buildPlatformCommerceMutationRequest(
    paths[0]!,
    `https://platform.test/api/platform-super-admin/commerce/refunds/${refundId}/decision`,
    CHAT_API_BASE_URL,
    "POST",
  );
  assert.equal(request.upstreamUrl, `https://chat.example.test/api/v1/refunds/${refundId}/decision`);
  assert.equal(request.init.method, "POST");
});
