import { NextRequest, NextResponse } from "next/server";

import { requestSuperAdminUpstreamJson, superAdminErrorResponse, superAdminJsonResponse } from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { buildAdminServiceBookingsUpstreamPath, validateAdminServiceBookingsQuery } from "./service-booking-proxy.contract";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function errorResponse(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: NO_STORE });
}

/** Proxies the verified read-only Super Admin Service Booking list through the server session. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const queryError = validateAdminServiceBookingsQuery(request.nextUrl.searchParams);
  if (queryError) return errorResponse(400, queryError);
  const upstreamUrl = resolveMarketplaceUrl(buildAdminServiceBookingsUpstreamPath(), request.nextUrl.search);
  if (!upstreamUrl) return errorResponse(503, "Marketplace API is not configured.");
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "GET" }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

export function POST(): NextResponse { return errorResponse(405, "Only GET is supported for Service Booking monitoring."); }
export function PUT(): NextResponse { return errorResponse(405, "Only GET is supported for Service Booking monitoring."); }
export function PATCH(): NextResponse { return errorResponse(405, "Only GET is supported for Service Booking monitoring."); }
export function DELETE(): NextResponse { return errorResponse(405, "Only GET is supported for Service Booking monitoring."); }
