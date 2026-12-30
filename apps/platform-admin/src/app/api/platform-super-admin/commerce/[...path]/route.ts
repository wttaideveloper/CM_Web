import { NextResponse } from "next/server";

import {
  requestSuperAdminUpstreamJson,
  requestSuperAdminUpstreamResponse,
  SuperAdminServerError,
  superAdminErrorResponse,
  superAdminJsonResponse,
} from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { buildPlatformCommerceMutationRequest, buildPlatformCommerceProxyRequest, buildPlatformCommerceUploadRequest, isPlatformCommerceMutationPathForMethod, isPlatformCommerceReadPath, isPlatformCommerceUploadPath, isPlatformInvoiceLogoPath, isPlatformSettlementExportPath } from "@/lib/platform-commerce-proxy";
import { isValidWiseMutationBody, isValidWiseQuery, isWiseFinancePath } from "@/lib/platform-wise-proxy";
import {
  buildPlatformInvoiceDownloadHeaders,
  buildPlatformPaymentAgreementDownloadHeaders,
  isPlatformInvoiceDownloadPath,
  isPlatformPaymentAgreementDownloadPath,
} from "@/lib/platform-invoice-download";

/** The Super Admin bearer token is attached to this request, so the target must be the trusted Marketplace origin. */
function getChatApiV1Base(): string {
  const upstream = resolveMarketplaceUrl("/api/v1");
  if (!upstream) throw new SuperAdminServerError(503, "Commerce API is not configured.");
  return upstream.toString().replace(/\/+$/, "");
}

/** Proxies read-only Super Admin Commerce APIs through the existing server-side auth bridge. */
export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (!isPlatformCommerceReadPath(path)) {
    return withWiseNoStore(NextResponse.json({ detail: "Commerce resource not found." }, { status: 404 }), path);
  }
  if (!isValidWiseQuery(path, request.url)) {
    return wiseErrorResponse(400, "INVALID_WISE_QUERY", "The Wise query parameters are invalid.");
  }
  if (isPlatformInvoiceLogoPath(path) && new URL(request.url).search) {
    return NextResponse.json({ detail: "Invoice logo requests do not accept query parameters." }, { status: 400 });
  }

  try {
    const proxyRequest = buildPlatformCommerceProxyRequest(path, request.url, getChatApiV1Base());
    if (isCsvCommerceRequest(request) || isPlatformSettlementExportPath(path)) {
      const result = await requestSuperAdminUpstreamResponse(proxyRequest.upstreamUrl, proxyRequest.init);
      const response = new NextResponse(result.response.body, {
        status: result.response.status,
        headers: buildCommerceExportHeaders(result.response.headers, result.response.ok, isWiseSweepCsvRequest(request)),
      });
      if (isWisePath(path)) response.headers.set("Cache-Control", "private, no-store");
      setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
      return response;
    }
    if (isPlatformInvoiceLogoPath(path)) {
      const result = await requestSuperAdminUpstreamResponse(proxyRequest.upstreamUrl, proxyRequest.init);
      const contentType = result.response.headers.get("content-type");
      if (!result.response.ok) {
        await result.response.body?.cancel();
        const errorResponse = NextResponse.json({ detail: "The invoice logo could not be loaded." }, { status: result.response.status, headers: { "Cache-Control": "no-store" } });
        setRotatedRefreshCookie(errorResponse, result.rotatedRefreshToken, result.rememberMe);
        return errorResponse;
      }
      if (!contentType?.toLowerCase().startsWith("image/")) {
        await result.response.body?.cancel();
        const errorResponse = NextResponse.json({ detail: "The upload service did not return an image." }, { status: 502, headers: { "Cache-Control": "no-store" } });
        setRotatedRefreshCookie(errorResponse, result.rotatedRefreshToken, result.rememberMe);
        return errorResponse;
      }
      const headers = new Headers({
        "Cache-Control": "private, no-store",
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
      });
      const response = new NextResponse(result.response.body, { status: result.response.status, headers });
      setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
      return response;
    }
    if (isPlatformInvoiceDownloadPath(path)) {
      const result = await requestSuperAdminUpstreamResponse(proxyRequest.upstreamUrl, proxyRequest.init);
      const headers = buildPlatformInvoiceDownloadHeaders(path[1]!, result.response.headers, result.response.ok);
      if (!headers) {
        await result.response.body?.cancel();
        const errorResponse = NextResponse.json({ detail: "The invoice service did not return a PDF." }, { status: 502, headers: { "Cache-Control": "no-store" } });
        setRotatedRefreshCookie(errorResponse, result.rotatedRefreshToken, result.rememberMe);
        return errorResponse;
      }
      const response = new NextResponse(result.response.body, { status: result.response.status, headers });
      setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
      return response;
    }
    if (isPlatformPaymentAgreementDownloadPath(path)) {
      const result = await requestSuperAdminUpstreamResponse(proxyRequest.upstreamUrl, proxyRequest.init);
      const headers = buildPlatformPaymentAgreementDownloadHeaders(path[2]!, result.response.headers, result.response.ok);
      if (!headers) {
        await result.response.body?.cancel();
        const errorResponse = NextResponse.json({ detail: "The agreement service did not return a PDF." }, { status: 502, headers: { "Cache-Control": "no-store" } });
        setRotatedRefreshCookie(errorResponse, result.rotatedRefreshToken, result.rememberMe);
        return errorResponse;
      }
      const response = new NextResponse(result.response.body, { status: result.response.status, headers });
      setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
      return response;
    }
    const result = await requestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, proxyRequest.init);
    const response = superAdminJsonResponse(result);
    if (isFinancePolicyOrCommissionPath(path) || isWisePath(path)) response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    const response = superAdminErrorResponse(error);
    if (isFinancePolicyOrCommissionPath(path) || isWisePath(path)) response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}

function isFinancePolicyOrCommissionPath(path: readonly string[]): boolean {
  return (path[0] === "finance" && path[1] === "service-fee-policy")
    || (path[0] === "finance" && (path[1] === "products" || path[1] === "services") && path.at(-1) === "commission");
}

/** Proxies allowlisted Super Admin Commerce mutations through the server-side auth bridge. */
export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (isPlatformCommerceUploadPath(path)) return proxyInvoiceLogoUpload(request);
  if (!isPlatformCommerceMutationPathForMethod(path, "POST")) {
    return withWiseNoStore(NextResponse.json({ detail: "Commerce resource not found." }, { status: 404 }), path);
  }
  try {
    const body = await request.text();
    if (!isValidWiseMutationBody(path, "POST", body)) {
      return wiseErrorResponse(422, "INVALID_WISE_REQUEST", "The Wise request contains invalid or unsupported fields.");
    }
    const idempotencyKey = request.headers.get("Idempotency-Key") ?? undefined;
    if (isWiseSweepSubmission(path) && !idempotencyKey) {
      return wiseErrorResponse(422, "IDEMPOTENCY_KEY_REQUIRED", "An Idempotency-Key is required for a Wise sweep.");
    }
    if (isWiseSweepSubmission(path) && idempotencyKey && idempotencyKey.length > 60) {
      return wiseErrorResponse(422, "INVALID_WISE_REQUEST", "The Idempotency-Key must be 60 characters or fewer.");
    }
    const proxyRequest = buildPlatformCommerceMutationRequest(path, request.url, getChatApiV1Base(), "POST", idempotencyKey);
    const result = await requestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, { method: "POST", headers: proxyRequest.init.headers, body });
    const response = superAdminJsonResponse(result);
    if (isWisePath(path)) response.headers.set("Cache-Control", "private, no-store");
    setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
    return response;
  } catch (error) {
    return withWiseNoStore(superAdminErrorResponse(error), path);
  }
}

async function proxyInvoiceLogoUpload(request: Request): Promise<Response> {
  if (new URL(request.url).search || !request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return NextResponse.json({ detail: "A multipart invoice logo upload is required." }, { status: 400 });
  }
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ detail: "The invoice logo upload form is invalid." }, { status: 400 });
  }
  try {
    const keys = [...formData.keys()];
    const file = formData.get("file");
    if (
      keys.length !== 2
      || keys.some((key) => key !== "file" && key !== "folder")
      || !(file instanceof File)
      || formData.get("folder") !== "invoice-logos"
      || !["image/png", "image/jpeg", "image/webp"].includes(file.type.toLowerCase())
      || file.size === 0
      || file.size > 2 * 1024 * 1024
    ) {
      return NextResponse.json({ detail: "Choose a PNG, JPG or WebP image smaller than 2 MB for the invoice logo." }, { status: 400 });
    }
    const upstreamForm = new FormData();
    upstreamForm.append("file", file, file.name);
    upstreamForm.append("folder", "invoice-logos");
    const proxyRequest = buildPlatformCommerceUploadRequest(getChatApiV1Base());
    const result = await requestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, {
      method: "POST",
      headers: proxyRequest.init.headers,
      body: upstreamForm,
    });
    const response = superAdminJsonResponse(result);
    setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
    return response;
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/** Proxies Super Admin Commerce PUT mutations (settlements/config) through the server-side auth bridge. */
export async function PUT(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (!isPlatformCommerceMutationPathForMethod(path, "PUT")) {
    return withWiseNoStore(NextResponse.json({ detail: "Commerce resource not found." }, { status: 404 }), path);
  }
  try {
    const body = await request.text();
    if (!isValidWiseMutationBody(path, "PUT", body)) {
      return wiseErrorResponse(422, "INVALID_WISE_SETTINGS", "The Wise settings contain invalid or unsupported fields.");
    }
    const proxyRequest = buildPlatformCommerceMutationRequest(path, request.url, getChatApiV1Base(), "PUT");
    const result = await requestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, { method: "PUT", headers: proxyRequest.init.headers, body });
    const response = superAdminJsonResponse(result);
    if (isFinancePolicyOrCommissionPath(path) || isWisePath(path)) response.headers.set("Cache-Control", "private, no-store");
    setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
    return response;
  } catch (error) {
    const response = withWiseNoStore(superAdminErrorResponse(error), path);
    if (isFinancePolicyOrCommissionPath(path)) response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}

/** Proxies Super Admin Commerce PATCH mutations (currencies) through the server-side auth bridge. */
export async function PATCH(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (!isPlatformCommerceMutationPathForMethod(path, "PATCH")) {
    return withWiseNoStore(NextResponse.json({ detail: "Commerce resource not found." }, { status: 404 }), path);
  }
  try {
    const body = await request.text();
    const proxyRequest = buildPlatformCommerceMutationRequest(path, request.url, getChatApiV1Base(), "PATCH");
    const result = await requestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, { method: "PATCH", headers: proxyRequest.init.headers, body });
    const response = superAdminJsonResponse(result);
    setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
    return response;
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/** Proxies tax-rule deactivation through the existing server-side auth bridge. */
export async function DELETE(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  if (!isPlatformCommerceMutationPathForMethod(path, "DELETE")) {
    return withWiseNoStore(NextResponse.json({ detail: "Commerce resource not found." }, { status: 404 }), path);
  }
  try {
    const proxyRequest = buildPlatformCommerceMutationRequest(path, request.url, getChatApiV1Base(), "DELETE");
    const result = await requestSuperAdminUpstreamJson(proxyRequest.upstreamUrl, proxyRequest.init);
    const response = superAdminJsonResponse(result);
    setRotatedRefreshCookie(response, result.rotatedRefreshToken, result.rememberMe);
    return response;
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

function isCsvCommerceRequest(request: Request): boolean {
  return new URL(request.url).searchParams.get("format") === "csv";
}

function buildCommerceExportHeaders(upstreamHeaders: Headers, isSuccessful: boolean, isWiseCsv = false): Headers {
  const headers = new Headers({
    "Cache-Control": isWiseCsv ? "private, no-store" : "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-type", "content-disposition", "content-language", "retry-after", "x-request-id"] as const) {
    const value = upstreamHeaders.get(name);
    if (value) headers.set(name, value);
  }
  if (isSuccessful && !headers.has("content-type")) {
    headers.set("Content-Type", "text/csv; charset=utf-8");
  }
  if (isSuccessful && isWiseCsv) headers.set("Content-Type", "text/csv; charset=utf-8");
  return headers;
}

function isWisePath(path: readonly string[]): boolean {
  return isWiseFinancePath(path);
}

function isWiseSweepSubmission(path: readonly string[]): boolean {
  return path.length === 3 && isWisePath(path) && path[2] === "sweeps";
}

function isWiseSweepCsvRequest(request: Request): boolean {
  return new URL(request.url).pathname.includes("/finance/wise/sweeps")
    && new URL(request.url).searchParams.get("format") === "csv";
}

function wiseErrorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ code, message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

function withWiseNoStore(response: NextResponse, path: readonly string[]): NextResponse {
  if (isWisePath(path)) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function setRotatedRefreshCookie(response: NextResponse, rotatedRefreshToken?: string, rememberMe?: boolean): void {
  if (!rotatedRefreshToken) return;
  response.cookies.set("ihp_super_admin_refresh", rotatedRefreshToken, {
    httpOnly: true,
    path: "/",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    ...(rememberMe ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  });
  if (rememberMe) {
    response.cookies.set("ihp_super_admin_remember_me", "true", {
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}
