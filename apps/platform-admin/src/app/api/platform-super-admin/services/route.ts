import { NextRequest } from "next/server";

import { proxyPlatformServicesRequest } from "./_lib";

async function proxy(request: NextRequest) {
  return proxyPlatformServicesRequest(request, []);
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
