import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { GET } from "./route";
import { getSuperAdminUpstreamJson } from "../../../../lib/super-admin-server-client";

vi.mock("../../../../lib/super-admin-server-client", () => ({
  getSuperAdminUpstreamJson: vi.fn(async () => ({
    status: 200,
    body: { items: [] },
  })),
  isTenantUuid: (value: string) => value === "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174",
  superAdminErrorResponse: vi.fn(() => new Response(null, { status: 502 })),
  superAdminJsonResponse: vi.fn((result: { body: unknown; status?: number }) =>
    new Response(JSON.stringify(result.body), {
      status: result.status ?? 200,
      headers: { "Content-Type": "application/json" },
    }),
  ),
}));

vi.mock("../../../../lib/marketplace-url", () => ({
  resolveMarketplaceUrl: (path: string) => new URL(path, "https://marketplace.test"),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("Platform subscription item route", () => {
  it.each([
    ["product", "/api/v1/products/"],
    ["service", "/api/v1/services/"],
  ] as const)("requests only the selected enterprise's %s with a larger page", async (kind, path) => {
    const tenantId = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
    const request = new NextRequest(`http://localhost/api/platform-super-admin/plan-items?tenant_id=${tenantId}&kind=${kind}`);

    await GET(request);

    expect(getSuperAdminUpstreamJson).toHaveBeenCalledWith(
      `https://marketplace.test${path}?tenant_id=${tenantId}&page_size=100`,
    );
  });
});
