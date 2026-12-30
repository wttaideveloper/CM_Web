const RESOURCE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RFC4122_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVOICE_LOGO_FILE_PATTERN = /^[a-f0-9]{32}(?:\.[a-z0-9]{1,10})?$/i;
const PAYMENT_LIST_QUERY_KEYS = new Set([
  "page",
  "page_size",
  "status",
  "currency",
  "purchase_type",
  "purchase_id",
  "customer_user_id",
  "needs_reconciliation",
  "date_from",
  "date_to",
]);
const RESPONSE_HEADERS_TO_COPY = ["content-type", "content-language", "retry-after", "x-request-id"] as const;
const REFUND_LIST_QUERY_KEYS = new Set(["page", "page_size", "status", "payment_id", "overdue", "date_from", "date_to"]);
const INVOICE_LIST_QUERY_KEYS = new Set(["page", "page_size", "doc_type", "payment_id", "search", "date_from", "date_to"]);
const SETTLEMENT_LIST_QUERY_KEYS = new Set(["page", "page_size", "status", "date_from", "date_to"]);
const AGREEMENT_LIST_QUERY_KEYS = new Set(["offset", "limit"]);
const SUBSCRIPTION_LIST_QUERY_KEYS = new Set(["offset", "limit"]);
const PLAN_LIST_QUERY_KEYS = new Set(["tenant_id", "offset", "limit"]);
const COMMISSION_LIST_QUERY_KEYS = new Set(["enterprise_id", "offset", "limit"]);
const COUPON_LIST_QUERY_KEYS = new Set(["page", "page_size", "search", "state"]);
const COUPON_REDEMPTION_QUERY_KEYS = new Set(["page", "page_size"]);
const COUPON_STATES = new Set(["active", "inactive", "scheduled", "expired", "used_up"]);
const PAYMENT_REPORT_QUERY_KEYS = new Set(["date_from", "date_to", "status", "currency", "page", "page_size", "format"]);
const REFUND_REPORT_QUERY_KEYS = new Set(["date_from", "date_to", "status", "page", "page_size", "format"]);
const SETTLEMENT_REPORT_QUERY_KEYS = new Set(["date_from", "date_to", "status", "page", "page_size", "format"]);
const CURRENCY_REPORT_QUERY_KEYS = new Set(["date_from", "date_to", "format"]);
export const TAX_REPORT_QUERY_KEYS = new Set(["date_from", "date_to", "group_by", "tax_source", "provider", "format"]);
const TAX_REPORT_GROUPS = new Set(["tax_type", "country", "state", "name", "month", "day"]);

/** Fetch adapter used to test the server-side Enterprise payment proxy without a live backend. */
export type EnterprisePaymentProxyFetcher = (input: string | URL, init?: RequestInit) => Promise<Response>;
export type EnterpriseCommerceProxyFetcher = EnterprisePaymentProxyFetcher;

/** Result returned by the safe Enterprise Payments forwarding boundary. */
export type EnterprisePaymentProxyResult = {
  response: Response;
  error?: string;
};

/** Checks the exact read-only payment paths owned by the Enterprise Finance BFF. */
export function isEnterprisePaymentReadPath(path: readonly string[]): boolean {
  if (path.some((segment) => !segment)) return false;
  if (isEnterpriseCommissionListPath(path) || isEnterpriseCommissionItemPath(path)) return true;
  if (path.length === 1) return path[0] === "payments";
  if (path.length === 2) return path[0] === "payments" && RESOURCE_ID_PATTERN.test(path[1] ?? "");
  return path.length === 3
    && path[0] === "payments"
    && RESOURCE_ID_PATTERN.test(path[1] ?? "")
    && path[2] === "transactions";
}

function isEnterpriseCommissionListPath(path: readonly string[]): boolean {
  return path.length === 3
    && path[0] === "finance"
    && (path[1] === "products" || path[1] === "services")
    && path[2] === "commission";
}

function isEnterpriseCommissionItemPath(path: readonly string[]): boolean {
  return path.length === 4
    && path[0] === "finance"
    && (path[1] === "products" || path[1] === "services")
    && RFC4122_UUID_PATTERN.test(path[2] ?? "")
    && path[3] === "commission";
}

/** Checks the read-only Finance routes exposed by the Enterprise Commerce BFF. */
export function isEnterpriseCommerceReadPath(path: readonly string[]): boolean {
  if (isEnterprisePaymentReadPath(path)) return true;
  if (path.some((segment) => !segment)) return false;
  if (isEnterpriseInvoiceLogoPath(path)) return true;
  if (path.length === 1 && path[0] === "refunds") return true;
  if (path.length === 2 && path[0] === "refunds") return RESOURCE_ID_PATTERN.test(path[1] ?? "");
  if (path.length === 1 && path[0] === "invoices") return true;
  if (path[0] === "coupons") {
    return path.length === 1
      || (path.length === 2 && RESOURCE_ID_PATTERN.test(path[1] ?? ""))
      || (path.length === 3 && RESOURCE_ID_PATTERN.test(path[1] ?? "") && path[2] === "redemptions");
  }
  if (path.length === 1 && path[0] === "currencies") return true;
  if (path.length === 3 && path[0] === "enterprises" && RFC4122_UUID_PATTERN.test(path[1] ?? "") && path[2] === "eligible-providers") return true;
  if (path.length === 2 && path[0] === "commerce" && path[1] === "countries") return true;
  if (path.length === 3 && path[0] === "currencies" && path[1] === "enterprises" && RESOURCE_ID_PATTERN.test(path[2] ?? "")) return true;
  if (path.length === 2 && path[0] === "invoices") {
    return path[1] === "templates" || RESOURCE_ID_PATTERN.test(path[1] ?? "");
  }
  if (path.length === 3 && path[0] === "invoices" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && path[2] === "download") return true;
  if (path.length === 1 && path[0] === "settlements") return true;
  if (path.length === 2 && path[0] === "settlements") {
    return path[1] === "config" || RESOURCE_ID_PATTERN.test(path[1] ?? "");
  }
  if (path.length === 3 && path[0] === "settlements" && RESOURCE_ID_PATTERN.test(path[1] ?? "")) {
    return path[2] === "export";
  }
  if (path.length === 2 && path[0] === "payment-reports") {
    return ["payments", "refunds", "settlements", "currency"].includes(path[1] ?? "");
  }
  if (path.length === 2 && path[0] === "tax" && ["reports", "merchant-profile", "classes"].includes(path[1] ?? "")) return true;
  if (path[0] === "billing") {
    if (path.length === 2 && (path[1] === "policy" || path[1] === "agreements")) return true;
    if (path.length === 2 && (path[1] === "plans" || path[1] === "subscriptions")) return true;
    if (path.length === 3 && path[1] === "subscriptions" && RESOURCE_ID_PATTERN.test(path[2] ?? "")) return true;
    if (path.length === 4 && path[1] === "subscriptions" && RESOURCE_ID_PATTERN.test(path[2] ?? "") && path[3] === "history") return true;
    if (path.length === 3 && path[1] === "agreements" && RESOURCE_ID_PATTERN.test(path[2] ?? "")) return true;
    if (path.length === 4 && path[1] === "agreements" && RESOURCE_ID_PATTERN.test(path[2] ?? "") && path[3] === "pdf") return true;
    if (path.length === 4 && path[1] === "payments" && RESOURCE_ID_PATTERN.test(path[2] ?? "") && path[3] === "eligibility") return true;
    return false;
  }
  return false;
}

/** Checks whether a path points to a generated invoice-logo upload object. */
function isEnterpriseInvoiceLogoPath(path: readonly string[]): boolean {
  return path.length === 3
    && path[0] === "uploads"
    && path[1] === "invoice-logos"
    && INVOICE_LOGO_FILE_PATTERN.test(path[2] ?? "");
}

/** Builds a server-side upstream URL and rejects tenant overrides or undocumented filters. */
export function buildEnterprisePaymentUpstreamUrl(
  path: readonly string[],
  requestUrl: string,
  apiBaseUrl: string,
): string {
  if (!isEnterprisePaymentReadPath(path)) throw new Error("Payment resource not found.");
  const request = new URL(requestUrl);
  if (isEnterpriseCommissionListPath(path)) {
    const queryEntries = [...request.searchParams.entries()];
    if (queryEntries.some(([key]) => key !== "tenant_id" && !COMMISSION_LIST_QUERY_KEYS.has(key))) {
      throw new Error("Unsupported commission query parameter.");
    }
    for (const key of new Set(queryEntries.map(([name]) => name))) {
      if (request.searchParams.getAll(key).length !== 1) throw new Error("Duplicate commission query parameter.");
    }
    const enterpriseId = request.searchParams.get("enterprise_id");
    if (enterpriseId !== null && !RFC4122_UUID_PATTERN.test(enterpriseId)) throw new Error("Invalid enterprise_id.");
    for (const key of ["offset", "limit"]) {
      const value = request.searchParams.get(key);
      if (value !== null && (!/^\d+$/.test(value) || Number(value) < (key === "limit" ? 1 : 0) || Number(value) > (key === "limit" ? 100 : Number.MAX_SAFE_INTEGER))) {
        throw new Error(`Invalid commission ${key}.`);
      }
    }
    const normalizedBase = apiBaseUrl.replace(/\/+$/, "");
    const apiV1Base = /\/api\/v1$/i.test(normalizedBase) ? normalizedBase : `${normalizedBase}/api/v1`;
    const upstream = new URL(`${apiV1Base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`);
    for (const key of ["enterprise_id", "offset", "limit"]) {
      const value = request.searchParams.get(key);
      if (value !== null) upstream.searchParams.set(key, value);
    }
    return upstream.toString();
  }
  if (isEnterpriseCommissionItemPath(path)) {
    if ([...request.searchParams.keys()].length > 0) throw new Error("Commission detail does not accept query parameters.");
    const normalizedBase = apiBaseUrl.replace(/\/+$/, "");
    const apiV1Base = /\/api\/v1$/i.test(normalizedBase) ? normalizedBase : `${normalizedBase}/api/v1`;
    return `${apiV1Base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`;
  }
  const queryEntries = [...request.searchParams.entries()];

  for (const [key] of queryEntries) {
    if (key === "tenant_id") throw new Error("Tenant selection is not supported.");
    if (!PAYMENT_LIST_QUERY_KEYS.has(key) || path.length !== 1) throw new Error("Unsupported payment query parameter.");
  }
  for (const key of new Set(queryEntries.map(([name]) => name))) {
    if (request.searchParams.getAll(key).length !== 1) throw new Error("Duplicate payment query parameter.");
  }
  for (const key of ["page", "page_size"]) {
    const value = request.searchParams.get(key);
    if (value !== null && (!/^\d+$/.test(value) || Number(value) < 1)) {
      throw new Error("Invalid payment pagination parameter.");
    }
  }

  const normalizedBase = apiBaseUrl.replace(/\/+$/, "");
  const apiV1Base = /\/api\/v1$/i.test(normalizedBase) ? normalizedBase : `${normalizedBase}/api/v1`;
  const upstream = new URL(`${apiV1Base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`);
  upstream.search = request.search;
  return upstream.toString();
}

/** Builds a tenant-override-free URL for an allowlisted Enterprise Commerce read route. */
export function buildEnterpriseCommerceUpstreamUrl(path: readonly string[], requestUrl: string, apiBaseUrl: string): string {
  if (!isEnterpriseCommerceReadPath(path)) throw new Error("Commerce resource not found.");
  if (isEnterprisePaymentReadPath(path)) return buildEnterprisePaymentUpstreamUrl(path, requestUrl, apiBaseUrl);
  const request = new URL(requestUrl);
  const queryEntries = [...request.searchParams.entries()];
  const queryKeys = commerceReadQueryKeys(path);

  for (const [key] of queryEntries) {
    if (key === "tenant_id" && !isBillingPlanListPath(path)) throw new Error("Tenant selection is not supported.");
    if (!queryKeys.has(key)) throw new Error("Unsupported Commerce query parameter.");
  }
  for (const key of new Set(queryEntries.map(([name]) => name))) {
    if (request.searchParams.getAll(key).length !== 1) throw new Error("Duplicate Commerce query parameter.");
  }
  if (isBillingPlanListPath(path)) {
    const tenantId = request.searchParams.get("tenant_id");
    if (!tenantId || !RESOURCE_ID_PATTERN.test(tenantId)) throw new Error("A valid tenant_id is required for billing plans.");
  }
  for (const key of ["page", "page_size"]) {
    const value = request.searchParams.get(key);
    if (value !== null && (!/^\d+$/.test(value) || Number(value) < 1)) throw new Error("Invalid pagination parameter.");
  }
  const offset = request.searchParams.get("offset");
  if (offset !== null && (!/^\d+$/.test(offset) || Number(offset) < 0)) throw new Error("Invalid offset parameter.");
  const limit = request.searchParams.get("limit");
  if (limit !== null && (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 100)) throw new Error("Invalid limit parameter.");
  const overdue = request.searchParams.get("overdue");
  if (overdue !== null && overdue !== "true" && overdue !== "false") throw new Error("Invalid overdue filter.");
  const taxGroup = request.searchParams.get("group_by");
  if (taxGroup !== null && !TAX_REPORT_GROUPS.has(taxGroup)) throw new Error("Invalid tax report grouping.");
  const reportFormat = request.searchParams.get("format");
  if (reportFormat !== null && reportFormat !== "csv" && reportFormat !== "json") throw new Error("Invalid report format.");
  if (path[0] === "coupons") validateCouponQuery(path, request.searchParams);

  const normalizedBase = apiBaseUrl.replace(/\/+$/, "");
  const apiV1Base = /\/api\/v1$/i.test(normalizedBase) ? normalizedBase : `${normalizedBase}/api/v1`;
  const upstream = new URL(`${apiV1Base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`);
  upstream.search = request.search;
  return upstream.toString();
}

function commerceReadQueryKeys(path: readonly string[]): ReadonlySet<string> {
  if (path[0] === "coupons" && path.length === 1) return COUPON_LIST_QUERY_KEYS;
  if (path[0] === "coupons" && path.length === 3 && path[2] === "redemptions") return COUPON_REDEMPTION_QUERY_KEYS;
  if (path[0] === "refunds" && path.length === 1) return REFUND_LIST_QUERY_KEYS;
  if (path[0] === "invoices" && path.length === 1) return INVOICE_LIST_QUERY_KEYS;
  if (path[0] === "settlements" && path.length === 1) return SETTLEMENT_LIST_QUERY_KEYS;
  if (path[0] === "billing" && path[1] === "agreements" && path.length === 2) return AGREEMENT_LIST_QUERY_KEYS;
  if (path[0] === "billing" && path[1] === "plans" && path.length === 2) return PLAN_LIST_QUERY_KEYS;
  if (path[0] === "billing" && path[1] === "subscriptions" && (path.length === 2 || (path.length === 4 && path[3] === "history"))) return SUBSCRIPTION_LIST_QUERY_KEYS;
  if (path[0] === "payment-reports" && path[1] === "payments") return PAYMENT_REPORT_QUERY_KEYS;
  if (path[0] === "payment-reports" && path[1] === "refunds") return REFUND_REPORT_QUERY_KEYS;
  if (path[0] === "payment-reports" && path[1] === "settlements") return SETTLEMENT_REPORT_QUERY_KEYS;
  if (path[0] === "payment-reports" && path[1] === "currency") return CURRENCY_REPORT_QUERY_KEYS;
  if (path[0] === "tax" && path[1] === "reports") return TAX_REPORT_QUERY_KEYS;
  return new Set<string>();
}

function validateCouponQuery(path: readonly string[], searchParams: URLSearchParams): void {
  for (const key of ["page", "page_size"]) {
    const value = searchParams.get(key);
    if (value !== null && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > (key === "page_size" ? 100 : Number.MAX_SAFE_INTEGER))) {
      throw new Error("Invalid coupon pagination parameter.");
    }
  }
  const search = searchParams.get("search");
  if (search !== null && search.length > 100) throw new Error("Coupon search is too long.");
  const state = searchParams.get("state");
  if (state !== null && !COUPON_STATES.has(state)) throw new Error("Invalid coupon state.");
}

function isBillingPlanListPath(path: readonly string[]): boolean {
  return path.length === 2 && path[0] === "billing" && path[1] === "plans";
}

/** Forwards one authenticated GET without exposing credentials or caching financial data. */
export async function forwardEnterprisePaymentRead(options: {
  path: readonly string[];
  requestUrl: string;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  fetcher?: EnterprisePaymentProxyFetcher;
}): Promise<EnterprisePaymentProxyResult> {
  if (!isEnterprisePaymentReadPath(options.path)) return { response: jsonResponse(404, "Payment resource not found.") };
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  if (!options.apiBaseUrl?.trim()) return { response: jsonResponse(503, "Commerce API is not configured.") };

  let upstreamUrl: string;
  try {
    upstreamUrl = buildEnterprisePaymentUpstreamUrl(options.path, options.requestUrl, options.apiBaseUrl);
  } catch (error) {
    return { response: jsonResponse(400, error instanceof Error ? error.message : "Invalid payment request.") };
  }

  let upstream: Response;
  try {
    upstream = await (options.fetcher ?? fetch)(upstreamUrl, {
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${options.accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const name of RESPONSE_HEADERS_TO_COPY) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return { response: new Response(upstream.body, { status: upstream.status, headers }) };
}

/** Forwards one allowlisted Enterprise Commerce GET through the server-side Enterprise session. */
export async function forwardEnterpriseCommerceRead(options: {
  path: readonly string[];
  requestUrl: string;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  identityApiBaseUrl?: string;
  fetcher?: EnterpriseCommerceProxyFetcher;
}): Promise<EnterprisePaymentProxyResult> {
  if (
    options.path.length === 3
    && options.path[0] === "enterprises"
    && options.path[2] === "eligible-providers"
    && !RFC4122_UUID_PATTERN.test(options.path[1] ?? "")
  ) {
    return { response: jsonResponse(403, "A valid RFC 4122 enterprise UUID is required.") };
  }
  if (!isEnterpriseCommerceReadPath(options.path)) return { response: jsonResponse(404, "Commerce resource not found.") };
  if (options.path[0] === "payments") return forwardEnterprisePaymentRead(options);
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  const apiBaseUrl = options.apiBaseUrl?.trim();
  if (!apiBaseUrl) return { response: jsonResponse(503, "Commerce API is not configured.") };

  let upstreamUrl: string;
  try {
    upstreamUrl = buildEnterpriseCommerceUpstreamUrl(options.path, options.requestUrl, apiBaseUrl);
  } catch (error) {
    return { response: jsonResponse(400, error instanceof Error ? error.message : "Invalid Commerce request.") };
  }

  if (isBillingPlanListPath(options.path)) {
    const tenantId = new URL(options.requestUrl).searchParams.get("tenant_id");
    if (!tenantId) return { response: jsonResponse(400, "A valid tenant_id is required for billing plans.") };
    const identityApiBaseUrl = options.identityApiBaseUrl?.trim();
    if (!identityApiBaseUrl) return { response: jsonResponse(503, "Identity API is not configured.") };
    const tenantScopeError = await verifyBillingPlanTenantScope({
      tenantId,
      accessToken: options.accessToken,
      identityApiBaseUrl,
      fetcher: options.fetcher ?? fetch,
    });
    if (tenantScopeError) return { response: tenantScopeError };
  }

  let upstream: Response;
  try {
    upstream = await (options.fetcher ?? fetch)(upstreamUrl, {
      method: "GET",
      headers: {
        Accept: isInvoiceDownload(options.path) || isAgreementDownload(options.path)
          ? "application/pdf"
          : isEnterpriseInvoiceLogoPath(options.path)
            ? "image/*"
            : isSettlementExportPath(options.path)
              ? "text/csv"
              : "application/json",
        Authorization: `Bearer ${options.accessToken}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }

  if (isInvoiceDownload(options.path)) return forwardInvoiceDownload(upstream, options.path[1]!);
  if (isAgreementDownload(options.path)) return forwardAgreementDownload(upstream, options.path[2]!);
  if (isEnterpriseInvoiceLogoPath(options.path)) {
    if (!upstream.ok) return { response: new Response(upstream.body, { status: upstream.status, headers: privateNoStoreHeaders(upstream.headers) }) };
    const contentType = upstream.headers.get("content-type");
    if (!contentType?.toLowerCase().startsWith("image/")) {
      await upstream.body?.cancel();
      return { response: jsonResponse(502, "The upload service did not return an image.") };
    }
    const headers = new Headers({ "Cache-Control": "private, no-store", "Content-Type": contentType, "X-Content-Type-Options": "nosniff" });
    for (const name of ["content-language", "retry-after", "x-request-id"] as const) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return { response: new Response(upstream.body, { status: upstream.status, headers }) };
  }
  const headers = privateNoStoreHeaders(upstream.headers);
  if (isSettlementExportPath(options.path)) {
    const contentDisposition = upstream.headers.get("content-disposition");
    if (contentDisposition) headers.set("Content-Disposition", contentDisposition);
  }
  return { response: new Response(upstream.body, { status: upstream.status, headers }) };
}

async function verifyBillingPlanTenantScope(options: {
  tenantId: string;
  accessToken: string;
  identityApiBaseUrl: string;
  fetcher: EnterpriseCommerceProxyFetcher;
}): Promise<Response | null> {
  const normalizedBase = options.identityApiBaseUrl.replace(/\/+$/, "");
  const apiV1Base = /\/api\/v1$/i.test(normalizedBase) ? normalizedBase : `${normalizedBase}/api/v1`;
  let response: Response;
  try {
    response = await options.fetcher(`${apiV1Base}/tenant/me`, {
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${options.accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return jsonResponse(502, "Unable to verify authenticated tenant scope.");
  }

  if (!response.ok) {
    return new Response(response.body, {
      status: response.status,
      headers: privateNoStoreHeaders(response.headers),
    });
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!isObjectRecord(payload) || !isObjectRecord(payload.data)
    || typeof payload.data.id !== "string" || !RESOURCE_ID_PATTERN.test(payload.data.id)) {
    return jsonResponse(502, "The tenant service returned an invalid tenant identity.");
  }
  if (payload.data.id.toLowerCase() !== options.tenantId.toLowerCase()) {
    return jsonResponse(403, "The selected tenant does not match the authenticated tenant.");
  }
  return null;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInvoiceDownload(path: readonly string[]): boolean {
  return path.length === 3 && path[0] === "invoices" && path[2] === "download";
}

function isAgreementDownload(path: readonly string[]): boolean {
  return path.length === 4 && path[0] === "billing" && path[1] === "agreements" && path[3] === "pdf";
}

function isSettlementExportPath(path: readonly string[]): boolean {
  return path.length === 3 && path[0] === "settlements" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && path[2] === "export";
}

export function jsonResponse(status: number, detail: string): Response {
  return Response.json({ detail }, { status, headers: { "Cache-Control": "private, no-store" } });
}

function privateNoStoreHeaders(upstreamHeaders: Headers): Headers {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const name of RESPONSE_HEADERS_TO_COPY) {
    const value = upstreamHeaders.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

async function forwardInvoiceDownload(upstream: Response, invoiceId: string): Promise<EnterprisePaymentProxyResult> {
  if (!upstream.ok) return { response: new Response(upstream.body, { status: upstream.status, headers: privateNoStoreHeaders(upstream.headers) }) };
  if (!/^application\/pdf(?:\s*;|$)/i.test(upstream.headers.get("content-type") ?? "")) {
    await upstream.body?.cancel();
    return { response: jsonResponse(502, "The invoice service did not return a PDF.") };
  }
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="invoice-${invoiceId}.pdf"`,
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-language", "retry-after", "x-request-id"] as const) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return { response: new Response(upstream.body, { status: upstream.status, headers }) };
}

async function forwardAgreementDownload(upstream: Response, agreementId: string): Promise<EnterprisePaymentProxyResult> {
  if (!upstream.ok) return { response: new Response(upstream.body, { status: upstream.status, headers: privateNoStoreHeaders(upstream.headers) }) };
  if (!/^application\/pdf(?:\s*;|$)/i.test(upstream.headers.get("content-type") ?? "")) {
    await upstream.body?.cancel();
    return { response: jsonResponse(502, "The agreement service did not return a PDF.") };
  }
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="payment-agreement-${agreementId}.pdf"`,
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-language", "retry-after", "x-request-id"] as const) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return { response: new Response(upstream.body, { status: upstream.status, headers }) };
}

export {
  enterprisePaymentMethodNotAllowed,
  forwardEnterpriseCommercePost,
  forwardEnterpriseCommercePatch,
  forwardEnterpriseCommercePut,
  forwardEnterpriseCommerceDelete,
  isEnterpriseCommerceDeletePath,
  isEnterpriseCommercePatchPath,
  forwardEnterpriseCommerceUpload,
  isEnterpriseCommerceUploadPath,
  isEnterpriseCommercePostPath,
  isEnterpriseCommercePutPath,
} from "./enterprise-commerce-mutations";
