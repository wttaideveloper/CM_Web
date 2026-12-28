import { NextRequest, NextResponse } from "next/server";
import {
  firstConfiguredUpstream,
  toApiV1Base,
} from "@ihp/shared/upstream-config";
import { readRequestBodyBounded } from "../../../../lib/bounded-request-body";
import { buyerGeoVaryValue, forwardBuyerGeoHeaders } from "../../../../lib/buyer-geo-headers";

const BACKEND_BASE_URL = firstConfiguredUpstream(process.env, [
  "BACKEND_API_URL",
  "CHAT_API_BASE_URL",
  "NEXT_PUBLIC_API_BASE_URL",
]);

const PAYMENT_ID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const PAYMENT_ROUTES: Array<{ method: string; pattern: RegExp }> = [
  { method: "POST", pattern: /^quote$/ },
  { method: "POST", pattern: /^$/ },
  { method: "POST", pattern: new RegExp(`^${PAYMENT_ID_PATTERN}/verify$`, "i") },
  { method: "GET", pattern: new RegExp(`^${PAYMENT_ID_PATTERN}/checkout$`, "i") },
];
const MAX_PAYMENT_REQUEST_BODY_BYTES = 256 * 1024;

function requestTooLargeResponse() {
  return NextResponse.json(
    {
      detail: {
        code: "REQUEST_TOO_LARGE",
        message: "The payment request body exceeds the allowed size limit.",
      },
    },
    { status: 413, headers: { "Cache-Control": "private, no-store" } },
  );
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  if (
    path.some(
      (segment) =>
        segment === "." ||
        segment === ".." ||
        segment.includes("/") ||
        segment.includes("\\"),
    )
  ) {
    return NextResponse.json(
      { code: "FORBIDDEN_PATH", message: "Invalid path segment" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const subPath = path.join("/");
  if (
    !PAYMENT_ROUTES.some(
      (route) =>
        route.method === request.method && route.pattern.test(subPath),
    )
  ) {
    return NextResponse.json(
      { code: "FORBIDDEN_PATH", message: "Endpoint not allowed" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (request.nextUrl.searchParams.toString()) {
    return NextResponse.json(
      { code: "UNEXPECTED_QUERY_PARAMETERS", message: "Query parameters are not allowed" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      {
        code: "SERVICE_NOT_CONFIGURED",
        message: "Backend API is not configured",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const headers = new Headers();
  const accessToken = request.cookies.get("access_token")?.value;
  const authorization =
    request.headers.get("authorization") ??
    (accessToken ? `Bearer ${accessToken}` : null);
  if (!authorization) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Authentication required" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  headers.set("authorization", authorization);
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  if (request.method === "POST") {
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
  }
  const idempotencyKey = request.headers.get("Idempotency-Key");
  if (idempotencyKey && request.method === "POST" && subPath === "") {
    headers.set("Idempotency-Key", idempotencyKey);
  }
  forwardBuyerGeoHeaders(request, headers);

  let body: ArrayBuffer | undefined;
  if (request.method === "POST") {
    const boundedBody = await readRequestBodyBounded(
      request,
      MAX_PAYMENT_REQUEST_BODY_BYTES,
    );
    if (boundedBody === null) return requestTooLargeResponse();
    body = boundedBody;
  }

  let upstream: Response;
  try {
    const init: RequestInit = {
      method: request.method,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      ...(request.method === "POST" ? { body } : {}),
    };
    upstream = await fetch(
      `${toApiV1Base(BACKEND_BASE_URL)}/payments${subPath ? `/${subPath}` : ""}`,
      init,
    );
  } catch {
    return NextResponse.json(
      { code: "UPSTREAM_UNAVAILABLE", message: "The payment service is unavailable." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const responseHeaders = new Headers({
    "content-type": upstream.headers.get("content-type") ?? "application/json",
    "cache-control": "private, no-store",
    vary: buyerGeoVaryValue(),
  });
  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
