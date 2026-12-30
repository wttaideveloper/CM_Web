import assert from "node:assert/strict";
import test from "node:test";

import {
  buildEnterpriseCommerceUpstreamUrl,
  buildEnterprisePaymentUpstreamUrl,
  enterprisePaymentMethodNotAllowed,
  forwardEnterpriseCommercePatch,
  forwardEnterpriseCommercePost,
  forwardEnterpriseCommercePut,
  forwardEnterpriseCommerceDelete,
  forwardEnterpriseCommerceRead,
  forwardEnterpriseCommerceUpload,
  forwardEnterprisePaymentRead,
  isEnterpriseCommercePostPath,
  isEnterpriseCommercePatchPath,
  isEnterpriseCommercePutPath,
  isEnterpriseCommerceDeletePath,
  isEnterpriseCommerceReadPath,
  isEnterpriseCommerceUploadPath,
  isEnterprisePaymentReadPath,
  TAX_REPORT_QUERY_KEYS,
} from "./enterprise-commerce-proxy.ts";

const PAYMENT_ID = "018f6b54-2a10-7cc4-8b7d-44c5f4b305a1";
const ENTERPRISE_ID = "018f6b54-2a10-7cc4-8b7d-44c5f4b305a1";
const COUPON_ID = "028f6b54-2a10-7cc4-8b7d-44c5f4b305a1";

test("tax report query keys allow tax source, provider, and format", () => {
  assert.equal(TAX_REPORT_QUERY_KEYS.has("tax_source"), true);
  assert.equal(TAX_REPORT_QUERY_KEYS.has("provider"), true);
  assert.equal(TAX_REPORT_QUERY_KEYS.has("format"), true);
});

test("Enterprise coupon reads and mutations are tenant-scoped and use documented routes", async () => {
  assert.equal(isEnterpriseCommerceReadPath(["coupons"]), true);
  assert.equal(isEnterpriseCommerceReadPath(["coupons", COUPON_ID]), true);
  assert.equal(isEnterpriseCommerceReadPath(["coupons", COUPON_ID, "redemptions"]), true);
  assert.equal(isEnterpriseCommerceReadPath(["coupons", "bad-id"]), false);
  assert.equal(isEnterpriseCommercePostPath(["coupons"]), true);
  assert.equal(isEnterpriseCommercePatchPath(["coupons", COUPON_ID]), true);
  assert.equal(isEnterpriseCommerceDeletePath(["coupons", COUPON_ID]), true);
  assert.equal(isEnterpriseCommercePatchPath(["coupons", "bad-id"]), false);

  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(
      ["coupons"],
      "https://enterprise.test/api/enterprise-commerce/coupons?search=spring&state=active&page=2&page_size=25",
      "https://chat.example",
    ),
    "https://chat.example/api/v1/coupons?search=spring&state=active&page=2&page_size=25",
  );
  assert.throws(() => buildEnterpriseCommerceUpstreamUrl(
    ["coupons"],
    "https://enterprise.test/api/enterprise-commerce/coupons?tenant_id=some-tenant",
    "https://chat.example",
  ));
  assert.throws(() => buildEnterpriseCommerceUpstreamUrl(
    ["coupons"],
    "https://enterprise.test/api/enterprise-commerce/coupons?scope=platform",
    "https://chat.example",
  ));

  let observedMethod = "";
  let observedUrl = "";
  let observedBody = "";
  const fetcher = async (input: string | URL, init?: RequestInit) => {
    observedUrl = String(input);
    observedMethod = String(init?.method);
    observedBody = String(init?.body ?? "");
    return Response.json({ id: COUPON_ID });
  };
  const rejectedCreate = await forwardEnterpriseCommercePost({
    path: ["coupons"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/coupons",
    body: JSON.stringify({ code: "SPRING", scope: "platform" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher,
  });
  assert.equal(rejectedCreate.response.status, 400);
  assert.equal(observedUrl, "");

  const created = await forwardEnterpriseCommercePost({
    path: ["coupons"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/coupons",
    body: JSON.stringify({ code: "SPRING", discount_type: "percent", value: "10" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher,
  });
  assert.equal(created.response.status, 200);
  assert.equal(observedUrl, "https://chat.example/api/v1/coupons");
  assert.equal(observedMethod, "POST");
  assert.deepEqual(JSON.parse(observedBody), { code: "SPRING", discount_type: "percent", value: "10" });

  const updated = await forwardEnterpriseCommercePatch({
    path: ["coupons", COUPON_ID],
    requestUrl: `https://enterprise.test/api/enterprise-commerce/coupons/${COUPON_ID}`,
    body: JSON.stringify({ is_active: false }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher,
  });
  assert.equal(updated.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/coupons/${COUPON_ID}`);
  assert.equal(observedMethod, "PATCH");
  assert.deepEqual(JSON.parse(observedBody), { is_active: false });

  const rejectedUpdate = await forwardEnterpriseCommercePatch({
    path: ["coupons", COUPON_ID],
    requestUrl: `https://enterprise.test/api/enterprise-commerce/coupons/${COUPON_ID}`,
    body: JSON.stringify({ tenant_id: ENTERPRISE_ID, is_active: false }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher,
  });
  assert.equal(rejectedUpdate.response.status, 400);
});

test("allows only the three documented GET Payments paths and UUID IDs", () => {
  assert.equal(isEnterprisePaymentReadPath(["payments"]), true);
  assert.equal(isEnterprisePaymentReadPath(["payments", PAYMENT_ID]), true);
  assert.equal(isEnterprisePaymentReadPath(["payments", PAYMENT_ID, "transactions"]), true);
  assert.equal(isEnterprisePaymentReadPath(["payments", "not-a-uuid"]), false);
  assert.equal(isEnterprisePaymentReadPath(["payments", PAYMENT_ID, "transactions", "extra"]), false);
  assert.equal(isEnterprisePaymentReadPath(["refunds"]), false);
});

test("Enterprise BFF allows commission GETs, strips tenant selectors, and blocks PUT overrides", async () => {
  const itemId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const listPath = ["finance", "products", "commission"];
  const itemPath = ["finance", "services", itemId, "commission"];
  assert.equal(isEnterpriseCommerceReadPath(listPath), true);
  assert.equal(isEnterpriseCommerceReadPath(itemPath), true);
  assert.equal(isEnterpriseCommerceReadPath(["finance", "services", "invalid", "commission"]), false);
  assert.equal(isEnterpriseCommercePutPath(itemPath), false);

  const listUrl = buildEnterpriseCommerceUpstreamUrl(
    listPath,
    "https://enterprise.test/api/enterprise-commerce/finance/products/commission?tenant_id=ignored&offset=0&limit=25",
    "https://chat.example",
  );
  assert.equal(listUrl, "https://chat.example/api/v1/finance/products/commission?offset=0&limit=25");
  assert.equal(buildEnterpriseCommerceUpstreamUrl(
    itemPath,
    `https://enterprise.test/api/enterprise-commerce/finance/services/${itemId}/commission`,
    "https://chat.example",
  ), `https://chat.example/api/v1/finance/services/${itemId}/commission`);

  const rejected = await forwardEnterpriseCommercePut({
    path: itemPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/finance/services/${itemId}/commission`,
    body: JSON.stringify({ commission_percent: "0" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("Enterprise commission writes must not reach upstream."); },
  });
  assert.equal(rejected.response.status, 403);
  assert.deepEqual(await rejected.response.json(), {
    detail: "Enterprise administrators cannot change commission overrides.",
    code: "COMMISSION_OVERRIDE_FORBIDDEN",
  });
  assert.equal(rejected.response.headers.get("Cache-Control"), "private, no-store");
});

test("builds the configured API v1 destination and preserves list query parameters", () => {
  assert.equal(
    buildEnterprisePaymentUpstreamUrl(["payments"], "https://enterprise.test/api/enterprise-commerce/payments?page=2&page_size=25&status=processing", "https://chat.example/api/v1/"),
    "https://chat.example/api/v1/payments?page=2&page_size=25&status=processing",
  );
  assert.equal(
    buildEnterprisePaymentUpstreamUrl(["payments", PAYMENT_ID, "transactions"], `https://enterprise.test/api/enterprise-commerce/payments/${PAYMENT_ID}/transactions`, "https://chat.example"),
    `https://chat.example/api/v1/payments/${PAYMENT_ID}/transactions`,
  );
});

test("rejects tenant overrides, unknown filters, duplicate filters and invalid page values", () => {
  const base = "https://enterprise.test/api/enterprise-commerce/payments";
  assert.throws(() => buildEnterprisePaymentUpstreamUrl(["payments"], `${base}?tenant_id=other`, "https://chat.example"), /Tenant selection/);
  assert.throws(() => buildEnterprisePaymentUpstreamUrl(["payments"], `${base}?search=name`, "https://chat.example"), /Unsupported/);
  assert.throws(() => buildEnterprisePaymentUpstreamUrl(["payments"], `${base}?status=failed&status=succeeded`, "https://chat.example"), /Duplicate/);
  assert.throws(() => buildEnterprisePaymentUpstreamUrl(["payments"], `${base}?page=0`, "https://chat.example"), /pagination/);
});

test("forwards the HttpOnly Enterprise session token server-side and preserves upstream errors", async () => {
  let observedAuthorization: string | null = null;
  let observedUrl = "";
  const result = await forwardEnterprisePaymentRead({
    path: ["payments"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/payments?page=1&page_size=25",
    accessToken: "test-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedAuthorization = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(observedAuthorization, "Bearer test-session-token");
  assert.equal(observedUrl, "https://chat.example/api/v1/payments?page=1&page_size=25");
  assert.equal(result.response.status, 403);
  assert.equal(await result.response.text(), JSON.stringify({ detail: "Forbidden" }));
  assert.equal(result.response.headers.get("cache-control"), "private, no-store");
});

test("does not call upstream without an Enterprise session and returns no-store errors", async () => {
  let called = false;
  const result = await forwardEnterprisePaymentRead({
    path: ["payments"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/payments",
    accessToken: undefined,
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return new Response(null); },
  });
  assert.equal(called, false);
  assert.equal(result.response.status, 401);
  assert.equal(result.response.headers.get("cache-control"), "private, no-store");
});

test("financial mutations and unsupported methods are rejected", async () => {
  assert.equal(enterprisePaymentMethodNotAllowed().status, 405);
  const result = await forwardEnterprisePaymentRead({
    path: ["payments", PAYMENT_ID, "refund"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/payments",
    accessToken: "session",
    apiBaseUrl: "https://chat.example",
  });
  assert.equal(result.response.status, 404);
});

test("forwards the advertised Enterprise payment cancellation action to Payments API", async () => {
  const path = ["payments", PAYMENT_ID, "cancel"] as const;
  assert.equal(isEnterpriseCommercePostPath(path), true);

  let observedUrl = "";
  let observedMethod = "";
  const result = await forwardEnterpriseCommercePost({
    path,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/payments/${PAYMENT_ID}/cancel`,
    body: "{}",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      return new Response(JSON.stringify({ id: PAYMENT_ID, status: "cancelled" }), { status: 200 });
    },
  });

  assert.equal(result.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/payments/${PAYMENT_ID}/cancel`);
  assert.equal(observedMethod, "POST");
  assert.equal(isEnterpriseCommercePostPath(["payments", "not-a-uuid", "cancel"]), false);
});

test("Enterprise refund mutations forward tenant-scoped decisions and retries only", async () => {
  const decisionPath = ["refunds", PAYMENT_ID, "decision"] as const;
  const retryPath = ["refunds", PAYMENT_ID, "retry"] as const;
  const manualPath = ["refunds", PAYMENT_ID, "complete-manual"] as const;
  assert.equal(isEnterpriseCommercePostPath(decisionPath), true);
  assert.equal(isEnterpriseCommercePostPath(retryPath), true);
  assert.equal(isEnterpriseCommercePostPath(manualPath), false);

  let called = false;
  const tenantBodyBlocked = await forwardEnterpriseCommercePost({
    path: decisionPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/refunds/${PAYMENT_ID}/decision`,
    body: JSON.stringify({ decision: "approve", tenant_id: "another-tenant" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return Response.json({}); },
  });

  assert.equal(tenantBodyBlocked.response.status, 400);
  assert.match(await tenantBodyBlocked.response.text(), /Tenant identity is derived from the authenticated session/);

  const queryBlocked = await forwardEnterpriseCommercePost({
    path: retryPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/refunds/${PAYMENT_ID}/retry?tenant_id=another-tenant`,
    body: "{}",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return Response.json({}); },
  });
  assert.equal(queryBlocked.response.status, 400);
  assert.match(await queryBlocked.response.text(), /Refund mutations do not accept query parameters/);
  assert.equal(called, false);

  let observedUrl = "";
  let observedBody = "";
  const decision = await forwardEnterpriseCommercePost({
    path: decisionPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/refunds/${PAYMENT_ID}/decision`,
    body: JSON.stringify({ decision: "reject", reason: "Not eligible" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (url, init) => {
      observedUrl = String(url);
      observedBody = String(init?.body);
      return Response.json({ status: "rejected" });
    },
  });
  assert.equal(decision.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/refunds/${PAYMENT_ID}/decision`);
  assert.deepEqual(JSON.parse(observedBody), { decision: "reject", reason: "Not eligible" });
});

test("Enterprise invoice recovery and debit-note mutations use tenant-safe backend contracts", async () => {
  const invoiceId = "018f6b54-2a10-7cc4-8b7d-44c5f4b305a2";
  const generatePath = ["invoices", "generate"] as const;
  const debitPath = ["invoices", invoiceId, "debit-notes"] as const;
  assert.equal(isEnterpriseCommercePostPath(generatePath), true);
  assert.equal(isEnterpriseCommercePostPath(debitPath), true);
  assert.equal(isEnterpriseCommercePostPath(["invoices", "bad-id", "debit-notes"]), false);

  let observedUrl = "";
  let observedBody = "";
  const generated = await forwardEnterpriseCommercePost({
    path: generatePath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/invoices/generate",
    body: JSON.stringify({ payment_id: PAYMENT_ID }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (url, init) => {
      observedUrl = String(url);
      observedBody = String(init?.body);
      return Response.json({ id: invoiceId }, { status: 201 });
    },
  });
  assert.equal(generated.response.status, 201);
  assert.equal(observedUrl, "https://chat.example/api/v1/invoices/generate");
  assert.deepEqual(JSON.parse(observedBody), { payment_id: PAYMENT_ID });

  const tenantOverride = await forwardEnterpriseCommercePost({
    path: debitPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/invoices/${invoiceId}/debit-notes`,
    body: JSON.stringify({ subtotal: "50.00", tax_amount: "5.00", reason: "Additional service", tenant_id: "another-tenant" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
  });
  assert.equal(tenantOverride.response.status, 400);
  assert.match(await tenantOverride.response.text(), /unsupported fields/);

  const debit = await forwardEnterpriseCommercePost({
    path: debitPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/invoices/${invoiceId}/debit-notes`,
    body: JSON.stringify({ subtotal: "50.00", tax_amount: "5.00", reason: "Additional service" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (url, init) => {
      observedUrl = String(url);
      observedBody = String(init?.body);
      return Response.json({ id: invoiceId, doc_type: "debit_note" }, { status: 201 });
    },
  });
  assert.equal(debit.response.status, 201);
  assert.equal(observedUrl, `https://chat.example/api/v1/invoices/${invoiceId}/debit-notes`);
  assert.deepEqual(JSON.parse(observedBody), { subtotal: "50.00", tax_amount: "5.00", reason: "Additional service" });
});

test("Enterprise Commerce BFF allows only documented Refund and Invoice GET paths with UUID details", () => {
  const allowed = [
    ["refunds"], ["refunds", PAYMENT_ID], ["invoices"], ["invoices", PAYMENT_ID],
    ["invoices", PAYMENT_ID, "download"], ["invoices", "templates"],
    ["currencies", "enterprises", PAYMENT_ID],
  ];
  for (const path of allowed) assert.equal(isEnterpriseCommerceReadPath(path), true, path.join("/"));
  for (const path of [
    ["refunds", "not-a-uuid"], ["refunds", PAYMENT_ID, "decision"], ["invoices", "bad-id"],
    ["invoices", PAYMENT_ID, "email"], ["invoices", "templates", "save"], ["payments", PAYMENT_ID, "refund"],
  ]) assert.equal(isEnterpriseCommerceReadPath(path), false, path.join("/"));
});

test("Enterprise settlements allow only list, UUID detail and configuration GET paths", () => {
  for (const path of [["settlements"], ["settlements", PAYMENT_ID], ["settlements", "config"], ["settlements", PAYMENT_ID, "export"]]) {
    assert.equal(isEnterpriseCommerceReadPath(path), true, path.join("/"));
  }
  for (const path of [
    ["settlements", "bad-id"], ["settlements", PAYMENT_ID, "verify"],
    ["settlements", "config", "extra"], ["settlements", PAYMENT_ID, "cancel"],
  ]) assert.equal(isEnterpriseCommerceReadPath(path), false, path.join("/"));
});

test("settlement list forwards only page, page_size, status and date filters; tenant overrides are rejected", () => {
  const base = "https://enterprise.test/api/enterprise-commerce";
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(["settlements"], `${base}/settlements?page=2&page_size=25&status=completed&date_from=2026-01-01&date_to=2026-01-31`, "https://chat.example"),
    "https://chat.example/api/v1/settlements?page=2&page_size=25&status=completed&date_from=2026-01-01&date_to=2026-01-31",
  );
  for (const [path, query] of [
    [["settlements"], "tenant_id=other"], [["settlements"], "cursor=opaque"], [["settlements"], "page=0"],
    [["settlements", "config"], "tenant_id=other"], [["settlements", PAYMENT_ID], "status=completed"],
  ] as const) assert.throws(() => buildEnterpriseCommerceUpstreamUrl(path, `${base}/${path.join("/")}?${query}`, "https://chat.example"));
});

test("settlement BFF forwards the Enterprise session server-side and preserves upstream status", async () => {
  let observedAuthorization: string | null = null;
  let observedUrl = "";
  const result = await forwardEnterpriseCommerceRead({
    path: ["settlements", "config"], requestUrl: "https://enterprise.test/api/enterprise-commerce/settlements/config",
    accessToken: "enterprise-session-token", apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedAuthorization = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(observedAuthorization, "Bearer enterprise-session-token");
  assert.equal(observedUrl, "https://chat.example/api/v1/settlements/config");
  assert.equal(result.response.status, 403);
  assert.equal(result.response.headers.get("cache-control"), "private, no-store");
});

test("Enterprise BFF allows only the five merchant reporting resources", () => {
  for (const path of [["payment-reports", "payments"], ["payment-reports", "refunds"], ["payment-reports", "settlements"], ["payment-reports", "currency"], ["tax", "reports"]]) {
    assert.equal(isEnterpriseCommerceReadPath(path), true, path.join("/"));
  }
  for (const path of [
    ["payment-reports", "overview"], ["payment-reports", "exchange-rates"], ["payment-reports", "reconciliation"],
    ["finance", "audit"], ["finance", "reconciliation"], ["tax", "rules"], ["payment-reports", "payments", "export"],
  ]) assert.equal(isEnterpriseCommerceReadPath(path), false, path.join("/"));
});

test("merchant tax profile remains GET-only and rejects tenant selection", () => {
  const base = "https://enterprise.test/api/enterprise-commerce";
  assert.equal(isEnterpriseCommerceReadPath(["tax", "merchant-profile"]), true);
  assert.equal(buildEnterpriseCommerceUpstreamUrl(["tax", "merchant-profile"], `${base}/tax/merchant-profile`, "https://chat.example"), "https://chat.example/api/v1/tax/merchant-profile");
  assert.throws(() => buildEnterpriseCommerceUpstreamUrl(["tax", "merchant-profile"], `${base}/tax/merchant-profile?tenant_id=other`, "https://chat.example"), /Tenant selection/);
  assert.equal(enterprisePaymentMethodNotAllowed().status, 405);
});

test("merchant tax profile PUT rejects client tenant identity and unsupported fields", async () => {
  const path = ["tax", "merchant-profile"];
  assert.equal(isEnterpriseCommercePutPath(path), true);

  let called = false;
  const tenantOverride = await forwardEnterpriseCommercePut({
    path,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/tax/merchant-profile",
    body: JSON.stringify({ country: "IN", tenant_id: "another-tenant" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return new Response(); },
  });
  assert.equal(tenantOverride.response.status, 400);
  assert.match(await tenantOverride.response.text(), /derived from the authenticated session/);
  assert.equal(called, false);

  const unsupportedField = await forwardEnterpriseCommercePut({
    path,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/tax/merchant-profile",
    body: JSON.stringify({ country: "IN", updated_at: "2026-12-08T00:00:00Z" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return new Response(); },
  });
  assert.equal(unsupportedField.response.status, 400);
  assert.match(await unsupportedField.response.text(), /Unsupported tax profile fields: updated_at/);
  assert.equal(called, false);

  let observedBody = "";
  const validProfileUpdate = await forwardEnterpriseCommercePut({
    path,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/tax/merchant-profile",
    body: JSON.stringify({ country: "IN", is_tax_registered: true, tax_id: "29ABCDE1234F1Z5" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (_input, init) => {
      called = true;
      observedBody = String(init?.body);
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(validProfileUpdate.response.status, 200);
  assert.deepEqual(JSON.parse(observedBody), { country: "IN", is_tax_registered: true, tax_id: "29ABCDE1234F1Z5" });
  assert.equal(called, true);
});

test("Enterprise invoice-logo upload uses the authenticated session and only accepts renderable raster images", async () => {
  const formData = new FormData();
  formData.append("file", new File(["logo"], "logo.png", { type: "image/png" }));
  formData.append("folder", "invoice-logos");
  let observedAuthorization: string | null = null;
  let observedUrl = "";
  let observedFormData = false;
  const result = await forwardEnterpriseCommerceUpload({
    path: ["uploads"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/uploads",
    formData,
    accessToken: "enterprise-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedAuthorization = new Headers(init?.headers).get("Authorization");
      observedFormData = init?.body instanceof FormData;
      return Response.json({ url: "/api/v1/uploads/invoice-logos/0123456789abcdef0123456789abcdef.png" }, { status: 201 });
    },
  });
  assert.equal(isEnterpriseCommerceUploadPath(["uploads"]), true);
  assert.equal(isEnterpriseCommerceUploadPath(["uploads", "invoice-logos"]), false);
  assert.equal(observedUrl, "https://chat.example/api/v1/uploads/");
  assert.equal(observedAuthorization, "Bearer enterprise-session-token");
  assert.equal(observedFormData, true);
  assert.equal(result.response.status, 201);

  const invalid = new FormData();
  invalid.append("file", new File(["text"], "note.txt", { type: "text/plain" }));
  invalid.append("folder", "invoice-logos");
  const rejected = await forwardEnterpriseCommerceUpload({
    path: ["uploads"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/uploads",
    formData: invalid,
    accessToken: "enterprise-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(rejected.response.status, 400);
});

test("Enterprise invoice-logo preview is proxied as a private image", async () => {
  const path = ["uploads", "invoice-logos", "0123456789abcdef0123456789abcdef.png"];
  assert.equal(isEnterpriseCommerceReadPath(path), true);
  let accepted = "";
  let authorization = "";
  const result = await forwardEnterpriseCommerceRead({
    path,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/${path.join("/")}`,
    accessToken: "enterprise-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (_input, init) => {
      accepted = new Headers(init?.headers).get("Accept") ?? "";
      authorization = new Headers(init?.headers).get("Authorization") ?? "";
      return new Response("image", { status: 200, headers: { "content-type": "image/png" } });
    },
  });
  assert.equal(accepted, "image/*");
  assert.equal(authorization, "Bearer enterprise-session-token");
  assert.equal(result.response.headers.get("content-type"), "image/png");
  assert.equal(result.response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(result.response.headers.get("cache-control"), "private, no-store");
});

test("Enterprise report routes reject tenant overrides, unsupported export formats and unsupported filters", () => {
  const base = "https://enterprise.test/api/enterprise-commerce";
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(["payment-reports", "payments"], `${base}/payment-reports/payments?date_from=2026-01-01&date_to=2026-01-31&status=succeeded&currency=INR&page=2&page_size=25`, "https://chat.example"),
    "https://chat.example/api/v1/payment-reports/payments?date_from=2026-01-01&date_to=2026-01-31&status=succeeded&currency=INR&page=2&page_size=25",
  );
  assert.equal(buildEnterpriseCommerceUpstreamUrl(["payment-reports", "refunds"], `${base}/payment-reports/refunds?status=completed&page=1&page_size=25`, "https://chat.example"), "https://chat.example/api/v1/payment-reports/refunds?status=completed&page=1&page_size=25");
  assert.equal(buildEnterpriseCommerceUpstreamUrl(["payment-reports", "settlements"], `${base}/payment-reports/settlements?date_from=2026-01-01&page=1&page_size=25`, "https://chat.example"), "https://chat.example/api/v1/payment-reports/settlements?date_from=2026-01-01&page=1&page_size=25");
  assert.equal(buildEnterpriseCommerceUpstreamUrl(["payment-reports", "currency"], `${base}/payment-reports/currency?date_from=2026-01-01`, "https://chat.example"), "https://chat.example/api/v1/payment-reports/currency?date_from=2026-01-01");
  assert.equal(buildEnterpriseCommerceUpstreamUrl(["tax", "reports"], `${base}/tax/reports?date_to=2026-01-31&group_by=country`, "https://chat.example"), "https://chat.example/api/v1/tax/reports?date_to=2026-01-31&group_by=country");
  for (const [path, query] of [
    [["payment-reports", "payments"], "tenant_id=other"], [["payment-reports", "refunds"], "format=pdf"],
    [["payment-reports", "settlements"], "cursor=opaque"], [["payment-reports", "currency"], "page=1"],
    [["tax", "reports"], "group_by=tenant_id"], [["tax", "reports"], "tenant_id=other"],
  ] as const) assert.throws(() => buildEnterpriseCommerceUpstreamUrl(path, `${base}/${path.join("/")}?${query}`, "https://chat.example"));
});

test("merchant report forwarding uses the Enterprise session and preserves authorization errors", async () => {
  let authorization: string | null = null;
  const result = await forwardEnterpriseCommerceRead({
    path: ["tax", "reports"], requestUrl: "https://enterprise.test/api/enterprise-commerce/tax/reports?group_by=country",
    accessToken: "enterprise-session-token", apiBaseUrl: "https://chat.example",
    fetcher: async (_input, init) => {
      authorization = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(authorization, "Bearer enterprise-session-token");
  assert.equal(result.response.status, 403);
  assert.equal(result.response.headers.get("cache-control"), "private, no-store");
});

test("Enterprise Refund and Invoice BFF preserves supported pagination/filter query strings and rejects tenant overrides", () => {
  const base = "https://enterprise.test/api/enterprise-commerce";
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(["refunds"], `${base}/refunds?page=2&page_size=25&status=processing&payment_id=${PAYMENT_ID}&overdue=false&date_from=2026-01-01`, "https://chat.example/api/v1"),
    `https://chat.example/api/v1/refunds?page=2&page_size=25&status=processing&payment_id=${PAYMENT_ID}&overdue=false&date_from=2026-01-01`,
  );
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(["invoices"], `${base}/invoices?page=1&page_size=25&doc_type=invoice&search=INV-1&payment_id=${PAYMENT_ID}`, "https://chat.example"),
    `https://chat.example/api/v1/invoices?page=1&page_size=25&doc_type=invoice&search=INV-1&payment_id=${PAYMENT_ID}`,
  );
  for (const path of [["refunds"], ["invoices"]]) {
    assert.throws(() => buildEnterpriseCommerceUpstreamUrl(path, `${base}/${path[0]}?tenant_id=other`, "https://chat.example"), /Tenant selection/);
    assert.throws(() => buildEnterpriseCommerceUpstreamUrl(path, `${base}/${path[0]}?unsupported=x`, "https://chat.example"), /Unsupported/);
    assert.throws(() => buildEnterpriseCommerceUpstreamUrl(path, `${base}/${path[0]}?page=0`, "https://chat.example"), /pagination/);
    assert.throws(() => buildEnterpriseCommerceUpstreamUrl(path, `${base}/${path[0]}?page=1&page=2`, "https://chat.example"), /Duplicate/);
  }
  assert.throws(() => buildEnterpriseCommerceUpstreamUrl(["invoices", PAYMENT_ID], `${base}/invoices/${PAYMENT_ID}?payment_id=x`, "https://chat.example"), /Unsupported/);
  assert.throws(() => buildEnterpriseCommerceUpstreamUrl(["invoices", "templates"], `${base}/invoices/templates?tenant_id=x`, "https://chat.example"), /Tenant selection/);
});

test("Enterprise Commerce BFF forwards server token and preserves backend authorization errors", async () => {
  let observedAuthorization: string | null = null;
  const result = await forwardEnterpriseCommerceRead({
    path: ["refunds"],
    requestUrl: `https://enterprise.test/api/enterprise-commerce/refunds?page=1&page_size=25`,
    accessToken: "enterprise-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (_input, init) => {
      observedAuthorization = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403, headers: { "content-type": "application/problem+json", "x-request-id": "req-1" } });
    },
  });
  assert.equal(observedAuthorization, "Bearer enterprise-session-token");
  assert.equal(result.response.status, 403);
  assert.equal(result.response.headers.get("cache-control"), "private, no-store");
  assert.equal(result.response.headers.get("x-request-id"), "req-1");
  assert.equal(await result.response.text(), JSON.stringify({ detail: "Forbidden" }));
});

test("Enterprise invoice PDF route validates content type and uses safe no-store attachment headers", async () => {
  const url = `https://enterprise.test/api/enterprise-commerce/invoices/${PAYMENT_ID}/download`;
  let accept = "";
  const successful = await forwardEnterpriseCommerceRead({
    path: ["invoices", PAYMENT_ID, "download"], requestUrl: url, accessToken: "session", apiBaseUrl: "https://chat.example",
    fetcher: async (_input, init) => { accept = new Headers(init?.headers).get("Accept") ?? ""; return new Response("pdf", { status: 200, headers: { "content-type": "application/pdf", "content-disposition": "attachment; filename=unsafe.pdf", "set-cookie": "secret=hidden" } }); },
  });
  assert.equal(accept, "application/pdf");
  assert.equal(successful.response.status, 200);
  assert.equal(successful.response.headers.get("content-disposition"), `attachment; filename="invoice-${PAYMENT_ID}.pdf"`);
  assert.equal(successful.response.headers.get("cache-control"), "private, no-store");
  assert.equal(successful.response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(successful.response.headers.get("set-cookie"), null);

  const invalidPdf = await forwardEnterpriseCommerceRead({
    path: ["invoices", PAYMENT_ID, "download"], requestUrl: url, accessToken: "session", apiBaseUrl: "https://chat.example",
    fetcher: async () => new Response("not pdf", { status: 200, headers: { "content-type": "application/json" } }),
  });
  assert.equal(invalidPdf.response.status, 502);
  assert.match(await invalidPdf.response.text(), /did not return a PDF/);
});

test("Enterprise Commerce read BFF rejects missing sessions, unsupported paths and non-GET methods", async () => {
  let called = false;
  const noSession = await forwardEnterpriseCommerceRead({ path: ["invoices"], requestUrl: "https://enterprise.test/api/enterprise-commerce/invoices", accessToken: undefined, apiBaseUrl: "https://chat.example", fetcher: async () => { called = true; return new Response(); } });
  const unsupported = await forwardEnterpriseCommerceRead({ path: ["refunds", PAYMENT_ID, "decision"], requestUrl: "https://enterprise.test/api/enterprise-commerce/refunds", accessToken: "session", apiBaseUrl: "https://chat.example", fetcher: async () => { called = true; return new Response(); } });
  assert.equal(noSession.response.status, 401);
  assert.equal(unsupported.response.status, 404);
  assert.equal(enterprisePaymentMethodNotAllowed().status, 405);
  assert.equal(called, false);

  const svg = new FormData();
  svg.append("file", new File(["<svg />"], "logo.svg", { type: "image/svg+xml" }));
  svg.append("folder", "invoice-logos");
  const svgRejected = await forwardEnterpriseCommerceUpload({
    path: ["uploads"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/uploads",
    formData: svg,
    accessToken: "enterprise-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return new Response(); },
  });
  assert.equal(svgRejected.response.status, 400);
  assert.equal(called, false);
});

test("Enterprise Commerce PUT BFF allowlists settlement settings and rejects platform-only fields", async () => {
  assert.equal(isEnterpriseCommercePutPath(["settlements", "config"]), true);
  assert.equal(isEnterpriseCommercePutPath(["settlements"]), false);
  assert.equal(isEnterpriseCommercePutPath(["payments"]), false);

  let called = false;
  const forbidden = await forwardEnterpriseCommercePut({
    path: ["settlements", "config"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/settlements/config",
    body: JSON.stringify({ schedule: "weekly", commission_percent: "5", hold: true }),
    accessToken: "session",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return new Response(); },
  });
  assert.equal(forbidden.response.status, 403);
  assert.match(await forbidden.response.text(), /commission_percent, hold/);
  assert.equal(called, false);

  const tenantOverride = await forwardEnterpriseCommercePut({
    path: ["settlements", "config"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/settlements/config?tenant_id=other",
    body: JSON.stringify({ schedule: "daily" }),
    accessToken: "session",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { called = true; return new Response(); },
  });
  assert.equal(tenantOverride.response.status, 400);
  assert.equal(called, false);

  let observedMethod = "";
  let observedUrl = "";
  let observedAuth: string | null = null;
  const ok = await forwardEnterpriseCommercePut({
    path: ["settlements", "config"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/settlements/config",
    body: JSON.stringify({ schedule: "weekly", weekday: 0, currency: "INR", min_payout: "500.00" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      observedAuth = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify({ schedule: "weekly" }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(observedMethod, "PUT");
  assert.equal(observedUrl, "https://chat.example/api/v1/settlements/config");
  assert.equal(observedAuth, "Bearer session-token");
  assert.equal(ok.response.status, 200);
});

test("Enterprise currency settings PUT is scoped to an enterprise path and rejects tenant overrides", async () => {
  const path = ["currencies", "enterprises", ENTERPRISE_ID];
  assert.equal(isEnterpriseCommercePutPath(path), true);
  assert.equal(isEnterpriseCommercePutPath(["currencies", "enterprises", "not-a-uuid"]), false);

  let observedUrl = "";
  let observedBody = "";
  const result = await forwardEnterpriseCommercePut({
    path,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/currencies/enterprises/${ENTERPRISE_ID}`,
    body: JSON.stringify({ allowed_currencies: ["USD", "EUR"], settlement_currency: "EUR" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedBody = String(init?.body);
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(result.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/currencies/enterprises/${ENTERPRISE_ID}`);
  assert.deepEqual(JSON.parse(observedBody), { allowed_currencies: ["USD", "EUR"], settlement_currency: "EUR" });

  const tenantOverride = await forwardEnterpriseCommercePut({
    path,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/currencies/enterprises/${ENTERPRISE_ID}`,
    body: JSON.stringify({ tenant_id: "another-tenant", settlement_currency: "EUR" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => {
      throw new Error("Untrusted tenant override must not be forwarded.");
    },
  });
  assert.equal(tenantOverride.response.status, 400);
});

test("Enterprise billing policy read is allowed and tenant_id query is rejected", () => {
  assert.equal(isEnterpriseCommerceReadPath(["billing", "policy"]), true);
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(["billing", "policy"], "https://enterprise.test/api/enterprise-commerce/billing/policy", "https://chat.example"),
    "https://chat.example/api/v1/billing/policy",
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(["billing", "policy"], "https://enterprise.test/api/enterprise-commerce/billing/policy?tenant_id=other", "https://chat.example"),
    /Tenant selection/,
  );
});

test("Enterprise billing Stripe gateway connection POSTs are allowlisted and reject tenant overrides", async () => {
  const connectPath = ["billing", "gateway-connections", "stripe"] as const;
  const refreshPath = ["billing", "gateway-connections", "stripe", "refresh"] as const;

  assert.equal(isEnterpriseCommercePostPath(connectPath), true);
  assert.equal(isEnterpriseCommercePostPath(refreshPath), true);

  const connectQueryBlocked = await forwardEnterpriseCommercePost({
    path: connectPath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/billing/gateway-connections/stripe?tenant_id=other",
    body: "{}",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(connectQueryBlocked.response.status, 400);
  assert.match(await connectQueryBlocked.response.text(), /Tenant selection and unsupported query parameters/);

  const refreshBodyBlocked = await forwardEnterpriseCommercePost({
    path: refreshPath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/billing/gateway-connections/stripe/refresh",
    body: JSON.stringify({ tenant_id: "other-tenant" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(refreshBodyBlocked.response.status, 400);
  assert.match(await refreshBodyBlocked.response.text(), /Tenant identity is derived from the authenticated session\./);

  let observedUrl = "";
  let observedMethod = "";
  let observedAuthorization: string | null = null;
  const connectResult = await forwardEnterpriseCommercePost({
    path: connectPath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/billing/gateway-connections/stripe",
    body: JSON.stringify({ return_url: "https://enterprise.test/admin/finance" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      observedAuthorization = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(connectResult.response.status, 200);
  assert.equal(observedUrl, "https://chat.example/api/v1/billing/gateway-connections/stripe");
  assert.equal(observedMethod, "POST");
  assert.equal(observedAuthorization, "Bearer session-token");

  const refreshResult = await forwardEnterpriseCommercePost({
    path: refreshPath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/billing/gateway-connections/stripe/refresh",
    body: "",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input) => {
      observedUrl = String(input);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(refreshResult.response.status, 200);
  assert.equal(observedUrl, "https://chat.example/api/v1/billing/gateway-connections/stripe/refresh");
});

test("Enterprise commerce countries route is allowlisted with no query forwarding", () => {
  assert.equal(isEnterpriseCommerceReadPath(["commerce", "countries"]), true);
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(
      ["commerce", "countries"],
      "https://enterprise.test/api/enterprise-commerce/commerce/countries",
      "https://chat.example",
    ),
    "https://chat.example/api/v1/commerce/countries",
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(
      ["commerce", "countries"],
      "https://enterprise.test/api/enterprise-commerce/commerce/countries?tenant_id=other",
      "https://chat.example",
    ),
  );
});

test("Enterprise eligible-providers route is allowlisted and rejects invalid UUID/query overrides", () => {
  const enterpriseId = "6f1f7c2e-0d5b-4f5e-9a0d-9b6f0a4b1c11";
  const path = ["enterprises", enterpriseId, "eligible-providers"] as const;
  assert.equal(isEnterpriseCommerceReadPath(path), true);
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(
      path,
      `https://enterprise.test/api/enterprise-commerce/enterprises/${enterpriseId}/eligible-providers`,
      "https://chat.example",
    ),
    `https://chat.example/api/v1/enterprises/${enterpriseId}/eligible-providers`,
  );
  assert.equal(isEnterpriseCommerceReadPath(["enterprises", "not-a-uuid", "eligible-providers"]), false);
  assert.equal(
    isEnterpriseCommerceReadPath([
      "enterprises",
      "01944c5e-7a2b-7c3d-8e4f-123456789abc",
      "eligible-providers",
    ]),
    false,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(
      path,
      `https://enterprise.test/api/enterprise-commerce/enterprises/${enterpriseId}/eligible-providers?tenant_id=other`,
      "https://chat.example",
    ),
  );
});

test("Enterprise eligible-providers rejects a UUID v7 locally with 403 before fetch", async () => {
  let fetchCalled = false;
  const result = await forwardEnterpriseCommerceRead({
    path: ["enterprises", "01944c5e-7a2b-7c3d-8e4f-123456789abc", "eligible-providers"],
    requestUrl: "https://enterprise.test/api/enterprise-commerce/enterprises/01944c5e-7a2b-7c3d-8e4f-123456789abc/eligible-providers",
    accessToken: "enterprise-session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => {
      fetchCalled = true;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(result.response.status, 403);
  assert.equal(fetchCalled, false);
});

test("Enterprise billing agreements allow read/list/pdf and reject tenant overrides/invalid pagination", async () => {
  const listPath = ["billing", "agreements"] as const;
  const detailPath = ["billing", "agreements", ENTERPRISE_ID] as const;
  const pdfPath = ["billing", "agreements", ENTERPRISE_ID, "pdf"] as const;

  assert.equal(isEnterpriseCommerceReadPath(listPath), true);
  assert.equal(isEnterpriseCommerceReadPath(detailPath), true);
  assert.equal(isEnterpriseCommerceReadPath(pdfPath), true);
  assert.equal(isEnterpriseCommerceReadPath(["billing", "agreements", "not-a-uuid"]), false);

  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(listPath, "https://enterprise.test/api/enterprise-commerce/billing/agreements?offset=0&limit=20", "https://chat.example"),
    "https://chat.example/api/v1/billing/agreements?offset=0&limit=20",
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(listPath, "https://enterprise.test/api/enterprise-commerce/billing/agreements?tenant_id=other", "https://chat.example"),
    /Tenant selection/,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(listPath, "https://enterprise.test/api/enterprise-commerce/billing/agreements?offset=-1", "https://chat.example"),
    /Invalid offset parameter/,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(listPath, "https://enterprise.test/api/enterprise-commerce/billing/agreements?limit=101", "https://chat.example"),
    /Invalid limit parameter/,
  );

  let observedAccept = "";
  let observedUrl = "";
  const pdfResult = await forwardEnterpriseCommerceRead({
    path: pdfPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/pdf`,
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedAccept = new Headers(init?.headers).get("Accept") ?? "";
      return new Response(new Uint8Array([37, 80, 68, 70]), {
        status: 200,
        headers: { "content-type": "application/pdf", "content-language": "en" },
      });
    },
  });
  assert.equal(observedUrl, `https://chat.example/api/v1/billing/agreements/${ENTERPRISE_ID}/pdf`);
  assert.equal(observedAccept, "application/pdf");
  assert.equal(pdfResult.response.status, 200);
  assert.equal(pdfResult.response.headers.get("content-type"), "application/pdf");
  assert.equal(pdfResult.response.headers.get("content-disposition"), `attachment; filename="payment-agreement-${ENTERPRISE_ID}.pdf"`);
  assert.equal(pdfResult.response.headers.get("cache-control"), "private, no-store");

  const badPdf = await forwardEnterpriseCommerceRead({
    path: pdfPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/pdf`,
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }),
  });
  assert.equal(badPdf.response.status, 502);
});

test("Enterprise billing agreement POST only allows sign and rejects tenant overrides / other mutations", async () => {
  const signPath = ["billing", "agreements", ENTERPRISE_ID, "sign"] as const;
  const issuePath = ["billing", "agreements", ENTERPRISE_ID, "issue"] as const;
  const withdrawPath = ["billing", "agreements", ENTERPRISE_ID, "withdraw"] as const;

  assert.equal(isEnterpriseCommercePostPath(signPath), true);
  assert.equal(isEnterpriseCommercePostPath(issuePath), false);
  assert.equal(isEnterpriseCommercePostPath(withdrawPath), false);
  assert.equal(isEnterpriseCommercePostPath(["billing", "agreements"]), false);
  assert.equal(isEnterpriseCommercePutPath(["billing", "agreements", ENTERPRISE_ID]), false);

  const tenantBodyBlocked = await forwardEnterpriseCommercePost({
    path: signPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/sign`,
    body: JSON.stringify({ tenant_id: "other", signed_by: "x" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(tenantBodyBlocked.response.status, 400);
  assert.match(await tenantBodyBlocked.response.text(), /Tenant identity is derived from the authenticated session\./);

  const tenantQueryBlocked = await forwardEnterpriseCommercePost({
    path: signPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/sign?tenant_id=other`,
    body: "{}",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(tenantQueryBlocked.response.status, 400);

  const contentHash = "a".repeat(64);
  const malformedSignBody = await forwardEnterpriseCommercePost({
    path: signPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/sign`,
    body: JSON.stringify({ content_hash: contentHash, signer_name: "Jane", accept_terms: true, extra: "not allowed" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(malformedSignBody.response.status, 400);
  assert.match(await malformedSignBody.response.text(), /Unsupported agreement-sign fields/);

  let observedUrl = "";
  let observedMethod = "";
  let observedBody = "";
  const ok = await forwardEnterpriseCommercePost({
    path: signPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/sign`,
    body: JSON.stringify({ content_hash: contentHash, signer_name: "Jane Doe", accept_terms: true }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      observedBody = String(init?.body ?? "");
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(ok.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/billing/agreements/${ENTERPRISE_ID}/sign`);
  assert.equal(observedMethod, "POST");
  assert.deepEqual(JSON.parse(observedBody), { content_hash: contentHash, signer_name: "Jane Doe", accept_terms: true });

  const issueBlocked = await forwardEnterpriseCommercePost({
    path: issuePath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/agreements/${ENTERPRISE_ID}/issue`,
    body: "{}",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(issueBlocked.response.status, 404);
});

test("Enterprise BFF allows billing payment eligibility read and rejects tenant_id", () => {
  const paymentId = ENTERPRISE_ID;
  assert.equal(isEnterpriseCommerceReadPath(["billing", "payments", paymentId, "eligibility"]), true);
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(["billing", "payments", paymentId, "eligibility"], `https://enterprise.test/api/enterprise-commerce/billing/payments/${paymentId}/eligibility`, "https://chat.example"),
    `https://chat.example/api/v1/billing/payments/${paymentId}/eligibility`,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(["billing", "payments", paymentId, "eligibility"], `https://enterprise.test/api/enterprise-commerce/billing/payments/${paymentId}/eligibility?tenant_id=other`, "https://chat.example"),
    /Tenant selection/,
  );
});

test("Enterprise billing plans require a tenant while subscriptions reject tenant selection", () => {
  const planPath = ["billing", "plans"] as const;
  const subscriptionPath = ["billing", "subscriptions"] as const;
  const subscriptionId = "76fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const detailPath = ["billing", "subscriptions", subscriptionId] as const;
  const historyPath = ["billing", "subscriptions", subscriptionId, "history"] as const;
  const tenantId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  assert.equal(isEnterpriseCommerceReadPath(planPath), true);
  assert.equal(isEnterpriseCommerceReadPath(subscriptionPath), true);
  assert.equal(isEnterpriseCommerceReadPath(detailPath), true);
  assert.equal(isEnterpriseCommerceReadPath(historyPath), true);
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(planPath, `https://enterprise.test/api/enterprise-commerce/billing/plans?tenant_id=${tenantId}&offset=0&limit=25`, "https://chat.example"),
    `https://chat.example/api/v1/billing/plans?tenant_id=${tenantId}&offset=0&limit=25`,
  );
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(subscriptionPath, "https://enterprise.test/api/enterprise-commerce/billing/subscriptions?offset=0&limit=25", "https://chat.example"),
    "https://chat.example/api/v1/billing/subscriptions?offset=0&limit=25",
  );
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(detailPath, `https://enterprise.test/api/enterprise-commerce/billing/subscriptions/${subscriptionId}`, "https://chat.example"),
    `https://chat.example/api/v1/billing/subscriptions/${subscriptionId}`,
  );
  assert.equal(
    buildEnterpriseCommerceUpstreamUrl(historyPath, `https://enterprise.test/api/enterprise-commerce/billing/subscriptions/${subscriptionId}/history?offset=0&limit=25`, "https://chat.example"),
    `https://chat.example/api/v1/billing/subscriptions/${subscriptionId}/history?offset=0&limit=25`,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(planPath, "https://enterprise.test/api/enterprise-commerce/billing/plans?offset=0&limit=25", "https://chat.example"),
    /valid tenant_id is required/,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(planPath, "https://enterprise.test/api/enterprise-commerce/billing/plans?tenant_id=not-a-uuid", "https://chat.example"),
    /valid tenant_id is required/,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(subscriptionPath, "https://enterprise.test/api/enterprise-commerce/billing/subscriptions?tenant_id=other", "https://chat.example"),
    /Tenant selection/,
  );
  assert.throws(
    () => buildEnterpriseCommerceUpstreamUrl(detailPath, `https://enterprise.test/api/enterprise-commerce/billing/subscriptions/${subscriptionId}?tenant_id=other`, "https://chat.example"),
    /Tenant selection/,
  );
});

test("Enterprise billing plan reads verify tenant_id against the authenticated tenant", async () => {
  const tenantId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const otherTenantId = "56fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const requestUrl = `https://enterprise.test/api/enterprise-commerce/billing/plans?tenant_id=${tenantId}&offset=0&limit=25`;
  const calls: string[] = [];
  const result = await forwardEnterpriseCommerceRead({
    path: ["billing", "plans"],
    requestUrl,
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    identityApiBaseUrl: "https://identity.example",
    fetcher: async (input, init) => {
      const url = String(input);
      calls.push(url);
      assert.equal(init?.method, "GET");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer session-token");
      if (url.endsWith("/tenant/me")) return Response.json({ message: "ok", data: { id: tenantId } });
      return Response.json({ items: [], total: 0 });
    },
  });

  assert.equal(result.response.status, 200);
  assert.deepEqual(calls, [
    "https://identity.example/api/v1/tenant/me",
    `https://chat.example/api/v1/billing/plans?tenant_id=${tenantId}&offset=0&limit=25`,
  ]);

  const mismatchCalls: string[] = [];
  const mismatch = await forwardEnterpriseCommerceRead({
    path: ["billing", "plans"],
    requestUrl,
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    identityApiBaseUrl: "https://identity.example",
    fetcher: async (input) => {
      mismatchCalls.push(String(input));
      return Response.json({ message: "ok", data: { id: otherTenantId } });
    },
  });
  assert.equal(mismatch.response.status, 403);
  assert.deepEqual(mismatchCalls, ["https://identity.example/api/v1/tenant/me"]);

  let calledWithoutIdentityApi = false;
  const missingIdentityApi = await forwardEnterpriseCommerceRead({
    path: ["billing", "plans"],
    requestUrl,
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => {
      calledWithoutIdentityApi = true;
      return Response.json({ items: [], total: 0 });
    },
  });
  assert.equal(missingIdentityApi.response.status, 503);
  assert.equal(calledWithoutIdentityApi, false);
});

test("Enterprise plan mutations omit tenant identity and subscription actions enforce their contracts", async () => {
  const planPath = ["billing", "plans"] as const;
  const planId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const productId = "66fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const planIdPath = ["billing", "plans", planId] as const;
  assert.equal(isEnterpriseCommercePostPath(planPath), true);
  assert.equal(isEnterpriseCommerceDeletePath(planIdPath), true);
  assert.equal(isEnterpriseCommerceDeletePath(["billing", "plans", "bad-id"]), false);

  const tenantBlocked = await forwardEnterpriseCommercePost({
    path: planPath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/billing/plans",
    body: JSON.stringify({ tenant_id: "other", name: "Plan", kind: "product", item_reference: productId, amount: "10.00", currency: "USD", interval: "month", interval_count: 1 }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(tenantBlocked.response.status, 400);

  let observedUrl = "";
  let observedMethod = "";
  let observedBody = "";
  const calledUrls: string[] = [];
  const created = await forwardEnterpriseCommercePost({
    path: planPath,
    requestUrl: "https://enterprise.test/api/enterprise-commerce/billing/plans",
    body: JSON.stringify({ name: "Plan", kind: "product", item_reference: productId, amount: "10.00", currency: "USD", interval: "month", interval_count: 1 }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      calledUrls.push(observedUrl);
      observedMethod = init?.method ?? "";
      observedBody = String(init?.body ?? "");
      return new Response(JSON.stringify({ id: planId }), { status: 201, headers: { "content-type": "application/json" } });
    },
  });
  assert.equal(created.response.status, 201);
  assert.equal(observedUrl, "https://chat.example/api/v1/billing/plans");
  assert.equal(observedMethod, "POST");
  assert.deepEqual(calledUrls, ["https://chat.example/api/v1/billing/plans"]);
  assert.deepEqual(JSON.parse(observedBody), {
    name: "Plan", kind: "product", item_reference: productId, amount: "10.00", currency: "USD", interval: "month", interval_count: 1,
  });

  const subscriptionId = "76fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const cycleId = "86fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
  const cancelPath = ["billing", "subscriptions", subscriptionId, "cancel"] as const;
  const completePath = ["subscription-cycles", cycleId, "complete"] as const;
  assert.equal(isEnterpriseCommercePostPath(cancelPath), true);
  assert.equal(isEnterpriseCommercePostPath(completePath), true);
  assert.equal(isEnterpriseCommercePostPath(["billing", "subscriptions", "bad-id", "cancel"]), false);

  const badCancel = await forwardEnterpriseCommercePost({
    path: cancelPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/subscriptions/${subscriptionId}/cancel`,
    body: JSON.stringify({ at_period_end: true, tenant_id: "other" }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async () => { throw new Error("must not call upstream"); },
  });
  assert.equal(badCancel.response.status, 400);

  const cancelCall = await forwardEnterpriseCommercePost({
    path: cancelPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/subscriptions/${subscriptionId}/cancel`,
    body: JSON.stringify({ at_period_end: false }),
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      observedBody = String(init?.body ?? "");
      return Response.json({ id: subscriptionId, status: "cancelled" });
    },
  });
  assert.equal(cancelCall.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/billing/subscriptions/${subscriptionId}/cancel`);
  assert.equal(observedMethod, "POST");
  assert.deepEqual(JSON.parse(observedBody), { at_period_end: false });

  const completeCall = await forwardEnterpriseCommercePost({
    path: completePath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/subscription-cycles/${cycleId}/complete`,
    body: "{}",
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      return Response.json({ id: cycleId, completed_at: "2026-12-14T00:00:00" });
    },
  });
  assert.equal(completeCall.response.status, 200);
  assert.equal(observedUrl, `https://chat.example/api/v1/subscription-cycles/${cycleId}/complete`);
  assert.equal(observedMethod, "POST");

  observedUrl = "";
  const retired = await forwardEnterpriseCommerceDelete({
    path: planIdPath,
    requestUrl: `https://enterprise.test/api/enterprise-commerce/billing/plans/${planId}`,
    accessToken: "session-token",
    apiBaseUrl: "https://chat.example",
    fetcher: async (input, init) => {
      observedUrl = String(input);
      observedMethod = init?.method ?? "";
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(retired.response.status, 204);
  assert.equal(observedUrl, `https://chat.example/api/v1/billing/plans/${planId}`);
  assert.equal(observedMethod, "DELETE");
});
