import { NextRequest, NextResponse } from "next/server";

import { resolveMarketplaceUrl } from "@/lib/marketplace-url";
import { requestSuperAdminUpstreamJson, superAdminErrorResponse, superAdminJsonResponse } from "@/lib/super-admin-server-client";
import { isPlatformMeetingProvider, readPlatformMeetingProviderUpdate, validatePlatformMeetingProviderQuery, type PlatformMeetingProvider } from "./_contract";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function errorResponse(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: NO_STORE });
}

/** Proxies the read-only platform Meeting Provider collection through the Super Admin session. */
export async function proxyPlatformMeetingProviderList(request: NextRequest): Promise<NextResponse> {
  const queryError = validatePlatformMeetingProviderQuery(request.nextUrl.searchParams);
  if (queryError) return errorResponse(400, queryError);
  const upstreamUrl = resolveMarketplaceUrl("/api/v1/meetings/admin/providers");
  if (!upstreamUrl) return errorResponse(503, "Marketplace API is not configured.");
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "GET" }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/** Updates only the documented enabled flag for one allowlisted platform provider. */
export async function proxyPlatformMeetingProviderUpdate(request: NextRequest, provider: string): Promise<NextResponse> {
  if (!isPlatformMeetingProvider(provider)) return errorResponse(400, "The Meeting Provider is not supported.");
  const body = await readPlatformMeetingProviderUpdate(request);
  if (body instanceof NextResponse) return body;
  const upstreamUrl = resolveMarketplaceUrl(`/api/v1/meetings/admin/providers/${provider}`);
  if (!upstreamUrl) return errorResponse(503, "Marketplace API is not configured.");
  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(upstreamUrl.toString(), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/** Rejects unsupported methods without exposing Enterprise OAuth operations. */
export function rejectPlatformMeetingProviderMutation(): NextResponse {
  return errorResponse(405, "Only the documented Meeting Provider operation is supported.");
}

export type { PlatformMeetingProvider };
