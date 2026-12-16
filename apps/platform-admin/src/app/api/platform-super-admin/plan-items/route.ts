import { NextRequest, NextResponse } from "next/server";

import { getPlatformProductPlanOptions, getPlatformServicePlanOptions } from "../../../../lib/platform-subscription-item-options";
import {
  getSuperAdminUpstreamJson,
  isTenantUuid,
  superAdminErrorResponse,
  superAdminJsonResponse,
} from "../../../../lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "../../../../lib/marketplace-url";

/** Returns the selected enterprise's products or services using the Super Admin session bridge. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const searchParams = request.nextUrl.searchParams;
  const tenantId = searchParams.get("tenant_id") ?? "";
  const kind = searchParams.get("kind");
  if (!isTenantUuid(tenantId)) {
    return NextResponse.json({ detail: "A valid enterprise identifier is required." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (kind !== "product" && kind !== "service") {
    return NextResponse.json({ detail: "Choose a supported subscription item type." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const upstreamPath = kind === "product" ? "/api/v1/products/" : "/api/v1/services/";
  const upstreamUrl = resolveMarketplaceUrl(upstreamPath);
  if (!upstreamUrl) {
    return NextResponse.json({ detail: "Marketplace API is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  upstreamUrl.searchParams.set("tenant_id", tenantId);
  upstreamUrl.searchParams.set("page_size", "100");

  try {
    const result = await getSuperAdminUpstreamJson(upstreamUrl.toString());
    if (result.status < 200 || result.status >= 300) return superAdminJsonResponse(result);

    const items = kind === "product"
      ? getPlatformProductPlanOptions(result.body, tenantId)
      : getPlatformServicePlanOptions(result.body, tenantId);
    if (!items) {
      return superAdminJsonResponse({
        ...result,
        status: 502,
        body: { detail: "The enterprise item list returned an unsupported response." },
      });
    }
    return superAdminJsonResponse({ ...result, status: 200, body: { items } });
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}
