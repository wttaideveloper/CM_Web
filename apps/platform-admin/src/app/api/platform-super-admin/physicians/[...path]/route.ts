import { NextRequest, NextResponse } from "next/server";

import {
  applyRotatedSuperAdminSession,
  requestSuperAdminUpstreamJson,
  requestSuperAdminUpstreamResponse,
  superAdminErrorResponse,
  superAdminJsonResponse,
} from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";

const ALLOWED_ROUTES: Array<{
  method: string;
  pattern: RegExp;
  binary?: boolean;
}> = [
  { method: "GET", pattern: /^professions$/ },
  { method: "PUT", pattern: /^professions\/[a-z0-9_-]+$/ },
  { method: "GET", pattern: /^countries$/ },
  { method: "PUT", pattern: /^countries\/[A-Z]{2}$/ },
  { method: "GET", pattern: /^id-types$/ },
  { method: "GET", pattern: /^consultation-policy$/ },
  { method: "PUT", pattern: /^consultation-policy$/ },
  { method: "GET", pattern: /^verification-fee$/ },
  { method: "PUT", pattern: /^verification-fee$/ },
  { method: "GET", pattern: /^applications$/ },
  { method: "GET", pattern: /^applications\/(?!me$)[^/]+$/ },
  { method: "GET", pattern: /^applications\/(?!me$)[^/]+\/verification$/ },
  { method: "GET", pattern: /^applications\/(?!me\/)[^/]+\/audit$/ },
  {
    method: "POST",
    pattern: /^applications\/(?!me\/)[^/]+\/(ai-check|online-check|credential-check)$/,
  },
  {
    method: "POST",
    pattern: /^applications\/(?!me\/)[^/]+\/verification-fee\/waive$/,
  },
  {
    method: "POST",
    pattern: /^applications\/(?!me\/)[^/]+\/portal-access(?:\/link)?$/,
  },
  {
    method: "POST",
    pattern:
      /^applications\/(?!me\/)[^/]+\/(verify|approve|request-changes|reject|suspend|reinstate)$/,
  },
  { method: "GET", pattern: /^documents\/[^/]+\/(link|access-log)$/ },
  {
    method: "GET",
    pattern: /^documents\/[^/]+\/content$/,
    binary: true,
  },
];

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
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const subPath = path.join("/");
  const route = ALLOWED_ROUTES.find(
    (candidate) =>
      candidate.method === request.method &&
      candidate.pattern.test(subPath),
  );
  if (!route) {
    return NextResponse.json(
      { code: "FORBIDDEN_PATH", message: "Endpoint not allowed" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const upstreamUrl = resolveMarketplaceUrl(
    `/api/v1/physicians/${subPath}`,
    request.nextUrl.search,
  );
  if (!upstreamUrl) {
    return NextResponse.json(
      { code: "SERVICE_NOT_CONFIGURED", message: "Backend API is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    if (route.binary) {
      const documentId = path[1];
      if (!documentId) {
        return NextResponse.json(
          { detail: "Document ID is required." },
          { status: 400, headers: { "Cache-Control": "no-store" } },
        );
      }
      const download = request.nextUrl.searchParams.get("download") === "true";
      const contentPath = `/api/v1/physicians/documents/${encodeURIComponent(documentId)}/content`;
      const linkUrl = resolveMarketplaceUrl(
        `/api/v1/physicians/documents/${encodeURIComponent(documentId)}/link`,
        download ? "?download=true" : "",
      );
      if (!linkUrl) {
        return NextResponse.json(
          { detail: "Document service is not configured." },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }

      // Keep short-lived signed URLs on the server; only the authenticated BFF path reaches the browser.
      const linkResult = await requestSuperAdminUpstreamJson(
        linkUrl.toString(),
        { method: "GET" },
      );
      if (linkResult.status < 200 || linkResult.status >= 300) {
        return superAdminJsonResponse(linkResult);
      }
      const rawSignedUrl =
        typeof linkResult.body === "object" &&
        linkResult.body !== null &&
        "url" in linkResult.body &&
        typeof linkResult.body.url === "string"
          ? linkResult.body.url
          : null;
      if (!rawSignedUrl) {
        const response = NextResponse.json(
          { detail: "Document link response is invalid." },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
        return applyRotatedSuperAdminSession(
          response,
          linkResult.rotatedRefreshToken,
          Boolean(linkResult.rememberMe),
        );
      }
      const signedUrl = new URL(rawSignedUrl, linkUrl.origin);
      if (
        signedUrl.origin !== linkUrl.origin ||
        signedUrl.pathname !== contentPath
      ) {
        const response = NextResponse.json(
          { detail: "Document link response is invalid." },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
        return applyRotatedSuperAdminSession(
          response,
          linkResult.rotatedRefreshToken,
          Boolean(linkResult.rememberMe),
        );
      }

      const { response, rotatedRefreshToken, rememberMe } =
        await requestSuperAdminUpstreamResponse(signedUrl.toString(), {
          method: request.method,
        });
      const headers = new Headers();
      for (const headerName of [
        "content-type",
        "content-disposition",
        "etag",
        "last-modified",
      ]) {
        const value = response.headers.get(headerName);
        if (value) headers.set(headerName, value);
      }
      headers.set("cache-control", "no-store");
      headers.set("x-content-type-options", "nosniff");
      const nextResponse = new NextResponse(response.body, {
        status: response.status,
        headers,
      });
      applyRotatedSuperAdminSession(
        nextResponse,
        rotatedRefreshToken ?? linkResult.rotatedRefreshToken,
        rememberMe || Boolean(linkResult.rememberMe),
      );
      return nextResponse;
    }

    const body = ["GET", "HEAD"].includes(request.method)
      ? undefined
      : await request.json().catch(() => undefined);
    const result = await requestSuperAdminUpstreamJson(upstreamUrl.toString(), {
      method: request.method,
      ...(body !== undefined
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {}),
    });
    return superAdminJsonResponse(result);
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
