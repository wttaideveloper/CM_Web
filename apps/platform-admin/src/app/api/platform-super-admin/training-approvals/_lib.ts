import { NextRequest, NextResponse } from "next/server";

import {
  requestSuperAdminUpstreamJson,
  superAdminErrorResponse,
  superAdminJsonResponse,
} from "@/lib/super-admin-server-client";
import { resolveMarketplaceUrl } from "@/lib/marketplace-url";

const UUID_SEGMENT = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const APPROVAL_ACTIONS = "approve|reject|publish|request-changes";
/** Read-only dossier endpoints are also behind the Super Admin bearer token. */
const APPROVALS_GET_PATH = new RegExp(`^(pending|${UUID_SEGMENT}(/(${APPROVAL_ACTIONS})|/moderation-history|/form-configuration|/form/common)?)$`, "i");
/** Mutations remain restricted to the lifecycle actions. */
const APPROVALS_PATH = new RegExp(`^(pending|${UUID_SEGMENT}(/(${APPROVAL_ACTIONS}))?)$`, "i");
const ALLOWED_LIST_STATUSES = new Set([
  "pending_approval",
  "needs_revision",
  "changes_requested",
  "approved",
  "rejected",
]);
const ALLOWED_DELIVERY_MODES = new Set(["self_paced", "live_online", "in_person", "blended"]);
const ENTERPRISE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_LIST_PAGE_SIZE = 100;

function marketplaceUrl(pathname: string, search: string): URL | null {
  return resolveMarketplaceUrl(pathname, search);
}

function invalidPathResponse(): NextResponse {
  return NextResponse.json(
    { detail: "Unknown training approval path." },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

function misconfiguredResponse(): NextResponse {
  return NextResponse.json(
    { detail: "Marketplace API is not configured." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

/** Proxies one training-approval read to the marketplace admin API with the Super Admin bearer token. */
export async function proxyTrainingApprovalGet(pathname: string, search: string, segments: string[]): Promise<NextResponse> {
  if (!APPROVALS_GET_PATH.test(segments.join("/"))) return invalidPathResponse();
  const url = marketplaceUrl(pathname, search);
  if (!url) return misconfiguredResponse();

  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(url.toString()));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/**
 * Proxies the Training approval-queue LIST read to the marketplace's public list endpoint with
 * the Super Admin bearer token attached. That backend endpoint (`GET /api/v1/trainings`) has no
 * `current_user` dependency — it stays open for the public course catalog — so the security
 * boundary here is this BFF hop itself: only `status`/`page`/`page_size`/`search`/`enterprise_id`/
 * `delivery_mode` are ever forwarded (explicit allowlist, never the raw incoming query string), and the request never
 * reaches the marketplace unless `requestSuperAdminUpstreamJson` first proves a live Super Admin
 * session. A browser can no longer get this data without a valid `ihp_super_admin_refresh` cookie.
 */
export async function proxyTrainingApprovalList(rawSearchParams: URLSearchParams): Promise<NextResponse> {
  const status = rawSearchParams.get("status") ?? "";
  if (!ALLOWED_LIST_STATUSES.has(status)) return invalidPathResponse();

  const pageRaw = rawSearchParams.get("page");
  const page = pageRaw && /^[1-9][0-9]*$/.test(pageRaw) ? pageRaw : "1";

  const pageSizeRaw = rawSearchParams.get("page_size");
  const pageSizeNum = pageSizeRaw && /^[1-9][0-9]*$/.test(pageSizeRaw) ? Number(pageSizeRaw) : 20;
  const pageSize = String(Math.min(pageSizeNum, MAX_LIST_PAGE_SIZE));

  const search = (rawSearchParams.get("search") ?? "").slice(0, 200);

  const rawEnterpriseId = (rawSearchParams.get("enterprise_id") ?? "").trim();
  const enterpriseId = ENTERPRISE_ID_PATTERN.test(rawEnterpriseId) ? rawEnterpriseId : "";
  const deliveryMode = rawSearchParams.get("delivery_mode") ?? "";
  const normalizedDeliveryMode = ALLOWED_DELIVERY_MODES.has(deliveryMode) ? deliveryMode : "";

  const forwarded = new URLSearchParams({ status, page, page_size: pageSize });
  if (search) forwarded.set("search", search);
  if (enterpriseId) forwarded.set("enterprise_id", enterpriseId);
  if (normalizedDeliveryMode) forwarded.set("delivery_mode", normalizedDeliveryMode);

  const url = marketplaceUrl("/api/v1/trainings", forwarded.toString());
  if (!url) return misconfiguredResponse();

  try {
    return superAdminJsonResponse(await requestSuperAdminUpstreamJson(url.toString()));
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}

/** Proxies one training-approval mutation (approve / reject / publish / request-changes) with the Super Admin bearer token. */
export async function proxyTrainingApprovalMutation(
  request: NextRequest,
  pathname: string,
  segments: string[],
): Promise<NextResponse> {
  if (!APPROVALS_PATH.test(segments.join("/"))) return invalidPathResponse();
  const url = marketplaceUrl(pathname, request.nextUrl.search);
  if (!url) return misconfiguredResponse();

  const method = request.method.toUpperCase();
  const text = method === "GET" || method === "HEAD" ? "" : await request.text();
  const contentType = request.headers.get("content-type");

  try {
    return superAdminJsonResponse(
      await requestSuperAdminUpstreamJson(url.toString(), {
        method: request.method,
        ...(text ? { body: text } : {}),
        ...(text && contentType ? { headers: { "Content-Type": contentType } } : {}),
      }),
    );
  } catch (error) {
    return superAdminErrorResponse(error);
  }
}
