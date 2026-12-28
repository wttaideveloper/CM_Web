import { type NextRequest } from "next/server";
import { proxyProductSearch } from "../../../../../lib/product-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest): Promise<Response> {
  return proxyProductSearch(request);
}
