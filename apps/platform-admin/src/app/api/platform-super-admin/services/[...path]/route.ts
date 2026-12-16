import { NextRequest } from "next/server";

import { proxyPlatformServicesRequest } from "../_lib";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  return proxyPlatformServicesRequest(request, (await context.params).path);
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
