// @vitest-environment node

import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestSuperAdminUpstreamJson, resolveMarketplaceUrl } = vi.hoisted(() => ({
  requestSuperAdminUpstreamJson: vi.fn(),
  resolveMarketplaceUrl: vi.fn((path: string, search = "") =>
    new URL(`https://marketplace.example.test${path}${search}`)),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  applyRotatedSuperAdminSession: vi.fn((response: NextResponse) => response),
  requestSuperAdminUpstreamJson,
  requestSuperAdminUpstreamResponse: vi.fn(),
  superAdminErrorResponse: vi.fn((error: unknown) =>
    NextResponse.json({ detail: error instanceof Error ? error.message : "Upstream failure" }, { status: 502 })),
  superAdminJsonResponse: vi.fn((result: { status: number; body: unknown }) =>
    NextResponse.json(result.body, { status: result.status })),
}));

vi.mock("@/lib/marketplace-url", () => ({ resolveMarketplaceUrl }));

import { GET } from "./route";

describe("Platform Super Admin blog queue proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forwards the authenticated queue contract to the Marketplace API", async () => {
    requestSuperAdminUpstreamJson.mockResolvedValue({
      status: 200,
      body: {
        items: [],
        pagination: { total: 0, page: 1, page_size: 1, total_pages: 0 },
      },
    });

    const request = new NextRequest(
      "https://platform.example.test/api/platform-super-admin/blogs/cms/blogs/admin/queue?page=1&page_size=1",
    );
    const response = await GET(request, {
      params: Promise.resolve({ path: ["cms", "blogs", "admin", "queue"] }),
    });

    expect(response.status).toBe(200);
    expect(resolveMarketplaceUrl).toHaveBeenCalledWith(
      "/api/v1/cms/blogs/admin/queue",
      "?page=1&page_size=1",
    );
    expect(requestSuperAdminUpstreamJson).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/cms/blogs/admin/queue?page=1&page_size=1",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("rejects the invalid direct blogs prefix", async () => {
    const request = new NextRequest(
      "https://platform.example.test/api/platform-super-admin/blogs/admin/queue?page=1&page_size=1",
    );
    const response = await GET(request, {
      params: Promise.resolve({ path: ["admin", "queue"] }),
    });

    expect(response.status).toBe(400);
    expect(requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });
});
