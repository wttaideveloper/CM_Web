import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const upstream = vi.hoisted(() => ({
  requestSuperAdminUpstreamJson: vi.fn(),
  superAdminErrorResponse: vi.fn((error: unknown) => new Response(JSON.stringify({ detail: String(error) }), { status: 502 })),
  superAdminJsonResponse: vi.fn((body: unknown) => Response.json(body)),
  resolveMarketplaceUrl: vi.fn((path: string) => new URL(`https://marketplace.example.test${path}`)),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  requestSuperAdminUpstreamJson: upstream.requestSuperAdminUpstreamJson,
  superAdminErrorResponse: upstream.superAdminErrorResponse,
  superAdminJsonResponse: upstream.superAdminJsonResponse,
}));
vi.mock("@/lib/marketplace-url", () => ({ resolveMarketplaceUrl: upstream.resolveMarketplaceUrl }));

import * as detailRoute from "./route";
import * as historyRoute from "./history/route";
import { buildSuperAdminBookingDetailPath, isValidSuperAdminBookingId } from "./detail-proxy.contract";

const bookingId = "123e4567-e89b-12d3-a456-426614174000";

describe("Super Admin booking detail/history contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({ id: bookingId });
  });

  it("allows only UUID paths and builds exact upstream resources", () => {
    expect(isValidSuperAdminBookingId(bookingId)).toBe(true);
    expect(isValidSuperAdminBookingId("booking/1")).toBe(false);
    expect(buildSuperAdminBookingDetailPath(bookingId)).toBe(`/api/v1/service-bookings/${bookingId}`);
    expect(buildSuperAdminBookingDetailPath(bookingId, true)).toBe(`/api/v1/service-bookings/${bookingId}/history`);
  });

  it("uses the server auth bridge for details and history, preserving GET-only behavior", async () => {
    const detailRequest = new NextRequest(`http://platform.test/api/platform-super-admin/service-bookings/${bookingId}`);
    await detailRoute.GET(detailRequest, { params: Promise.resolve({ bookingId }) });
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledWith(`https://marketplace.example.test/api/v1/service-bookings/${bookingId}`, { method: "GET" });

    const historyRequest = new NextRequest(`http://platform.test/api/platform-super-admin/service-bookings/${bookingId}/history`);
    await historyRoute.GET(historyRequest, { params: Promise.resolve({ bookingId }) });
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledWith(`https://marketplace.example.test/api/v1/service-bookings/${bookingId}/history`, { method: "GET" });
    expect(detailRoute.POST().status).toBe(405);
    expect(historyRoute.DELETE().status).toBe(405);
  });

  it("rejects invalid IDs and unsupported query parameters before upstream access", async () => {
    const invalidResponse = await detailRoute.GET(new NextRequest("http://platform.test/api/platform-super-admin/service-bookings/not-a-uuid"), { params: Promise.resolve({ bookingId: "not-a-uuid" }) });
    expect(invalidResponse.status).toBe(400);
    const queryResponse = await historyRoute.GET(new NextRequest(`http://platform.test/api/platform-super-admin/service-bookings/${bookingId}/history?include=credentials`), { params: Promise.resolve({ bookingId }) });
    expect(queryResponse.status).toBe(400);
    expect(upstream.requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });
});
