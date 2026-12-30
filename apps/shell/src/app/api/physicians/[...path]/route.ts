import { NextRequest, NextResponse } from "next/server";
import {
  firstConfiguredUpstream,
  toApiV1Base,
} from "@ihp/shared/upstream-config";
import { readRequestBodyBounded } from "../../../../lib/bounded-request-body";

const BACKEND_BASE_URL = firstConfiguredUpstream(process.env, [
  "BACKEND_API_URL",
  "CHAT_API_BASE_URL",
  "NEXT_PUBLIC_API_BASE_URL",
]);

const PUBLIC_ROUTES: Array<{ method: string; pattern: RegExp }> = [
  { method: "GET", pattern: /^professions$/ },
  { method: "GET", pattern: /^countries$/ },
  { method: "GET", pattern: /^id-types$/ },
];

const AUTH_ROUTES: Array<{ method: string; pattern: RegExp }> = [
  { method: "GET", pattern: /^applications\/me$/ },
  { method: "PUT", pattern: /^applications\/me$/ },
  { method: "POST", pattern: /^applications\/me\/submit$/ },
  { method: "GET", pattern: /^consent-notice$/ },
  { method: "GET", pattern: /^applications\/me\/consents$/ },
  { method: "POST", pattern: /^applications\/me\/consents$/ },
  {
    method: "DELETE",
    pattern:
      /^applications\/me\/consents\/(ai_document_review|credential_verification|online_verification)$/,
  },
  { method: "GET", pattern: /^applications\/me\/verification-fee$/ },
  { method: "POST", pattern: /^documents$/ },
  { method: "GET", pattern: /^documents\/[^/]+\/(link|content)$/ },
  { method: "GET", pattern: /^form-configuration\/active$/ },
  {
    method: "GET",
    pattern:
      /^applications\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/form-configuration$/i,
  },
];

const RFC9562_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DEFAULT_PROVIDER_DOCUMENT_MAX_MB = 10;
const DEFAULT_PROVIDER_VIDEO_MAX_MB = 100;
const MULTIPART_BODY_OVERHEAD_BYTES = 1024 * 1024;
const MAX_JSON_BODY_BYTES = 1024 * 1024;

function getRequestBodyLimit(path: string) {
  if (path !== "documents") return MAX_JSON_BODY_BYTES;
  const configuredMegabytes = Number(process.env.PROVIDER_DOCUMENT_MAX_MB);
  const maxMegabytes =
    Number.isSafeInteger(configuredMegabytes) && configuredMegabytes > 0
      ? configuredMegabytes
      : DEFAULT_PROVIDER_DOCUMENT_MAX_MB;
  const rawVideoMax = process.env.PROVIDER_VIDEO_MAX_MB?.trim();
  const configuredVideoMegabytes = rawVideoMax
    ? Number(rawVideoMax)
    : DEFAULT_PROVIDER_VIDEO_MAX_MB;
  const effectiveMaxMegabytes =
    Number.isSafeInteger(configuredVideoMegabytes) &&
    configuredVideoMegabytes > 0
      ? Math.max(maxMegabytes, configuredVideoMegabytes)
      : Math.max(maxMegabytes, DEFAULT_PROVIDER_VIDEO_MAX_MB);
  const documentMaxBytes = maxMegabytes * 1024 * 1024;
  const videoMaxBytes = effectiveMaxMegabytes * 1024 * 1024;
  return Math.max(documentMaxBytes, videoMaxBytes) +
    MULTIPART_BODY_OVERHEAD_BYTES;
}

function requestTooLargeResponse() {
  return NextResponse.json(
    {
      detail: {
        code: "DOCUMENT_TOO_LARGE",
        message: "The request body exceeds the allowed size limit.",
      },
    },
    { status: 413, headers: { "Cache-Control": "private, no-store" } },
  );
}

function buildShellAuthHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  const authorization = request.headers.get("authorization");
  if (authorization) {
    headers.set("authorization", authorization);
  } else {
    const accessToken = request.cookies.get("access_token")?.value;
    if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  }
  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) headers.set("cookie", cookieHeader);
  return headers;
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (path.some((segment) =>
    segment === ".." || segment.includes("/") || segment.includes("\\")
  )) {
    return NextResponse.json(
      { code: "FORBIDDEN_PATH", message: "Invalid path segment" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      { code: "SERVICE_NOT_CONFIGURED", message: "Backend API is not configured" },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const subPath = path.join("/");
  const historicalMatch = /^applications\/([^/]+)\/form-configuration$/.exec(
    subPath,
  );
  if (historicalMatch && !RFC9562_UUID_PATTERN.test(historicalMatch[1])) {
    return NextResponse.json(
      { code: "INVALID_APPLICATION_ID", message: "Invalid application ID" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (historicalMatch && request.nextUrl.searchParams.size > 0) {
    return NextResponse.json(
      { code: "INVALID_QUERY", message: "Query parameters are not allowed" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const isPublic = PUBLIC_ROUTES.some(
    (route) => route.method === request.method && route.pattern.test(subPath),
  );
  const isAuthed = AUTH_ROUTES.some(
    (route) => route.method === request.method && route.pattern.test(subPath),
  );
  if (!isPublic && !isAuthed) {
    return NextResponse.json(
      { code: "FORBIDDEN_PATH", message: "Endpoint not allowed" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const headers = buildShellAuthHeaders(request);
  if (isAuthed && !headers.has("authorization")) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Authentication required" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const bodyLimit = getRequestBodyLimit(subPath);
  const body = ["GET", "HEAD", "DELETE"].includes(request.method)
    ? undefined
    : await readRequestBodyBounded(request, bodyLimit);
  if (body === null) return requestTooLargeResponse();

  let upstreamSearch = request.nextUrl.search;
  if (subPath === "form-configuration/active") {
    const allowed = new Set([
      "profession",
      "country",
      "specialty",
      "domain",
      "pillar",
    ]);
    const filtered = new URLSearchParams();
    for (const key of allowed) {
      const value = request.nextUrl.searchParams.get(key);
      if (value !== null) filtered.set(key, value);
    }
    upstreamSearch = filtered.toString()
      ? `?${filtered.toString()}`
      : "";
  }
  const upstreamUrl =
    `${toApiV1Base(BACKEND_BASE_URL)}/physicians/${subPath}${upstreamSearch}`;
  const upstream = await fetch(
    upstreamUrl,
    {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    },
  ).catch(() =>
    new Response(
      JSON.stringify({
        code: "UPSTREAM_UNAVAILABLE",
        message: "The physician service is unavailable.",
      }),
      { status: 503, headers: { "content-type": "application/json" } },
    )
  );

  const responseHeaders: Record<string, string> = {
    "content-type":
      upstream.headers.get("content-type") || "application/json",
  };
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) responseHeaders["content-disposition"] = disposition;
  responseHeaders["cache-control"] = "private, no-store";

  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
