import { describe, expect, it, vi } from "vitest";

const proxy = vi.hoisted(() => ({ request: vi.fn(async () => ({ body: { items: [], shared: {}, note: "Report" }, status: 200 })), response: vi.fn((result: unknown) => new Response(JSON.stringify(result), { status: 200 })), error: vi.fn(() => new Response(JSON.stringify({ detail: "error" }), { status: 502 })) }));

vi.mock("@/lib/marketplace-url", () => ({ resolveMarketplaceUrl: vi.fn(() => new URL("https://marketplace.test/api/v1/integrations/readiness")) }));
vi.mock("@/lib/super-admin-server-client", () => ({ requestSuperAdminUpstreamJson: proxy.request, superAdminJsonResponse: proxy.response, superAdminErrorResponse: proxy.error }));

import { DELETE, GET, POST } from "./route";

describe("Integration Readiness Super Admin BFF route", () => {
  it("forwards only the documented upstream GET through the server credential helper", async () => {
    await GET();
    expect(proxy.request).toHaveBeenCalledWith("https://marketplace.test/api/v1/integrations/readiness", { method: "GET" });
    expect(proxy.response).toHaveBeenCalled();
  });

  it("rejects mutations and preserves the read-only boundary", () => {
    expect(POST().status).toBe(405);
    expect(DELETE().status).toBe(405);
  });
});
