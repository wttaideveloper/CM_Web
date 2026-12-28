import { type NextRequest } from "next/server";
import { proxyProducts } from "../../../../../lib/product-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Proxies allowlisted product reads to the configured backend. */
export function GET(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
): Promise<Response> {
  return proxyProducts(request, context, "GET");
}

/** Proxies allowlisted product creation and media-upload requests. */
export function POST(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
): Promise<Response> {
  return proxyProducts(request, context, "POST");
}

/** Proxies allowlisted product updates. */
export function PUT(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
): Promise<Response> {
  return proxyProducts(request, context, "PUT");
}
