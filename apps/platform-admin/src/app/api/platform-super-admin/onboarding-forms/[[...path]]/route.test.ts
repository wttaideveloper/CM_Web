import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const upstream = vi.hoisted(() => ({
  requestSuperAdminUpstreamJson: vi.fn(),
  resolveMarketplaceUrl: vi.fn(
    (pathname: string, search = "") => new URL(`https://marketplace.example.test${pathname}${search}`),
  ),
  superAdminErrorResponse: vi.fn(
    (error: unknown) => new Response(JSON.stringify({ detail: String(error) }), { status: 502 }),
  ),
  superAdminJsonResponse: vi.fn((result: { body: unknown; status: number }) =>
    Response.json(result.body, { status: result.status }),
  ),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  requestSuperAdminUpstreamJson: upstream.requestSuperAdminUpstreamJson,
  superAdminErrorResponse: upstream.superAdminErrorResponse,
  superAdminJsonResponse: upstream.superAdminJsonResponse,
}));
vi.mock("@/lib/marketplace-url", () => ({
  resolveMarketplaceUrl: upstream.resolveMarketplaceUrl,
}));

import { DELETE, GET, POST, PUT } from "./route";

type Context = { params: Promise<{ path?: string[] }> };

function context(path: string[] = []): Context {
  return { params: Promise.resolve({ path }) };
}

describe("Platform Super Admin onboarding-form BFF", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upstream.resolveMarketplaceUrl.mockImplementation(
      (pathname, search = "") => new URL(`https://marketplace.example.test${pathname}${search}`),
    );
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({
      body: { items: [] },
      status: 200,
      rememberMe: false,
    });
    upstream.superAdminJsonResponse.mockImplementation((result) =>
      Response.json(result.body, { status: result.status }),
    );
  });

  it("forwards authenticated discovery and list reads without request bodies", async () => {
    await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/field-types"),
      context(["field-types"]),
    );
    const list = await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/?registration_type=individual&scope=selective&status=active"),
      context(),
    );

    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenNthCalledWith(
      1,
      "https://marketplace.example.test/api/v1/onboarding-forms/field-types",
      { method: "GET" },
    );
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenNthCalledWith(
      2,
      "https://marketplace.example.test/api/v1/onboarding-forms/?registration_type=individual&scope=selective&status=active",
      { method: "GET" },
    );
    expect(list.headers.get("cache-control")).toBe("private, no-store");
  });

  it("forwards a mutation body and returns private no-store responses", async () => {
    const created = await POST(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Individual form", registration_type: "individual", sections: [] }),
      }),
      context(),
    );
    const formId = "550e8400-e29b-41d4-a716-446655440000";
    await PUT(
      new NextRequest(`http://platform.test/api/platform-super-admin/onboarding-forms/${formId}/publish`, { method: "PUT" }),
      context([formId, "publish"]),
    );
    await DELETE(
      new NextRequest(`http://platform.test/api/platform-super-admin/onboarding-forms/${formId}`, { method: "DELETE" }),
      context([formId]),
    );

    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenNthCalledWith(
      1,
      "https://marketplace.example.test/api/v1/onboarding-forms/",
      expect.objectContaining({ method: "POST", body: expect.stringContaining('"registration_type":"individual"') }),
    );
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenNthCalledWith(
      2,
      `https://marketplace.example.test/api/v1/onboarding-forms/${formId}/publish`,
      { method: "PUT" },
    );
    expect(created.headers.get("cache-control")).toBe("private, no-store");
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledTimes(3);
  });

  it("accepts and forwards a valid UUIDv7 form id", async () => {
    const formId = "01944c5e-7a2b-7c3d-8e4f-123456789abc";
    const response = await GET(
      new NextRequest(`http://platform.test/api/platform-super-admin/onboarding-forms/${formId}`),
      context([formId]),
    );

    expect(response.status).toBe(200);
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledWith(
      `https://marketplace.example.test/api/v1/onboarding-forms/${formId}`,
      { method: "GET" },
    );
  });

  it.each([
    ["non-UUID form id", ["not-a-uuid"]],
    ["unsupported UUID version", ["550e8400-e29b-91d4-a716-446655440000"]],
    ["extra segments", ["550e8400-e29b-41d4-a716-446655440000", "versions", "extra", "segment"]],
    ["path traversal", ["..", "field-types"]],
  ])("rejects %s locally", async (_label, path) => {
    const response = await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms"),
      context(path),
    );
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(upstream.resolveMarketplaceUrl).not.toHaveBeenCalled();
    expect(upstream.requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });

  it("rejects unsupported methods and list query parameters before upstream access", async () => {
    const badPath = await POST(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/field-types", { method: "POST" }),
      context(["field-types"]),
    );
    const badQuery = await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/?tenant_id=other"),
      context(),
    );
    const undocumentedPagination = await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/?page=2"),
      context(),
    );
    const detailQuery = await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/onboarding-forms/550e8400-e29b-41d4-a716-446655440000?unexpected=1"),
      context(["550e8400-e29b-41d4-a716-446655440000"]),
    );
    expect(badPath.status).toBe(403);
    expect(badQuery.status).toBe(400);
    expect(undocumentedPagination.status).toBe(400);
    expect(detailQuery.status).toBe(400);
    expect(upstream.requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });
});
