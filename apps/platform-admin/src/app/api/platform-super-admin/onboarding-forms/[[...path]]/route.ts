import { NextRequest, NextResponse } from "next/server";

import {
  requestSuperAdminUpstreamJson,
  superAdminErrorResponse,
  superAdminJsonResponse,
} from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LIST_QUERY_KEYS = new Set(["registration_type", "scope", "status"]);

type RouteContext = { params: Promise<{ path?: string[] }> };

function privateNoStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function rejected(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ code, message }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function validPathSegment(segment: string): boolean {
  let decoded = segment;
  try {
    for (let depth = 0; depth < 2; depth += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
  } catch {
    return false;
  }
  return decoded !== "." && decoded !== ".." && !decoded.includes("/") && !decoded.includes("\\");
}

function isUuid(value: string | undefined): value is string {
  return value !== undefined && UUID_PATTERN.test(value);
}

function isAllowedPath(method: string, path: readonly string[]): boolean {
  if (method === "GET") {
    if (path.length === 0 || (path.length === 1 && ["field-types", "core-fields"].includes(path[0] ?? ""))) return true;
    if (!isUuid(path[0])) return false;
    return path.length === 1
      || (path.length === 2 && ["assignments", "versions", "audit"].includes(path[1] ?? ""))
      || (path.length === 3 && path[1] === "versions" && isUuid(path[2]));
  }
  if (method === "POST") {
    return path.length === 0 || (path.length === 2 && isUuid(path[0]) && path[1] === "duplicate");
  }
  if (method === "PUT") {
    if (!isUuid(path[0])) return false;
    return path.length === 1
      || (path.length === 2 && ["publish", "deactivate", "unpublish", "activate", "retire", "restore", "assignments"].includes(path[1] ?? ""));
  }
  return method === "DELETE" && path.length === 1 && isUuid(path[0]);
}

function validateListQuery(request: NextRequest, path: readonly string[]): NextResponse | null {
  const query = request.nextUrl.searchParams;
  if (path.length !== 0 || request.method !== "GET") {
    return query.size > 0
      ? rejected(400, "INVALID_QUERY", "Query parameters are not allowed for this onboarding-form endpoint.")
      : null;
  }
  for (const key of query.keys()) {
    if (!LIST_QUERY_KEYS.has(key) || query.getAll(key).length !== 1) {
      return rejected(400, "INVALID_QUERY", "Unsupported or repeated onboarding-form query parameter.");
    }
  }
  const registrationType = query.get("registration_type");
  if (registrationType && registrationType !== "individual" && registrationType !== "enterprise") {
    return rejected(400, "INVALID_QUERY", "registration_type must be individual or enterprise.");
  }
  const scope = query.get("scope");
  if (scope && scope !== "global" && scope !== "selective") {
    return rejected(400, "INVALID_QUERY", "scope must be global or selective.");
  }
  const status = query.get("status");
  if (status && !["draft", "in_review", "published", "retired", "archived", "active", "inactive"].includes(status)) {
    return rejected(400, "INVALID_QUERY", "Unsupported onboarding-form status.");
  }
  return null;
}

async function proxy(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { path = [] } = await context.params;
  if (path.some((segment) => !validPathSegment(segment))) {
    return rejected(403, "FORBIDDEN_PATH", "Invalid onboarding-form path.");
  }
  if (!isAllowedPath(request.method, path)) {
    return rejected(403, "FORBIDDEN_PATH", "Onboarding-form endpoint is not allowed.");
  }
  const invalidQuery = validateListQuery(request, path);
  if (invalidQuery) return invalidQuery;

  const subPath = path.length ? `/${path.join("/")}` : "/";
  const upstreamUrl = resolveMarketplaceUrl(
    `/api/v1/onboarding-forms${subPath}`,
    request.nextUrl.search,
  );
  if (!upstreamUrl) {
    return rejected(503, "SERVICE_NOT_CONFIGURED", "Backend API is not configured.");
  }

  try {
    const init: Pick<RequestInit, "method" | "headers" | "body"> = { method: request.method };
    if (request.method !== "GET" && request.method !== "DELETE") {
      const body = await request.text();
      if (body) {
        init.body = body;
        init.headers = { "Content-Type": request.headers.get("content-type") ?? "application/json" };
      }
    }
    const result = await requestSuperAdminUpstreamJson(upstreamUrl.toString(), init);
    return privateNoStore(superAdminJsonResponse(result));
  } catch (error) {
    return privateNoStore(superAdminErrorResponse(error));
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
