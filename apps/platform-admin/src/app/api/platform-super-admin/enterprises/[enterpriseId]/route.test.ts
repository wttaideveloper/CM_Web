// @vitest-environment node

import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestSuperAdminUpstreamJson, resolveMarketplaceUrl } = vi.hoisted(() => ({
  requestSuperAdminUpstreamJson: vi.fn(),
  resolveMarketplaceUrl: vi.fn((path: string) =>
    new URL(`https://marketplace.example.test${path}`)),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  getSuperAdminUpstreamJson: vi.fn(),
  isTenantUuid: vi.fn((value: string) => /^[0-9a-f-]{36}$/i.test(value)),
  requestSuperAdminUpstreamJson,
  superAdminErrorResponse: vi.fn((error: unknown) =>
    NextResponse.json({ detail: error instanceof Error ? error.message : "Upstream failure" }, { status: 502 })),
  superAdminJsonResponse: vi.fn((result: { status: number; body: unknown }) =>
    NextResponse.json(result.body, { status: result.status })),
}));

vi.mock("@/lib/marketplace-url", () => ({ resolveMarketplaceUrl }));

import { PUT } from "./route";

describe("Enterprise update proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forwards PUT to /api/v1/enterprises/{enterprise_id}", async () => {
    requestSuperAdminUpstreamJson.mockResolvedValue({
      status: 200,
      body: { data: { id: "785d6550-0be8-4470-add7-449098ec4b35" } },
    });

    const enterpriseId = "785d6550-0be8-4470-add7-449098ec4b35";
    const request = new NextRequest(
      `https://platform.example.test/api/platform-super-admin/enterprises/${enterpriseId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enterprise_name: "Updated Enterprise" }),
      },
    );

    const response = await PUT(request, {
      params: Promise.resolve({ enterpriseId }),
    });

    expect(response.status).toBe(200);
    expect(resolveMarketplaceUrl).toHaveBeenCalledWith(`/api/v1/enterprises/${enterpriseId}`);
    expect(requestSuperAdminUpstreamJson).toHaveBeenCalledWith(
      `https://marketplace.example.test/api/v1/enterprises/${enterpriseId}`,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ enterprise_name: "Updated Enterprise" }),
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
});
