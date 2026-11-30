import { NextRequest, NextResponse } from "next/server";

import {
  requestSuperAdminUpstreamJson,
  superAdminErrorResponse,
  superAdminJsonResponse,
} from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { buildServiceUpstreamPath } from "./service-proxy.contract";

const SERVICE_COLLECTION_QUERY = new Set([
  "search",
  "tenant_id",
  "enterprise_id",
  "category",
  "location_id",
  "status",
  "page",
  "page_size",
]);
const AVAILABLE_SLOTS_QUERY = new Set(["date", "provider_id", "delivery_mode", "timezone"]);
const NO_STORE = { "Cache-Control": "no-store" } as const;

function errorResponse(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: NO_STORE });
}

function isPositiveInteger(value: string): boolean {
  return /^[1-9]\d*$/.test(value) && Number(value) <= 100;
}

function validQuery(request: NextRequest, path: readonly string[]): boolean {
  const allowed = path.length === 0
    ? SERVICE_COLLECTION_QUERY
    : path.length === 1 && path[0] === "uploads"
      ? new Set<string>()
      : path.length === 2 && path[1] === "available-slots"
        ? AVAILABLE_SLOTS_QUERY
        : new Set<string>();
  const query = request.nextUrl.searchParams;
  if ([...query.keys()].some((key) => !allowed.has(key))) return false;
  for (const key of ["page", "page_size"]) {
    const value = query.get(key);
    if (value && !isPositiveInteger(value)) return false;
  }
  for (const key of ["search", "category", "tenant_id", "enterprise_id", "location_id", "date", "provider_id", "delivery_mode", "timezone"]) {
    if ((query.get(key)?.length ?? 0) > 200) return false;
  }
  return true;
}

function methodAllowed(method: string, path: readonly string[]): boolean {
  if (path.length === 0) return method === "GET" || method === "POST";
  if (path.length === 1 && path[0] === "uploads") return method === "POST";
  if (path.length === 1) return method === "GET" || method === "PUT";
  return method === "GET";
}

/** Proxies the existing Marketplace Service API through the server-only Super Admin session. */
export async function proxyPlatformServicesRequest(request: NextRequest, path: readonly string[]): Promise<NextResponse> {
  const upstreamPath = buildServiceUpstreamPath(path);
  if (!upstreamPath) return errorResponse(404, "Unknown Service path.");
  if (!validQuery(request, path)) return errorResponse(400, "Invalid Service query parameters.");
  if (!methodAllowed(request.method, path)) return errorResponse(405, "Method is not supported for this Service path.");

  const marketplaceUrl = resolveMarketplaceUrl(upstreamPath, request.nextUrl.search);
  if (!marketplaceUrl) return errorResponse(503, "Marketplace API is not configured.");

  const contentType = request.headers.get("content-type");
  const body = request.method === "GET" ? undefined : await request.arrayBuffer();
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(marketplaceUrl.toString(), {
      method: request.method,
      ...(body && body.byteLength > 0 ? { body } : {}),
      ...(contentType ? { headers: { "Content-Type": contentType } } : {}),
    }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}
