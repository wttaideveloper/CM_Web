import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const upstream = vi.hoisted(() => ({
  applyRotatedSuperAdminSession: vi.fn(),
  requestSuperAdminUpstreamJson: vi.fn(),
  requestSuperAdminUpstreamResponse: vi.fn(),
  resolveMarketplaceUrl: vi.fn(
    (pathname: string, search = ""): URL | null =>
      new URL(`https://marketplace.example.test${pathname}${search}`),
  ),
  superAdminErrorResponse: vi.fn(
    (error: unknown) => new Response(JSON.stringify({ detail: String(error) }), { status: 502 }),
  ),
  superAdminJsonResponse: vi.fn((body: unknown) => Response.json(body)),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  applyRotatedSuperAdminSession: upstream.applyRotatedSuperAdminSession,
  requestSuperAdminUpstreamJson: upstream.requestSuperAdminUpstreamJson,
  requestSuperAdminUpstreamResponse: upstream.requestSuperAdminUpstreamResponse,
  superAdminErrorResponse: upstream.superAdminErrorResponse,
  superAdminJsonResponse: upstream.superAdminJsonResponse,
}));
vi.mock("@/lib/marketplace-url", () => ({
  resolveMarketplaceUrl: upstream.resolveMarketplaceUrl,
}));

import { GET, POST } from "./route";

describe("Platform Super Admin physician BFF", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upstream.resolveMarketplaceUrl.mockImplementation(
      (pathname, search = "") =>
        new URL(`https://marketplace.example.test${pathname}${search}`),
    );
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({
      body: { items: [] },
      status: 200,
      rememberMe: false,
    });
    upstream.applyRotatedSuperAdminSession.mockImplementation(
      (response) => response,
    );
  });

  it("uses the configured Marketplace URL and preserves query parameters", async () => {
    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/countries?include_inactive=true",
      ),
      { params: Promise.resolve({ path: ["countries"] }) },
    );

    expect(response.status).toBe(200);
    expect(upstream.resolveMarketplaceUrl).toHaveBeenCalledWith(
      "/api/v1/physicians/countries",
      "?include_inactive=true",
    );
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/physicians/countries?include_inactive=true",
      { method: "GET" },
    );
  });

  it("allows application audit reads and forwards supported query parameters", async () => {
    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/applications/application-1/audit?source=document&page=2&page_size=25",
      ),
      {
        params: Promise.resolve({
          path: ["applications", "application-1", "audit"],
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(upstream.resolveMarketplaceUrl).toHaveBeenCalledWith(
      "/api/v1/physicians/applications/application-1/audit",
      "?source=document&page=2&page_size=25",
    );
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/physicians/applications/application-1/audit?source=document&page=2&page_size=25",
      { method: "GET" },
    );
  });

  it("allows UUIDv7 historical form reads and rejects malformed IDs locally", async () => {
    const validId = "01944c5e-7a2b-7c3d-8e4f-123456789abc";
    const valid = await GET(
      new NextRequest(
        `http://platform.test/api/platform-super-admin/physicians/applications/${validId}/form-configuration`,
      ),
      {
        params: Promise.resolve({
          path: ["applications", validId, "form-configuration"],
        }),
      },
    );
    expect(valid.status).toBe(200);
    expect(upstream.resolveMarketplaceUrl).toHaveBeenCalledWith(
      `/api/v1/physicians/applications/${validId}/form-configuration`,
      "",
    );

    upstream.resolveMarketplaceUrl.mockClear();
    const invalid = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/applications/not-a-uuid/form-configuration",
      ),
      {
        params: Promise.resolve({
          path: ["applications", "not-a-uuid", "form-configuration"],
        }),
      },
    );
    expect(invalid.status).toBe(403);
    expect(upstream.resolveMarketplaceUrl).not.toHaveBeenCalled();
  });

  it("continues to reject unlisted application endpoints", async () => {
    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/applications/application-1/private-data",
      ),
      {
        params: Promise.resolve({
          path: ["applications", "application-1", "private-data"],
        }),
      },
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      code: "FORBIDDEN_PATH",
      message: "Endpoint not allowed",
    });
    expect(upstream.resolveMarketplaceUrl).not.toHaveBeenCalled();
    expect(upstream.requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });

  it("returns a no-store service error when the Marketplace URL is unavailable", async () => {
    upstream.resolveMarketplaceUrl.mockReturnValue(null);

    const response = await GET(
      new NextRequest("http://platform.test/api/platform-super-admin/physicians/countries"),
      { params: Promise.resolve({ path: ["countries"] }) },
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      code: "SERVICE_NOT_CONFIGURED",
      message: "Backend API is not configured",
    });
    expect(upstream.requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });

  it("allows portal access retry and organization-link actions for the application", async () => {
    const retry = await POST(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/applications/application-1/portal-access",
        { method: "POST" },
      ),
      {
        params: Promise.resolve({
          path: ["applications", "application-1", "portal-access"],
        }),
      },
    );
    const link = await POST(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/applications/application-1/portal-access/link",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            identity_tenant_id: "identity-tenant-1",
          }),
        },
      ),
      {
        params: Promise.resolve({
          path: ["applications", "application-1", "portal-access", "link"],
        }),
      },
    );

    expect(retry.status).toBe(200);
    expect(link.status).toBe(200);
    expect(upstream.resolveMarketplaceUrl).toHaveBeenNthCalledWith(
      1,
      "/api/v1/physicians/applications/application-1/portal-access",
      "",
    );
    expect(upstream.resolveMarketplaceUrl).toHaveBeenNthCalledWith(
      2,
      "/api/v1/physicians/applications/application-1/portal-access/link",
      "",
    );
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenNthCalledWith(
      2,
      "https://marketplace.example.test/api/v1/physicians/applications/application-1/portal-access/link",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity_tenant_id: "identity-tenant-1" }),
      },
    );
  });

  it("resolves signed document links server-side and streams bytes through the BFF", async () => {
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({
      body: {
        url: "/api/v1/physicians/documents/document-1/content?signature=secret",
      },
      status: 200,
      rememberMe: false,
    });
    upstream.requestSuperAdminUpstreamResponse.mockResolvedValue({
      response: new Response(new Uint8Array([37, 80, 68, 70]), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'inline; filename="license.pdf"',
          "Content-Length": "4",
        },
      }),
      rememberMe: false,
    });

    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/documents/document-1/content",
      ),
      { params: Promise.resolve({ path: ["documents", "document-1", "content"] }) },
    );

    expect(upstream.resolveMarketplaceUrl).toHaveBeenNthCalledWith(
      2,
      "/api/v1/physicians/documents/document-1/link",
      "",
    );
    expect(upstream.requestSuperAdminUpstreamResponse).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/physicians/documents/document-1/content?signature=secret",
      { method: "GET" },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("inline");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([
      37, 80, 68, 70,
    ]);
  });

  it("requests attachment links for downloads and rejects links outside the configured API", async () => {
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({
      body: {
        url: "https://attacker.example.test/api/v1/physicians/documents/document-1/content?signature=secret",
      },
      status: 200,
      rememberMe: false,
    });

    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/documents/document-1/content?download=true",
      ),
      { params: Promise.resolve({ path: ["documents", "document-1", "content"] }) },
    );

    expect(upstream.resolveMarketplaceUrl).toHaveBeenNthCalledWith(
      2,
      "/api/v1/physicians/documents/document-1/link",
      "?download=true",
    );
    expect(response.status).toBe(502);
    expect(upstream.requestSuperAdminUpstreamResponse).not.toHaveBeenCalled();
  });

  it("streams a download with the backend attachment disposition", async () => {
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({
      body: {
        url: "/api/v1/physicians/documents/document-1/content?signature=attachment",
      },
      status: 200,
      rememberMe: false,
    });
    upstream.requestSuperAdminUpstreamResponse.mockResolvedValue({
      response: new Response(new Uint8Array([37, 80, 68, 70]), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="license.pdf"',
        },
      }),
      rememberMe: false,
    });

    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/documents/document-1/content?download=true",
      ),
      { params: Promise.resolve({ path: ["documents", "document-1", "content"] }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([
      37, 80, 68, 70,
    ]);
  });

  it("rejects query parameters on historical form routes before upstream fetch", async () => {
    const response = await GET(
      new NextRequest(
        "http://platform.test/api/platform-super-admin/physicians/applications/01944c5e-7a2b-7c3d-8e4f-123456789abc/form-configuration?unexpected=true",
      ),
      {
        params: Promise.resolve({
          path: [
            "applications",
            "01944c5e-7a2b-7c3d-8e4f-123456789abc",
            "form-configuration",
          ],
        }),
      },
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(upstream.resolveMarketplaceUrl).not.toHaveBeenCalled();
  });
});
