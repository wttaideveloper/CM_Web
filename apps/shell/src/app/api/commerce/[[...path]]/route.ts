import { NextRequest, NextResponse } from "next/server";
import { firstConfiguredUpstream, toApiV1Base } from "@ihp/shared/upstream-config";

const BACKEND_BASE_URL = firstConfiguredUpstream(process.env, [
  "BACKEND_API_URL",
  "CHAT_API_BASE_URL",
  "NEXT_PUBLIC_API_BASE_URL",
]);

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Content-Type": "application/json",
} as const;

/** Proxies only the public ISO 3166 commerce-country catalog. */
export async function GET(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await context.params;
  if (path.length !== 1 || path[0] !== "countries") {
    return NextResponse.json(
      { code: "FORBIDDEN_PATH", message: "Endpoint not allowed" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }
  if (request.nextUrl.searchParams.toString()) {
    return NextResponse.json(
      { code: "UNEXPECTED_QUERY_PARAMETERS", message: "Query parameters are not allowed" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      { code: "SERVICE_NOT_CONFIGURED", message: "Backend API is not configured" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const upstream = await fetch(
      `${toApiV1Base(BACKEND_BASE_URL)}/commerce/countries`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
    return new NextResponse(await upstream.arrayBuffer(), {
      status: upstream.status,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    return NextResponse.json(
      { code: "UPSTREAM_UNAVAILABLE", message: "The commerce country service is unavailable." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
