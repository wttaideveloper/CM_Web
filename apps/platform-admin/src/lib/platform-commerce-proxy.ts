import {
  isPlatformWiseCommerceMutationPath,
  isPlatformWiseCommerceMutationPathForMethod,
  isPlatformWiseCommerceReadPath,
  isWiseFinancePath,
  isWiseSweepListPath,
  isValidWiseQuery,
  validateWiseMutationRequest,
} from "./platform-wise-proxy";

export type PlatformCommerceProxyRequest = {
  upstreamUrl: string;
  init: Pick<RequestInit, "headers" | "method">;
};

const COUPON_LIST_QUERY_KEYS = new Set(["search", "scope", "state", "page", "page_size"]);
const COUPON_REDEMPTION_QUERY_KEYS = new Set(["page", "page_size"]);
const COUPON_STATES = new Set(["active", "inactive", "scheduled", "expired", "used_up"]);
const FINANCE_COMMISSION_LIST_QUERY_KEYS = new Set(["enterprise_id", "offset", "limit"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Returns whether a path belongs to the Platform Commerce mutation surface. */
export function isPlatformCommerceMutationPath(path: readonly string[]): boolean {
  if (!path.every((segment) => Boolean(segment))) return false;
  if (isWiseFinancePath(path)) return isPlatformWiseCommerceMutationPath(path);
  if (path[0] === "currencies") {
    return path.length === 1
      || (path.length === 2 && path[1] === "rates")
      || (path.length === 2 && (path[1] === "base" || path[1] === "rate-provider"))
      || (path.length === 3 && path[1] === "enterprises" && isUuid(path[2]))
      || (path.length === 2 && isUuid(path[1]))
      || (path.length === 2 && /^[A-Z]{3}$/i.test(path[1]))
      || (path.length === 3 && path[1] === "rates" && (path[2] === "refresh" || path[2] === "history"));
  }
  if (path.length === 3 && path[0] === "payments" && path[1] === "gateway" && path[2] === "health-check") return true;
  if (path.length === 2 && path[0] === "settlements" && path[1] === "config") return true;
  if (path.length === 2 && path[0] === "settlements" && path[1] === "run") return true;
  if (path.length === 2 && path[0] === "tax" && path[1] === "provider-config") return true;
  if (path.length === 2 && path[0] === "finance" && path[1] === "service-fee-policy") return true;
  if (isPlatformCommissionItemPath(path)) return true;
  if (path.length === 3 && path[0] === "tax" && path[1] === "provider-config" && path[2] === "test") return true;
  if (path.length === 3 && path[0] === "tax" && path[1] === "provider-config" && path[2] === "verify-codes") return true;
  if (path.length === 2 && path[0] === "tax" && path[1] === "rules") return true;
  if (path.length === 3 && path[0] === "tax" && path[1] === "rules" && isUuid(path[2])) return true;
  if (path.length === 3 && path[0] === "tax" && path[1] === "exemptions" && isUuid(path[2])) return true;
  if (path.length === 3 && path[0] === "settlements" && isUuid(path[1]) && ["pay", "fail", "cancel", "transfer"].includes(path[2])) return true;
  if (path.length === 3 && path[0] === "invoices" && isUuid(path[1]) && path[2] === "email") return true;
  if (path.length === 2 && path[0] === "invoices" && path[1] === "generate") return true;
  if (path.length === 2 && path[0] === "invoices" && path[1] === "templates") return true;
  if (path[0] === "coupons") {
    return path.length === 1
      || (path.length === 2 && isUuid(path[1] ?? ""));
  }
  if (path.length === 3 && path[0] === "refunds" && isUuid(path[1]) && ["decision", "retry", "complete-manual"].includes(path[2])) return true;
  if (path.length === 3 && path[0] === "payments" && isPaymentUuid(path[1]) && path[2] === "resolve") return true;
  if (path.length === 3 && path[0] === "payments" && isPaymentUuid(path[1]) && path[2] === "cancel") return true;
  if (path.length === 2 && path[0] === "billing" && path[1] === "policy") return true;
  if (path.length === 3 && path[0] === "billing" && path[1] === "gateway-connections" && path[2] === "stripe") return true;
  if (path.length === 4 && path[0] === "billing" && path[1] === "gateway-connections" && path[2] === "stripe" && path[3] === "refresh") return true;
  if (path.length === 2 && path[0] === "billing" && path[1] === "agreements") return true;
  if (path.length === 3 && path[0] === "billing" && path[1] === "agreements" && isUuid(path[2])) return true;
  if (path.length === 4 && path[0] === "billing" && path[1] === "agreements" && isUuid(path[2]) && (path[3] === "issue" || path[3] === "withdraw")) return true;
  if (path.length === 4 && path[0] === "billing" && path[1] === "payments" && isUuid(path[2]) && (path[3] === "evidence" || path[3] === "verify-clearing")) return true;
  if (path.length === 4 && path[0] === "billing" && path[1] === "payout-attempts" && isUuid(path[2]) && (path[3] === "reconcile" || path[3] === "retry")) return true;
  if (path.length === 4 && path[0] === "billing" && path[1] === "settlements" && isUuid(path[2]) && path[3] === "transfer") return true;
  if (path.length === 2 && path[0] === "billing" && path[1] === "plans") return true;
  if (path.length === 3 && path[0] === "billing" && path[1] === "plans" && isUuid(path[2])) return true;
  if (path.length === 4 && path[0] === "billing" && path[1] === "subscriptions" && isUuid(path[2]) && path[3] === "cancel") return true;
  if (path.length === 3 && path[0] === "subscription-cycles" && isUuid(path[1]) && path[2] === "complete") return true;
  if (path.length === 3 && path[0] === "invoices" && isUuid(path[1]) && path[2] === "debit-notes") return true;
  return false;
}

/** Returns whether a path is the platform Commerce upload endpoint. */
export function isPlatformCommerceUploadPath(path: readonly string[]): boolean {
  return path.length === 1 && path[0] === "uploads";
}

/** Returns whether a path points to a generated invoice-logo upload object. */
export function isPlatformInvoiceLogoPath(path: readonly string[]): boolean {
  return path.length === 3
    && path[0] === "uploads"
    && path[1] === "invoice-logos"
    && /^[a-f0-9]{32}(?:\.[a-z0-9]{1,10})?$/i.test(path[2] ?? "");
}

/**
 * Returns whether a Platform Commerce mutation path is allowed for the given HTTP method.
 */
export function isPlatformCommerceMutationPathForMethod(
  path: readonly string[],
  method: "POST" | "PUT" | "PATCH" | "DELETE",
): boolean {
  if (!isPlatformCommerceMutationPath(path)) return false;
  if (isWiseFinancePath(path)) return isPlatformWiseCommerceMutationPathForMethod(path, method);
  if (method === "DELETE") {
    return (path.length === 3 && path[0] === "tax" && path[1] === "rules" && isUuid(path[2] ?? ""))
      || (path.length === 3 && path[0] === "billing" && path[1] === "plans" && isUuid(path[2] ?? ""))
      || (path.length === 2 && path[0] === "coupons" && isUuid(path[1] ?? ""));
  }
  if (path[0] === "coupons") {
    if (path.length === 1) return method === "POST";
    if (path.length === 2 && isUuid(path[1] ?? "")) return method === "PATCH";
    return false;
  }
  if (path.length === 4 && path[0] === "billing" && path[1] === "subscriptions" && isUuid(path[2] ?? "") && path[3] === "cancel") return method === "POST";
  if (path.length === 3 && path[0] === "subscription-cycles" && isUuid(path[1] ?? "") && path[2] === "complete") return method === "POST";
  if (path.length === 3 && path[0] === "tax" && path[1] === "provider-config" && path[2] === "verify-codes") return method === "POST";
  if (path.length === 3 && path[0] === "payments" && isPaymentUuid(path[1]) && path[2] === "cancel") return method === "POST";
  if (path.length === 2 && path[0] === "billing" && path[1] === "policy") return method === "PUT";
  if (path[0] === "billing" && path[1] === "gateway-connections") {
    if (path.length === 3 && path[2] === "stripe") return method === "POST";
    if (path.length === 4 && path[2] === "stripe" && path[3] === "refresh") return method === "POST";
    return false;
  }
  if (path.length === 2 && path[0] === "finance" && path[1] === "service-fee-policy") return method === "PUT";
  if (isPlatformCommissionItemPath(path)) return method === "PUT";
  if (path[0] === "billing" && path[1] === "agreements") {
    if (path.length === 2) return method === "POST";
    if (path.length === 3 && isUuid(path[2] ?? "")) return method === "PUT";
    if (path.length === 4 && isUuid(path[2] ?? "")) {
      return method === "POST" && (path[3] === "issue" || path[3] === "withdraw");
    }
    return false;
  }
  if (path[0] === "billing" && path[1] === "plans") {
    if (path.length === 2) return method === "POST";
    return false;
  }
  if (path.length === 3 && path[0] === "refunds" && isUuid(path[1] ?? "")
    && ["decision", "retry", "complete-manual"].includes(path[2] ?? "")) {
    return method === "POST";
  }
  if (path[0] === "invoices" && path.length === 3 && isUuid(path[1] ?? "") && path[2] === "debit-notes") {
    return method === "POST";
  }
  if (path[0] === "invoices" && path.length === 2 && path[1] === "generate") return method === "POST";
  if (path[0] === "billing" && path[1] === "payments" && path.length === 4 && isUuid(path[2] ?? "")) {
    if (path[3] === "evidence") return method === "PUT";
    if (path[3] === "verify-clearing") return method === "POST";
    return false;
  }
  if (path[0] === "billing" && path[1] === "payout-attempts" && path.length === 4 && isUuid(path[2] ?? "")) {
    return method === "POST" && (path[3] === "reconcile" || path[3] === "retry");
  }
  if (path[0] === "billing" && path[1] === "settlements" && path.length === 4 && isUuid(path[2] ?? "") && path[3] === "transfer") {
    return method === "POST";
  }
  if (path[0] === "currencies") {
    if (method === "PATCH") return path.length === 2 && (/^[A-Z]{3}$/i.test(path[1] ?? "") || isUuid(path[1] ?? ""));
    if (method === "PUT") return (path.length === 2 && ["base", "rate-provider"].includes(path[1] ?? ""))
      || (path.length === 3 && path[1] === "enterprises" && isUuid(path[2] ?? ""));
    if (method === "POST") return path.length === 1
      || (path.length === 2 && path[1] === "rates")
      || (path.length === 3 && path[1] === "rates" && path[2] === "refresh");
    return false;
  }
  if (path.length === 3 && path[0] === "tax" && path[1] === "exemptions" && isUuid(path[2] ?? "")) return method === "PATCH";
  if (path.length === 3 && path[0] === "payments" && isPaymentUuid(path[1]) && path[2] === "resolve") return method === "POST";
  if (method === "POST") {
    if (path[0] === "settlements") return path.length === 2 && path[1] === "run"
      || (path.length === 3 && isUuid(path[1] ?? "") && ["pay", "fail", "cancel", "transfer"].includes(path[2] ?? ""));
  }
  return method === "POST" || method === "PUT";
}

/** Returns whether a path is a settlement CSV export (non-JSON response). */
export function isPlatformSettlementExportPath(path: readonly string[]): boolean {
  return path.length === 3 && path[0] === "settlements" && isUuid(path[1]) && path[2] === "export";
}

/** Returns whether a path belongs to the read-only Commerce surface exposed by Platform Admin. */
export function isPlatformCommerceReadPath(path: readonly string[]): boolean {
  if (!path.every((segment) => Boolean(segment))) return false;
  if (isWiseFinancePath(path)) return isPlatformWiseCommerceReadPath(path);
  if (path[0] === "tax") {
    return (path.length === 2 && (path[1] === "rules" || path[1] === "history" || path[1] === "exemptions" || path[1] === "reports" || path[1] === "provider-config" || path[1] === "provider-logs" || path[1] === "classes" || path[1] === "merchant-profile"))
      || (path.length === 3 && path[1] === "provider-config" && path[2] === "test")
      || (path.length === 3 && path[1] === "exemptions" && isUuid(path[2]))
      || (path.length === 4 && path[1] === "rules" && isUuid(path[2]) && path[3] === "versions");
  }
  if (path[0] === "uploads") return isPlatformInvoiceLogoPath(path);
  if (path[0] === "coupons") {
    return path.length === 1
      || (path.length === 2 && isUuid(path[1] ?? ""))
      || (path.length === 3 && isUuid(path[1] ?? "") && path[2] === "redemptions");
  }
  if (path[0] === "payment-reports") return path.length === 2 && ["overview", "payments", "refunds", "settlements", "currency", "exchange-rates", "reconciliation"].includes(path[1]);
  if (path[0] === "finance") return (path.length === 2 && ["gateway-status", "audit", "reconciliation", "export"].includes(path[1]))
    || (path.length === 2 && path[1] === "service-fee-policy")
    || (path.length === 3 && (path[1] === "products" || path[1] === "services") && path[2] === "commission")
    || isPlatformCommissionItemPath(path)
    || (path.length === 3 && path[1] === "reconciliation" && isUuid(path[2]));
  if (path[0] === "settlements") {
    return path.length === 1
      || (path.length === 2 && (path[1] === "config" || isUuid(path[1])))
      || (path.length === 3 && isUuid(path[1]) && (path[2] === "verify" || path[2] === "export"));
  }
  if (path[0] === "refunds") return path.length === 1 || (path.length === 2 && isUuid(path[1]));
  if (path[0] === "invoices") {
    return path.length === 1
      || (path.length === 2 && (path[1] === "templates" || isUuid(path[1])))
      || (path.length === 3 && isUuid(path[1]) && path[2] === "download");
  }
  if (path[0] === "currencies") {
    return path.length === 1
      || (path.length === 2 && (path[1] === "base" || path[1] === "rates"))
      || (path.length === 2 && path[1] === "rate-provider")
      || (path.length === 3 && path[1] === "enterprises" && isUuid(path[2]))
      || (path.length === 3 && path[1] === "admin" && path[2] === "all")
      || (path.length === 3 && path[1] === "rates" && path[2] === "history");
  }
  if (path[0] === "billing") {
    if (path.length === 2 && (path[1] === "policy" || path[1] === "agreements" || path[1] === "payout-attempts")) return true;
    if (path.length === 2 && (path[1] === "plans" || path[1] === "subscriptions")) return true;
    if (path.length === 3 && path[1] === "subscriptions" && isUuid(path[2])) return true;
    if (path.length === 4 && path[1] === "subscriptions" && isUuid(path[2]) && path[3] === "history") return true;
    if (path.length === 3 && path[1] === "agreements" && isUuid(path[2])) return true;
    if (path.length === 4 && path[1] === "agreements" && isUuid(path[2]) && path[3] === "pdf") return true;
    if (path.length === 4 && path[1] === "payments" && isUuid(path[2]) && path[3] === "eligibility") return true;
    return false;
  }
  if (path.length === 3 && path[0] === "payments" && path[1] === "gateway" && path[2] === "health-check") return true;
  return path[0] === "payments"
    && (path.length === 1
      || (path.length === 2 && isPaymentUuid(path[1]))
      || (path.length === 3 && isPaymentUuid(path[1]) && path[2] === "transactions"));
}

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function isPaymentUuid(value: string | undefined): boolean {
  return value !== undefined && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

/** Builds the upstream request while leaving bearer-token attachment to the server auth bridge. */
export function buildPlatformCommerceProxyRequest(
  path: readonly string[],
  requestUrl: string,
  chatApiBaseUrl: string,
): PlatformCommerceProxyRequest {
  if (!isPlatformCommerceReadPath(path)) throw new Error("Commerce resource not found.");
  validateCouponQuery(path, requestUrl);
  if (!isValidWiseQuery(path, requestUrl)) throw new Error("Invalid Wise query parameters.");
  validateCommissionQuery(path, requestUrl);
  const normalizedBaseUrl = chatApiBaseUrl.replace(/\/+$/, "");
  const apiV1Base = /\/api\/v1\/?$/.test(normalizedBaseUrl) ? normalizedBaseUrl : `${normalizedBaseUrl}/api/v1`;
  const upstream = new URL(`${apiV1Base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`);
  upstream.search = new URL(requestUrl).search;
  const isInvoiceDownload = path[0] === "invoices" && path.length === 3 && path[2] === "download";
  const isAgreementDownload = path[0] === "billing" && path[1] === "agreements" && path.length === 4 && path[3] === "pdf";
  const isCsvExport = isPlatformSettlementExportPath(path) || (isWiseSweepListPath(path) && new URL(requestUrl).searchParams.get("format") === "csv");
  return {
    upstreamUrl: upstream.toString(),
    init: {
      method: "GET",
      headers: {
        Accept: isInvoiceDownload || isAgreementDownload ? "application/pdf" : isCsvExport ? "text/csv" : isPlatformInvoiceLogoPath(path) ? "image/*" : "application/json",
      },
    },
  };
}

function validateCouponQuery(path: readonly string[], requestUrl: string): void {
  if (path[0] !== "coupons") return;
  const searchParams = new URL(requestUrl).searchParams;
  const allowedKeys = path.length === 1
    ? COUPON_LIST_QUERY_KEYS
    : path.length === 3
      ? COUPON_REDEMPTION_QUERY_KEYS
      : new Set<string>();
  const entries = [...searchParams.entries()];
  if (entries.some(([key]) => !allowedKeys.has(key))) throw new Error("Unsupported coupon query parameter.");
  for (const key of new Set(entries.map(([name]) => name))) {
    if (searchParams.getAll(key).length !== 1) throw new Error("Duplicate coupon query parameter.");
  }
  for (const key of ["page", "page_size"]) {
    const value = searchParams.get(key);
    if (value !== null && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > (key === "page_size" ? 100 : Number.MAX_SAFE_INTEGER))) {
      throw new Error("Invalid coupon pagination parameter.");
    }
  }
  const search = searchParams.get("search");
  if (search !== null && search.length > 100) throw new Error("Coupon search is too long.");
  const scope = searchParams.get("scope");
  if (scope !== null && scope !== "platform" && scope !== "enterprise") throw new Error("Invalid coupon scope.");
  const state = searchParams.get("state");
  if (state !== null && !COUPON_STATES.has(state)) throw new Error("Invalid coupon state.");
}

/** Builds the upstream request for a Platform Admin Commerce mutation. */
export function buildPlatformCommerceMutationRequest(
  path: readonly string[],
  requestUrl: string,
  chatApiBaseUrl: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  idempotencyKey?: string,
): PlatformCommerceProxyRequest {
  if (!isPlatformCommerceMutationPath(path)) throw new Error("Commerce resource not found.");
  validateWiseMutationRequest(path, requestUrl, method, idempotencyKey);
  validateCommissionQuery(path, requestUrl);
  const normalizedBaseUrl = chatApiBaseUrl.replace(/\/+$/, "");
  const apiV1Base = /\/api\/v1\/?$/.test(normalizedBaseUrl) ? normalizedBaseUrl : `${normalizedBaseUrl}/api/v1`;
  const upstream = new URL(`${apiV1Base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`);
  upstream.search = new URL(requestUrl).search;
  return {
    upstreamUrl: upstream.toString(),
    init: {
      method,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
    },
  };
}

function isPlatformCommissionItemPath(path: readonly string[]): boolean {
  return path.length === 4
    && path[0] === "finance"
    && (path[1] === "products" || path[1] === "services")
    && isUuid(path[2] ?? "")
    && path[3] === "commission";
}

function validateCommissionQuery(path: readonly string[], requestUrl: string): void {
  if (path[0] !== "finance") return;
  const searchParams = new URL(requestUrl).searchParams;
  if (path.length === 2 && path[1] === "service-fee-policy") {
    if ([...searchParams.keys()].length > 0) throw new Error("Service-fee policy does not accept query parameters.");
    return;
  }
  if (isPlatformCommissionItemPath(path)) {
    if ([...searchParams.keys()].length > 0) throw new Error("Commission detail does not accept query parameters.");
    return;
  }
  if (path.length !== 3 || !["products", "services"].includes(path[1] ?? "") || path[2] !== "commission") return;
  const entries = [...searchParams.entries()];
  if (entries.some(([key]) => !FINANCE_COMMISSION_LIST_QUERY_KEYS.has(key))) {
    throw new Error("Unsupported commission query parameter.");
  }
  for (const key of new Set(entries.map(([name]) => name))) {
    if (searchParams.getAll(key).length !== 1) throw new Error("Duplicate commission query parameter.");
  }
  const enterpriseId = searchParams.get("enterprise_id");
  if (enterpriseId !== null && !isUuid(enterpriseId)) throw new Error("Invalid enterprise_id.");
  for (const key of ["offset", "limit"]) {
    const value = searchParams.get(key);
    if (value !== null && (!/^\d+$/.test(value) || Number(value) < (key === "limit" ? 1 : 0) || Number(value) > (key === "limit" ? 100 : Number.MAX_SAFE_INTEGER))) {
      throw new Error(`Invalid commission ${key}.`);
    }
  }
}

/** Builds the upstream request for a Platform Admin Commerce file upload. */
export function buildPlatformCommerceUploadRequest(chatApiBaseUrl: string): PlatformCommerceProxyRequest {
  const normalizedBaseUrl = chatApiBaseUrl.replace(/\/+$/, "");
  const apiV1Base = /\/api\/v1\/?$/.test(normalizedBaseUrl) ? normalizedBaseUrl : `${normalizedBaseUrl}/api/v1`;
  return {
    upstreamUrl: `${apiV1Base}/uploads/`,
    init: { method: "POST", headers: { Accept: "application/json" } },
  };
}

/** @deprecated Use the Commerce-wide helper for new read-only endpoints. */
export const isPlatformPaymentReadPath = isPlatformCommerceReadPath;

/** @deprecated Use the Commerce-wide helper for new read-only endpoints. */
export const buildPlatformPaymentProxyRequest = buildPlatformCommerceProxyRequest;
