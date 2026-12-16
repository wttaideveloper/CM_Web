import { NextRequest, NextResponse } from "next/server";

import { requestSuperAdminUpstreamJson, superAdminErrorResponse, superAdminJsonResponse } from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { buildSuperAdminBookingDetailPath } from "./detail-proxy.contract";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function errorResponse(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: NO_STORE });
}

/** Proxies one documented read-only booking detail/history resource through the Super Admin session. */
export async function proxySuperAdminBookingRead(request: NextRequest, bookingId: string, history: boolean): Promise<NextResponse> {
  const upstreamPath = buildSuperAdminBookingDetailPath(bookingId, history);
  if (!upstreamPath) return errorResponse(400, "Invalid Service Booking ID.");
  if (request.nextUrl.searchParams.size > 0) return errorResponse(400, "Query parameters are not supported for this Service Booking resource.");
  const upstreamUrl = resolveMarketplaceUrl(upstreamPath);
  if (!upstreamUrl) return errorResponse(503, "Marketplace API is not configured.");
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "GET" }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

export function rejectSuperAdminBookingMutation(): NextResponse {
  return errorResponse(405, "Only GET is supported for Service Booking details and history.");
}
