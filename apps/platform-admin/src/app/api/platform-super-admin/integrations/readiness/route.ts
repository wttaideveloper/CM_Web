import { NextResponse } from "next/server";

import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { requestSuperAdminUpstreamJson, superAdminErrorResponse, superAdminJsonResponse } from "@/lib/super-admin-server-client";

const READINESS_PATH = "/api/v1/integrations/readiness";

/** Proxies the read-only Super Admin Integration Readiness report without exposing credentials. */
export async function GET(): Promise<NextResponse> {
  const upstreamUrl = resolveMarketplaceUrl(READINESS_PATH);
  if (!upstreamUrl) return NextResponse.json({ detail: "Marketplace API is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "GET" }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

function rejectMutation(): NextResponse {
  return NextResponse.json({ detail: "Only GET is supported for Integration Readiness." }, { status: 405, headers: { "Cache-Control": "no-store" } });
}

export function POST(): NextResponse { return rejectMutation(); }
export function PUT(): NextResponse { return rejectMutation(); }
export function PATCH(): NextResponse { return rejectMutation(); }
export function DELETE(): NextResponse { return rejectMutation(); }
