import { NextRequest, NextResponse } from "next/server";

import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { requestSuperAdminUpstreamJson, superAdminErrorResponse, superAdminJsonResponse } from "@/lib/super-admin-server-client";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function errorResponse(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: NO_STORE });
}

/** Proxies one allowlisted read-only Calendar Sync endpoint through the server session. */
export async function proxyCalendarSyncRead(
  request: NextRequest,
  upstreamPath: string,
  validateQuery: (searchParams: URLSearchParams) => string | null,
): Promise<NextResponse> {
  const queryError = validateQuery(request.nextUrl.searchParams);
  if (queryError) return errorResponse(400, queryError);
  const upstreamUrl = resolveMarketplaceUrl(upstreamPath, request.nextUrl.search);
  if (!upstreamUrl) return errorResponse(503, "Marketplace API is not configured.");
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "GET" }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/** Keeps this monitoring surface GET-only; Enterprise mutations are not exposed here. */
export function rejectCalendarSyncMutation(): NextResponse {
  return errorResponse(405, "Only GET is supported for Calendar Sync monitoring.");
}
