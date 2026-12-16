import { NextRequest } from "next/server";

import { normalizeUpstreamBaseUrl } from "@ihp/shared/upstream-config";

import {
  enterprisePaymentMethodNotAllowed,
  forwardEnterpriseCommercePatch,
  forwardEnterpriseCommercePost,
  forwardEnterpriseCommerceDelete,
  forwardEnterpriseCommercePut,
  forwardEnterpriseCommerceRead,
  forwardEnterpriseCommerceUpload,
  isEnterpriseCommerceUploadPath,
} from "@/lib/enterprise-commerce-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACCESS_TOKEN_COOKIE = "access_token";

/** Proxies authenticated Enterprise Commerce read requests. */
export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const result = await forwardEnterpriseCommerceRead({
    path,
    requestUrl: request.url,
    accessToken: request.cookies.get(ACCESS_TOKEN_COOKIE)?.value,
    // Same validation as the chat proxy: https, or cleartext http for a private host only.
    apiBaseUrl: normalizeUpstreamBaseUrl(process.env.CHAT_API_BASE_URL) ?? undefined,
    identityApiBaseUrl: normalizeUpstreamBaseUrl(process.env.AUTH_API_BASE_URL) ?? undefined,
  });
  return result.response;
}

/** Proxies allowlisted Enterprise Commerce PUT requests through the authenticated session. */
export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const result = await forwardEnterpriseCommercePut({
    path,
    requestUrl: request.url,
    body: await request.text(),
    accessToken: request.cookies.get(ACCESS_TOKEN_COOKIE)?.value,
    apiBaseUrl: normalizeUpstreamBaseUrl(process.env.CHAT_API_BASE_URL) ?? undefined,
  });
  return result.response;
}

/** Proxies allowlisted Enterprise Commerce POST requests (invoices/{id}/email). */
export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (isEnterpriseCommerceUploadPath(path)) {
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
      return Response.json({ detail: "A multipart invoice logo upload is required." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
    }
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ detail: "The invoice logo upload form is invalid." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
    }
    const result = await forwardEnterpriseCommerceUpload({
      path,
      requestUrl: request.url,
      formData,
      accessToken: request.cookies.get(ACCESS_TOKEN_COOKIE)?.value,
      apiBaseUrl: normalizeUpstreamBaseUrl(process.env.CHAT_API_BASE_URL) ?? undefined,
    });
    return result.response;
  }
  const result = await forwardEnterpriseCommercePost({
    path,
    requestUrl: request.url,
    body: await request.text(),
    accessToken: request.cookies.get(ACCESS_TOKEN_COOKIE)?.value,
    apiBaseUrl: normalizeUpstreamBaseUrl(process.env.CHAT_API_BASE_URL) ?? undefined,
  });
  return result.response;
}

/** Proxies allowlisted Enterprise coupon PATCH requests through the authenticated session. */
export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const result = await forwardEnterpriseCommercePatch({
    path,
    requestUrl: request.url,
    body: await request.text(),
    accessToken: request.cookies.get(ACCESS_TOKEN_COOKIE)?.value,
    apiBaseUrl: normalizeUpstreamBaseUrl(process.env.CHAT_API_BASE_URL) ?? undefined,
  });
  return result.response;
}
/** Proxies coupon deletion and billing-plan retirement through the authenticated session. */
export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const result = await forwardEnterpriseCommerceDelete({
    path,
    requestUrl: request.url,
    accessToken: request.cookies.get(ACCESS_TOKEN_COOKIE)?.value,
    apiBaseUrl: normalizeUpstreamBaseUrl(process.env.CHAT_API_BASE_URL) ?? undefined,
  });
  return result.response;
}
/** Rejects methods outside the Enterprise Payments read-only contract. */
export function HEAD(): Response { return enterprisePaymentMethodNotAllowed(); }
/** Rejects methods outside the Enterprise Payments read-only contract. */
export function OPTIONS(): Response { return enterprisePaymentMethodNotAllowed(); }
