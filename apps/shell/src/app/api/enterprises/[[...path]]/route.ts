import { NextRequest, NextResponse } from "next/server";
import { firstConfiguredUpstream, toApiV1Base } from "@ihp/shared/upstream-config";

const BACKEND_BASE_URL = firstConfiguredUpstream(process.env, [
  "BACKEND_API_URL",
  "CHAT_API_BASE_URL",
  "NEXT_PUBLIC_API_BASE_URL",
]);

const ENTERPRISE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function noStoreJson(payload: object, status: number) {
  return NextResponse.json(payload, {
    status,
    headers: { "Cache-Control": "private, no-store", "Content-Type": "application/json" },
  });
}

/** Proxies only the public-to-the-enterprise eligible-provider assignment lookup. */
export async function GET(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await context.params;
  if (path.length !== 2 || !ENTERPRISE_ID_PATTERN.test(path[0] ?? "") || path[1] !== "eligible-providers") {
    return noStoreJson({ code: "FORBIDDEN_PATH", message: "Endpoint not allowed" }, 403);
  }
  if (request.nextUrl.searchParams.toString()) {
    return noStoreJson({ code: "UNEXPECTED_QUERY_PARAMETERS", message: "Query parameters are not allowed" }, 400);
  }
  if (!BACKEND_BASE_URL) {
    return noStoreJson({ code: "SERVICE_NOT_CONFIGURED", message: "Backend API is not configured" }, 503);
  }
  const accessToken = request.cookies.get("access_token")?.value;
  const authorization = request.headers.get("authorization") ?? (accessToken ? `Bearer ${accessToken}` : null);
  if (!authorization) {
    return noStoreJson({ code: "UNAUTHORIZED", message: "Authentication required" }, 401);
  }

  const headers = new Headers({
    Accept: "application/json",
    Authorization: authorization,
  });
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  try {
    const upstream = await fetch(
      `${toApiV1Base(BACKEND_BASE_URL)}/enterprises/${encodeURIComponent(path[0])}/eligible-providers`,
      {
        method: "GET",
        headers,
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
    return noStoreJson({ code: "UPSTREAM_UNAVAILABLE", message: "Eligible providers are temporarily unavailable." }, 503);
  }
}
