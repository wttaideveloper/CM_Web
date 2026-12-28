import { NextRequest, NextResponse } from "next/server";
import { firstConfiguredUpstream, toApiV1Base } from "@ihp/shared/upstream-config";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_VIDEO_BYTES,
} from "@ihp/products/media-limits";
import { readRequestBodyBounded } from "./bounded-request-body";
import { buyerGeoVaryValue, forwardBuyerGeoHeaders } from "./buyer-geo-headers";
import { getAllowedShellOrigins } from "./shell-origin";

const JSON_MUTATION_BODY_LIMIT_BYTES = 1024 * 1024;
const MULTIPART_OVERHEAD_LIMIT_BYTES = 1024 * 1024;
const MEDIA_MUTATION_BODY_LIMIT_BYTES =
  Math.max(MAX_PRODUCT_IMAGE_BYTES, MAX_PRODUCT_VIDEO_BYTES) +
  MULTIPART_OVERHEAD_LIMIT_BYTES;
const MUTATION_TIMEOUT_MS = 120_000;
type ProductMethod = "GET" | "POST" | "PUT";

const PRODUCT_LIST_QUERY = new Set([
  "search",
  "category",
  "tenant_id",
  "enterprise_id",
  "location_id",
  "status",
  "page",
  "page_size",
  "display_currency",
  "country",
]);
const PRODUCT_SEARCH_QUERY = new Set([
  "query",
  "tenant_id",
  "enterprise_id",
  "category",
  "city",
  "status",
  "page",
  "page_size",
  "display_currency",
  "country",
]);
const PRODUCT_DETAIL_QUERY = new Set(["display_currency", "country"]);
const PRODUCT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function responseHeaders(): Headers {
  return new Headers({
    "Cache-Control": "private, no-store",
    Vary: buyerGeoVaryValue(),
  });
}

function jsonError(
  status: number,
  code: string,
  message: string,
): NextResponse {
  const headers = responseHeaders();
  headers.set("Content-Type", "application/json");
  return NextResponse.json({ code, message }, { status, headers });
}

function mutationContentTypeIsValid(request: NextRequest, expectedType: string): boolean {
  const contentType = request.headers.get("content-type");
  if (!contentType || contentType.split(";", 1)[0]?.trim().toLowerCase() !== expectedType) {
    return false;
  }
  return expectedType !== "multipart/form-data" || /;\s*boundary=(?:"[^"]+"|[^;\s]+)/i.test(contentType);
}

async function forwardMutation(
  request: NextRequest,
  upstreamPath: string,
  expectedContentType: string,
  bodyLimitBytes: number,
): Promise<Response> {
  if (request.nextUrl.searchParams.size > 0) {
    return jsonError(400, "INVALID_QUERY", "Mutation query parameters are not allowed.");
  }

  const origin = request.headers.get("origin");
  if (!origin || !getAllowedShellOrigins().has(origin)) {
    return jsonError(403, "ORIGIN_NOT_ALLOWED", "The product request origin is not allowed.");
  }

  const accessToken = request.cookies.get("access_token")?.value;
  const authorization =
    request.headers.get("authorization") ??
    (accessToken ? `Bearer ${accessToken}` : null);
  if (!authorization) {
    return jsonError(401, "UNAUTHORIZED", "Authentication required.");
  }

  const contentType = request.headers.get("content-type");
  if (!contentType || !mutationContentTypeIsValid(request, expectedContentType)) {
    return jsonError(415, "UNSUPPORTED_MEDIA_TYPE", "The product request content type is not supported.");
  }

  const backendBase = firstConfiguredUpstream(process.env, [
    "BACKEND_API_URL",
    "CHAT_API_BASE_URL",
    "NEXT_PUBLIC_API_BASE_URL",
  ]);
  if (!backendBase) {
    return jsonError(503, "SERVICE_NOT_CONFIGURED", "Backend API is not configured.");
  }

  const body = await readRequestBodyBounded(request, bodyLimitBytes);
  if (body === null) {
    return jsonError(413, "REQUEST_TOO_LARGE", "The product request body exceeds the allowed size limit.");
  }

  const headers = new Headers({ "content-type": contentType });
  headers.set("authorization", authorization);
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  let upstream: Response;
  try {
    upstream = await fetch(`${toApiV1Base(backendBase)}/${upstreamPath}`, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(MUTATION_TIMEOUT_MS),
    });
  } catch {
    return jsonError(503, "UPSTREAM_UNAVAILABLE", "The product service is unavailable.");
  }

  const headersOut = responseHeaders();
  headersOut.set("Content-Type", upstream.headers.get("content-type") ?? "application/json");
  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: headersOut,
  });
}

function validateQuery(
  request: NextRequest,
  allowed: ReadonlySet<string>,
): NextResponse | null {
  for (const key of request.nextUrl.searchParams.keys()) {
    const values = request.nextUrl.searchParams.getAll(key);
    if (!allowed.has(key) || values.length !== 1) {
      return jsonError(400, "INVALID_QUERY", "Query parameter is not allowed or is repeated.");
    }
  }
  const currency = request.nextUrl.searchParams.get("display_currency");
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    return jsonError(400, "INVALID_QUERY", "display_currency must be a three-letter uppercase code.");
  }
  const country = request.nextUrl.searchParams.get("country");
  if (country !== null) {
    if (!/^[A-Za-z]{2}$/.test(country)) {
      return jsonError(400, "INVALID_QUERY", "country must be a two-letter ASCII code.");
    }
    request.nextUrl.searchParams.set("country", country.toUpperCase());
  }
  return null;
}

async function forwardRead(
  request: NextRequest,
  upstreamPath: string,
  allowedQuery: ReadonlySet<string>,
): Promise<Response> {
  const invalidQuery = validateQuery(request, allowedQuery);
  if (invalidQuery) return invalidQuery;

  const backendBase = firstConfiguredUpstream(process.env, [
    "BACKEND_API_URL",
    "CHAT_API_BASE_URL",
    "NEXT_PUBLIC_API_BASE_URL",
  ]);
  if (!backendBase) {
    return jsonError(503, "SERVICE_NOT_CONFIGURED", "Backend API is not configured.");
  }

  const headers = new Headers();
  const authorization =
    request.headers.get("authorization") ??
    (request.cookies.get("access_token")?.value
      ? `Bearer ${request.cookies.get("access_token")?.value}`
      : null);
  if (authorization) headers.set("authorization", authorization);
  forwardBuyerGeoHeaders(request, headers);

  let upstream: Response;
  try {
    upstream = await fetch(
      `${toApiV1Base(backendBase)}/${upstreamPath}${request.nextUrl.search}`,
      { method: "GET", headers, cache: "no-store", signal: AbortSignal.timeout(15_000) },
    );
  } catch {
    return jsonError(503, "UPSTREAM_UNAVAILABLE", "The product service is unavailable.");
  }

  const headersOut = responseHeaders();
  headersOut.set("Content-Type", upstream.headers.get("content-type") ?? "application/json");
  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: headersOut,
  });
}

/** Proxies only the product routes and HTTP methods used by the shared product service. */
export async function proxyProducts(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
  method: ProductMethod,
): Promise<Response> {
  const { path = [] } = await context.params;
  const singleSegment = path.length === 1 ? path[0] : undefined;
  if (path.some((segment) => {
    let decoded = segment;
    try {
      for (let depth = 0; depth < 2; depth += 1) {
        const next = decodeURIComponent(decoded);
        if (next === decoded) break;
        decoded = next;
      }
    } catch {
      return true;
    }
    return decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\");
  })) {
    return jsonError(403, "FORBIDDEN_PATH", "Endpoint not allowed.");
  }

  if (method === "GET" && path.length === 0) {
    return forwardRead(request, "products/", PRODUCT_LIST_QUERY);
  }
  if (method === "GET" && singleSegment && PRODUCT_ID_PATTERN.test(singleSegment)) {
    return forwardRead(
      request,
      `products/${encodeURIComponent(singleSegment)}`,
      PRODUCT_DETAIL_QUERY,
    );
  }

  if (method === "POST" && path.length === 0) {
    return forwardMutation(
      request,
      "products/",
      "application/json",
      JSON_MUTATION_BODY_LIMIT_BYTES,
    );
  }
  if (method === "POST" && singleSegment === "upload") {
    return forwardMutation(
      request,
      "products/upload",
      "multipart/form-data",
      MEDIA_MUTATION_BODY_LIMIT_BYTES,
    );
  }
  if (method === "PUT" && singleSegment && PRODUCT_ID_PATTERN.test(singleSegment)) {
    return forwardMutation(
      request,
      `products/${encodeURIComponent(singleSegment)}`,
      "application/json",
      JSON_MUTATION_BODY_LIMIT_BYTES,
    );
  }

  return jsonError(403, "FORBIDDEN_PATH", "Endpoint not allowed.");
}

/** Proxies the allowlisted product-search read endpoint. */
export function proxyProductSearch(request: NextRequest): Promise<Response> {
  return forwardRead(request, "search/products", PRODUCT_SEARCH_QUERY);
}
