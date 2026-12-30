const RESOURCE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVOICE_LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_INVOICE_LOGO_SIZE = 2 * 1024 * 1024;
const COUPON_MUTATION_FIELDS = new Set([
  "code",
  "name",
  "description",
  "modules",
  "discount_type",
  "value",
  "currency",
  "max_discount",
  "min_order_amount",
  "starts_at",
  "ends_at",
  "usage_limit",
  "per_customer_limit",
  "is_active",
]);
const PLATFORM_ONLY_SETTLEMENT_FIELDS = ["commission_percent", "fixed_fee", "hold", "payment_gateway", "net_by_currency"] as const;
const MERCHANT_TAX_PROFILE_FIELDS = new Set([
  "country",
  "state",
  "tax_id",
  "tax_id_type",
  "legal_name",
  "address",
  "is_tax_registered",
]);

export type EnterpriseCommerceProxyFetcher = (input: string | URL, init?: RequestInit) => Promise<Response>;
export type EnterpriseCommerceMutationResult = { response: Response; error?: string };

export function isEnterpriseCommerceUploadPath(path: readonly string[]): boolean {
  return path.length === 1 && path[0] === "uploads";
}

/** Forwards a validated invoice-logo multipart upload through the authenticated Enterprise session. */
export async function forwardEnterpriseCommerceUpload(options: {
  path: readonly string[];
  requestUrl: string;
  formData: FormData;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  fetcher?: EnterpriseCommerceProxyFetcher;
}): Promise<EnterpriseCommerceMutationResult> {
  if (!isEnterpriseCommerceUploadPath(options.path)) return { response: jsonResponse(404, "Commerce resource not found.") };
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  if (!options.apiBaseUrl?.trim()) return { response: jsonResponse(503, "Commerce API is not configured.") };
  const request = new URL(options.requestUrl);
  if (request.search) return { response: jsonResponse(400, "Upload query parameters are not supported.") };

  const keys = [...options.formData.keys()];
  const file = options.formData.get("file");
  if (
    keys.length !== 2
    || keys.some((key) => key !== "file" && key !== "folder")
    || !(file instanceof File)
    || options.formData.get("folder") !== "invoice-logos"
    || !INVOICE_LOGO_TYPES.has(file.type.toLowerCase())
    || file.size === 0
    || file.size > MAX_INVOICE_LOGO_SIZE
  ) {
    return { response: jsonResponse(400, "Choose a PNG, JPG or WebP image smaller than 2 MB.") };
  }

  const upstreamForm = new FormData();
  upstreamForm.append("file", file, file.name);
  upstreamForm.append("folder", "invoice-logos");
  const base = normalizeApiBase(options.apiBaseUrl);
  try {
    const upstream = await (options.fetcher ?? fetch)(`${base}/uploads/`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${options.accessToken}` },
      body: upstreamForm,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return { response: new Response(upstream.body, { status: upstream.status, headers: privateHeaders(upstream.headers) }) };
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }
}

export function isEnterpriseCommercePutPath(path: readonly string[]): boolean {
  return (path.length === 2 && path[0] === "settlements" && path[1] === "config")
    || (path.length === 2 && path[0] === "invoices" && path[1] === "templates")
    || (path.length === 2 && path[0] === "tax" && path[1] === "merchant-profile")
    || (path.length === 3 && path[0] === "currencies" && path[1] === "enterprises" && RESOURCE_ID_PATTERN.test(path[2] ?? ""));
}

function isCommissionOverridePath(path: readonly string[]): boolean {
  return path.length === 4
    && path[0] === "finance"
    && (path[1] === "products" || path[1] === "services")
    && RESOURCE_ID_PATTERN.test(path[2] ?? "")
    && path[3] === "commission";
}

export async function forwardEnterpriseCommercePut(options: {
  path: readonly string[];
  requestUrl: string;
  body: string;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  fetcher?: EnterpriseCommerceProxyFetcher;
}): Promise<EnterpriseCommerceMutationResult> {
  if (isCommissionOverridePath(options.path)) {
    if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
    return {
      response: Response.json(
        { detail: "Enterprise administrators cannot change commission overrides.", code: "COMMISSION_OVERRIDE_FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      ),
    };
  }
  if (!isEnterpriseCommercePutPath(options.path)) return { response: jsonResponse(404, "Commerce resource not found.") };
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  if (!options.apiBaseUrl?.trim()) return { response: jsonResponse(503, "Commerce API is not configured.") };
  const request = new URL(options.requestUrl);
  if (request.searchParams.has("tenant_id") || [...request.searchParams.keys()].length > 0) {
    return { response: jsonResponse(400, "Tenant selection and unsupported query parameters are not supported.") };
  }
  let record: Record<string, unknown>;
  try {
    const parsed: unknown = options.body.trim() ? JSON.parse(options.body) : {};
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    record = parsed as Record<string, unknown>;
  } catch {
    return { response: jsonResponse(400, "Invalid JSON request body.") };
  }
  const isSettlementConfig = options.path[0] === "settlements" && options.path[1] === "config";
  const isEnterpriseCurrencyConfig = options.path[0] === "currencies" && options.path[1] === "enterprises";
  const isMerchantTaxProfile = options.path[0] === "tax" && options.path[1] === "merchant-profile";
  if (isSettlementConfig) {
    const forbidden = PLATFORM_ONLY_SETTLEMENT_FIELDS.filter((field) => field in record);
    if (forbidden.length) return { response: jsonResponse(403, `Only the platform can change: ${forbidden.join(", ")}`) };
  }
  if (isMerchantTaxProfile) {
    if ("tenant_id" in record) return { response: jsonResponse(400, "Tenant identity is derived from the authenticated session.") };
    const unsupported = Object.keys(record).filter((field) => !MERCHANT_TAX_PROFILE_FIELDS.has(field));
    if (unsupported.length) return { response: jsonResponse(400, `Unsupported tax profile fields: ${unsupported.join(", ")}`) };
  }
  if (isEnterpriseCurrencyConfig) {
    if ("tenant_id" in record) return { response: jsonResponse(400, "Tenant identity is derived from the authenticated session.") };
    const unsupported = Object.keys(record).filter((field) => !["allowed_currencies", "settlement_currency"].includes(field));
    if (unsupported.length) return { response: jsonResponse(400, `Unsupported currency settings: ${unsupported.join(", ")}`) };
    if (Object.keys(record).length === 0) return { response: jsonResponse(400, "At least one currency setting is required.") };
  }
  const base = normalizeApiBase(options.apiBaseUrl);
  const upstreamUrl = isSettlementConfig
    ? `${base}/settlements/config`
    : isEnterpriseCurrencyConfig
      ? `${base}/currencies/enterprises/${encodeURIComponent(options.path[2]!)}`
      : options.path[0] === "tax" ? `${base}/tax/merchant-profile` : `${base}/invoices/templates`;
  try {
    const upstream = await (options.fetcher ?? fetch)(upstreamUrl, {
      method: "PUT",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${options.accessToken}` },
      body: JSON.stringify(record),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return { response: new Response(upstream.body, { status: upstream.status, headers: privateHeaders(upstream.headers) }) };
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }
}

/** Checks whether an Enterprise coupon update route is allowlisted. */
export function isEnterpriseCommercePatchPath(path: readonly string[]): boolean {
  return path.length === 2 && path[0] === "coupons" && RESOURCE_ID_PATTERN.test(path[1] ?? "");
}

/** Updates an Enterprise coupon without accepting scope or tenant overrides. */
export async function forwardEnterpriseCommercePatch(options: {
  path: readonly string[];
  requestUrl: string;
  body: string;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  fetcher?: EnterpriseCommerceProxyFetcher;
}): Promise<EnterpriseCommerceMutationResult> {
  if (!isEnterpriseCommercePatchPath(options.path)) return { response: jsonResponse(404, "Commerce resource not found.") };
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  if (!options.apiBaseUrl?.trim()) return { response: jsonResponse(503, "Commerce API is not configured.") };
  if (new URL(options.requestUrl).search) return { response: jsonResponse(400, "Coupon updates do not accept query parameters.") };

  let record: Record<string, unknown>;
  try {
    const parsed: unknown = options.body.trim() ? JSON.parse(options.body) : {};
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    record = parsed as Record<string, unknown>;
  } catch {
    return { response: jsonResponse(400, "Invalid JSON request body.") };
  }
  if ("tenant_id" in record || "tenant_ids" in record || "scope" in record) {
    return { response: jsonResponse(400, "Coupon scope is derived from the authenticated Enterprise session.") };
  }
  const unsupported = Object.keys(record).filter((field) => !COUPON_MUTATION_FIELDS.has(field));
  if (unsupported.length) return { response: jsonResponse(400, `Unsupported coupon fields: ${unsupported.join(", ")}`) };
  if (Object.keys(record).length === 0) return { response: jsonResponse(400, "At least one coupon field must be provided.") };

  const base = normalizeApiBase(options.apiBaseUrl);
  try {
    const upstream = await (options.fetcher ?? fetch)(`${base}/coupons/${encodeURIComponent(options.path[1]!)}`, {
      method: "PATCH",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${options.accessToken}` },
      body: JSON.stringify(record),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return { response: new Response(upstream.body, { status: upstream.status, headers: privateHeaders(upstream.headers) }) };
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }
}

/** Checks the Enterprise Commerce POST mutation paths exposed by the BFF. */
export function isEnterpriseCommercePostPath(path: readonly string[]): boolean {
  return (path.length === 2 && path[0] === "invoices" && path[1] === "generate")
    || (path.length === 3 && path[0] === "invoices" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && ["email", "debit-notes"].includes(path[2] ?? ""))
    || (path.length === 3 && path[0] === "refunds" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && ["decision", "retry"].includes(path[2] ?? ""))
    || (path.length === 1 && path[0] === "payments")
    || (path.length === 3 && path[0] === "payments" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && path[2] === "verify")
    || (path.length === 3 && path[0] === "payments" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && path[2] === "cancel")
    || (path.length === 1 && path[0] === "coupons")
    || (path.length === 3 && path[0] === "billing" && path[1] === "gateway-connections" && path[2] === "stripe")
    || (path.length === 4 && path[0] === "billing" && path[1] === "gateway-connections" && path[2] === "stripe" && path[3] === "refresh")
    || (path.length === 4 && path[0] === "billing" && path[1] === "agreements" && RESOURCE_ID_PATTERN.test(path[2] ?? "") && path[3] === "sign")
    || (path.length === 4 && path[0] === "billing" && path[1] === "subscriptions" && RESOURCE_ID_PATTERN.test(path[2] ?? "") && path[3] === "cancel")
    || (path.length === 3 && path[0] === "subscription-cycles" && RESOURCE_ID_PATTERN.test(path[1] ?? "") && path[2] === "complete")
    || (path.length === 2 && path[0] === "billing" && path[1] === "plans");
}

/**
 * Forwards an allowlisted Enterprise Commerce POST mutation through the authenticated Enterprise session.
 */
export async function forwardEnterpriseCommercePost(options: {
  path: readonly string[];
  requestUrl: string;
  body: string;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  fetcher?: EnterpriseCommerceProxyFetcher;
}): Promise<EnterpriseCommerceMutationResult> {
  if (options.path.length === 3 && options.path[0] === "refunds" && options.path[2] === "complete-manual") return { response: jsonResponse(403, "This action is restricted to Super Admins.") };
  if (options.path.length === 3 && options.path[0] === "payments" && ["review", "resolve"].includes(options.path[2] ?? "")) return { response: jsonResponse(403, "This action is restricted to Super Admins.") };
  if (!isEnterpriseCommercePostPath(options.path)) return { response: jsonResponse(404, "Commerce resource not found.") };
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  if (!options.apiBaseUrl?.trim()) return { response: jsonResponse(503, "Commerce API is not configured.") };

  const isBillingGatewayConnection =
    (options.path.length === 3 && options.path[0] === "billing" && options.path[1] === "gateway-connections" && options.path[2] === "stripe")
    || (options.path.length === 4 && options.path[0] === "billing" && options.path[1] === "gateway-connections" && options.path[2] === "stripe" && options.path[3] === "refresh");
  const isBillingAgreementSign = options.path.length === 4 && options.path[0] === "billing" && options.path[1] === "agreements" && options.path[3] === "sign";
  const isBillingSubscriptionCancel = options.path.length === 4 && options.path[0] === "billing" && options.path[1] === "subscriptions" && options.path[3] === "cancel";
  const isSubscriptionCycleComplete = options.path.length === 3 && options.path[0] === "subscription-cycles" && options.path[2] === "complete";
  const isBillingPlanCreate = options.path.length === 2 && options.path[0] === "billing" && options.path[1] === "plans";
  const isCouponCreate = options.path.length === 1 && options.path[0] === "coupons";
  const isInvoiceMutation = options.path[0] === "invoices";
  const isRefundMutation = options.path.length === 3 && options.path[0] === "refunds";
  let billingPlanBody: Record<string, unknown> | null = null;
  if (isInvoiceMutation) {
    const request = new URL(options.requestUrl);
    if (request.search) return { response: jsonResponse(400, "Invoice mutations do not accept query parameters.") };
    let record: Record<string, unknown>;
    try {
      const parsed: unknown = options.body.trim() ? JSON.parse(options.body) : {};
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      record = parsed as Record<string, unknown>;
    } catch {
      return { response: jsonResponse(400, "Invalid JSON request body.") };
    }
    const allowedFields = options.path[1] === "generate"
      ? new Set(["payment_id"])
      : new Set(["subtotal", "tax_amount", "reason"]);
    const unsupportedFields = Object.keys(record).filter((field) => !allowedFields.has(field));
    if (unsupportedFields.length) {
      return { response: jsonResponse(400, "Invoice mutation contains unsupported fields.") };
    }
    if (options.path[1] === "generate" && (typeof record.payment_id !== "string" || !RESOURCE_ID_PATTERN.test(record.payment_id))) {
      return { response: jsonResponse(400, "A valid payment_id is required.") };
    }
  }
  if (isRefundMutation) {
    const request = new URL(options.requestUrl);
    if (request.search) {
      return { response: jsonResponse(400, "Refund mutations do not accept query parameters.") };
    }
    let record: Record<string, unknown>;
    try {
      const parsed: unknown = options.body.trim() ? JSON.parse(options.body) : {};
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      record = parsed as Record<string, unknown>;
    } catch {
      return { response: jsonResponse(400, "Invalid JSON request body.") };
    }
    if ("tenant_id" in record) {
      return { response: jsonResponse(400, "Tenant identity is derived from the authenticated session.") };
    }
  }
  if (isCouponCreate) {
    const request = new URL(options.requestUrl);
    if (request.search) return { response: jsonResponse(400, "Coupon creation does not accept query parameters.") };
    let record: Record<string, unknown>;
    try {
      const parsed: unknown = options.body.trim() ? JSON.parse(options.body) : {};
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      record = parsed as Record<string, unknown>;
    } catch {
      return { response: jsonResponse(400, "Invalid JSON request body.") };
    }
    if ("tenant_id" in record || "tenant_ids" in record || "scope" in record) {
      return { response: jsonResponse(400, "Coupon scope is derived from the authenticated Enterprise session.") };
    }
    const unsupported = Object.keys(record).filter((field) => !COUPON_MUTATION_FIELDS.has(field));
    if (unsupported.length) return { response: jsonResponse(400, `Unsupported coupon fields: ${unsupported.join(", ")}`) };
  }
  if (isBillingGatewayConnection || isBillingAgreementSign || isBillingSubscriptionCancel || isSubscriptionCycleComplete || isBillingPlanCreate) {
    const request = new URL(options.requestUrl);
    if (request.searchParams.has("tenant_id") || [...request.searchParams.keys()].length > 0) {
      return { response: jsonResponse(400, "Tenant selection and unsupported query parameters are not supported.") };
    }
    let record: Record<string, unknown>;
    try {
      const parsed: unknown = options.body.trim() ? JSON.parse(options.body) : {};
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      record = parsed as Record<string, unknown>;
    } catch {
      return { response: jsonResponse(400, "Invalid JSON request body.") };
    }
    if ("tenant_id" in record) {
      return { response: jsonResponse(400, "Tenant identity is derived from the authenticated session.") };
    }
    if (isBillingAgreementSign) {
      const allowedFields = new Set(["content_hash", "signer_name", "accept_terms"]);
      const unsupportedFields = Object.keys(record).filter((field) => !allowedFields.has(field));
      if (unsupportedFields.length) {
        return { response: jsonResponse(400, `Unsupported agreement-sign fields: ${unsupportedFields.join(", ")}`) };
      }
      if (typeof record.content_hash !== "string" || !/^[a-f0-9]{64}$/.test(record.content_hash)) {
        return { response: jsonResponse(400, "A valid agreement content_hash is required.") };
      }
      if (typeof record.signer_name !== "string" || record.signer_name.trim().length < 2 || record.signer_name.trim().length > 200) {
        return { response: jsonResponse(400, "Signer name must be between 2 and 200 characters.") };
      }
      if (record.accept_terms !== true) {
        return { response: jsonResponse(400, "Agreement acceptance is required.") };
      }
    }
    if (isBillingSubscriptionCancel) {
      const unsupportedFields = Object.keys(record).filter((field) => field !== "at_period_end");
      if (unsupportedFields.length) {
        return { response: jsonResponse(400, `Unsupported subscription-cancel fields: ${unsupportedFields.join(", ")}`) };
      }
      if (typeof record.at_period_end !== "boolean") {
        return { response: jsonResponse(400, "at_period_end must be a boolean.") };
      }
    }
    if (isSubscriptionCycleComplete && Object.keys(record).length) {
      return { response: jsonResponse(400, "Service-cycle completion does not accept a request body.") };
    }
    if (isBillingPlanCreate) {
      const allowedFields = new Set(["name", "kind", "item_reference", "amount", "currency", "interval", "interval_count"]);
      const unsupportedFields = Object.keys(record).filter((field) => !allowedFields.has(field));
      if (unsupportedFields.length) {
        return { response: jsonResponse(400, `Unsupported plan fields: ${unsupportedFields.join(", ")}`) };
      }
      if (record.kind !== "product" && record.kind !== "service") {
        return { response: jsonResponse(400, "Plan kind must be product or service.") };
      }
      if (record.interval !== "day" && record.interval !== "week" && record.interval !== "month" && record.interval !== "year") {
        return { response: jsonResponse(400, "Plan interval is invalid.") };
      }
      billingPlanBody = record;
    }
  }

  const base = normalizeApiBase(options.apiBaseUrl);
  const upstreamUrl = buildPostUrl(base, options.path);
  let upstreamBody = options.body || "{}";
  if (billingPlanBody) {
    upstreamBody = JSON.stringify(billingPlanBody);
  }
  try {
    const upstream = await (options.fetcher ?? fetch)(upstreamUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${options.accessToken}` },
      body: upstreamBody,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return { response: new Response(upstream.body, { status: upstream.status, headers: privateHeaders(upstream.headers) }) };
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }
}

function normalizeApiBase(apiBaseUrl: string): string {
  const base = apiBaseUrl.replace(/\/+$/, "");
  return /\/api\/v1$/i.test(base) ? base : `${base}/api/v1`;
}

function buildPostUrl(base: string, path: readonly string[]): string {
  if (path[0] === "invoices" && path[1] === "generate") return `${base}/invoices/generate`;
  if (path[0] === "invoices" && path[2] === "debit-notes") return `${base}/invoices/${path[1]}/debit-notes`;
  if (path[0] === "invoices") return `${base}/invoices/${path[1]}/email`;
  if (path[0] === "payments" && path.length === 1) return `${base}/payments`;
  if (path[0] === "payments" && path[2] === "verify") return `${base}/payments/${path[1]}/verify`;
  if (path[0] === "payments" && path[2] === "cancel") return `${base}/payments/${path[1]}/cancel`;
  if (path[0] === "payments") return `${base}/payments/${path[1]}/review`;
  if (path[0] === "coupons") return `${base}/coupons`;
  if (path[0] === "billing" && path[1] === "gateway-connections" && path[2] === "stripe" && path.length === 3) {
    return `${base}/billing/gateway-connections/stripe`;
  }
  if (path[0] === "billing" && path[1] === "gateway-connections" && path[2] === "stripe" && path[3] === "refresh") {
    return `${base}/billing/gateway-connections/stripe/refresh`;
  }
  if (path[0] === "billing" && path[1] === "agreements" && path[3] === "sign") {
    return `${base}/billing/agreements/${path[2]}/sign`;
  }
  if (path[0] === "billing" && path[1] === "subscriptions" && path[3] === "cancel") {
    return `${base}/billing/subscriptions/${path[2]}/cancel`;
  }
  if (path[0] === "subscription-cycles" && path[2] === "complete") {
    return `${base}/subscription-cycles/${path[1]}/complete`;
  }
  if (path[0] === "billing" && path[1] === "plans") return `${base}/billing/plans`;
  return `${base}/refunds/${path[1]}/${path[2]}`;
}

function privateHeaders(headers: Headers): Headers {
  const result = new Headers({ "Cache-Control": "private, no-store" });
  for (const name of ["content-type", "content-language", "retry-after", "x-request-id"] as const) {
    const value = headers.get(name);
    if (value) result.set(name, value);
  }
  return result;
}

/** Checks whether an Enterprise plan retirement request is allowlisted. */
export function isEnterpriseCommerceDeletePath(path: readonly string[]): boolean {
  return (path.length === 3
    && path[0] === "billing"
    && path[1] === "plans"
    && RESOURCE_ID_PATTERN.test(path[2] ?? ""))
    || (path.length === 2 && path[0] === "coupons" && RESOURCE_ID_PATTERN.test(path[1] ?? ""));
}

/**
 * Deletes an Enterprise coupon or retires a billing plan through the authenticated session.
 */
export async function forwardEnterpriseCommerceDelete(options: {
  path: readonly string[];
  requestUrl: string;
  accessToken: string | undefined;
  apiBaseUrl: string | undefined;
  fetcher?: EnterpriseCommerceProxyFetcher;
}): Promise<EnterpriseCommerceMutationResult> {
  if (!isEnterpriseCommerceDeletePath(options.path)) return { response: jsonResponse(404, "Commerce resource not found.") };
  if (!options.accessToken) return { response: jsonResponse(401, "Not authenticated.") };
  if (!options.apiBaseUrl?.trim()) return { response: jsonResponse(503, "Commerce API is not configured.") };
  const request = new URL(options.requestUrl);
  if (request.search || request.searchParams.has("tenant_id")) {
    return { response: jsonResponse(400, "Tenant selection and query parameters are not supported.") };
  }
  const base = normalizeApiBase(options.apiBaseUrl);
  try {
    const upstreamUrl = options.path[0] === "coupons"
      ? `${base}/coupons/${encodeURIComponent(options.path[1]!)}`
      : `${base}/billing/plans/${encodeURIComponent(options.path[2]!)}`;
    const upstream = await (options.fetcher ?? fetch)(upstreamUrl, {
      method: "DELETE",
      headers: { Accept: "application/json", Authorization: `Bearer ${options.accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return { response: new Response(upstream.body, { status: upstream.status, headers: privateHeaders(upstream.headers) }) };
  } catch {
    return { response: jsonResponse(502, "Commerce service is temporarily unavailable.") };
  }
}

export function jsonResponse(status: number, detail: string): Response {
  return Response.json({ detail }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function enterprisePaymentMethodNotAllowed(): Response {
  return jsonResponse(405, "Method not allowed.");
}
