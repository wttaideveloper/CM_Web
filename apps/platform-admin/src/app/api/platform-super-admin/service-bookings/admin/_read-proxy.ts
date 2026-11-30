import { NextRequest, NextResponse } from "next/server";

import { requestSuperAdminUpstreamJson, superAdminErrorResponse, superAdminJsonResponse } from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function readOnlyErrorResponse(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: NO_STORE });
}

/** Proxies one allowlisted read-only admin Service Booking endpoint through the server session. */
export async function proxyAdminServiceBookingRead(
  request: NextRequest,
  upstreamPath: string,
  validateQuery: (searchParams: URLSearchParams) => string | null,
): Promise<NextResponse> {
  const queryError = validateQuery(request.nextUrl.searchParams);
  if (queryError) return readOnlyErrorResponse(400, queryError);
  const upstreamUrl = resolveMarketplaceUrl(upstreamPath, request.nextUrl.search);
  if (!upstreamUrl) return readOnlyErrorResponse(503, "Marketplace API is not configured.");
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "GET" }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

export function rejectAdminServiceBookingMutation(): NextResponse {
  return readOnlyErrorResponse(405, "Only GET is supported for Service Booking monitoring.");
}
