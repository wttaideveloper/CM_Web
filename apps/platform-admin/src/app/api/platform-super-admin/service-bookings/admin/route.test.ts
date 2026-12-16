import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const upstream = vi.hoisted(() => ({
  requestSuperAdminUpstreamJson: vi.fn(),
  superAdminErrorResponse: vi.fn((error: unknown) => new Response(JSON.stringify({ detail: String(error) }), { status: 502 })),
  superAdminJsonResponse: vi.fn((body: unknown) => Response.json(body)),
  resolveMarketplaceUrl: vi.fn(() => new URL("https://marketplace.example.test/api/v1/service-bookings/admin")),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  requestSuperAdminUpstreamJson: upstream.requestSuperAdminUpstreamJson,
  superAdminErrorResponse: upstream.superAdminErrorResponse,
  superAdminJsonResponse: upstream.superAdminJsonResponse,
}));
vi.mock("@/lib/marketplace-url", () => ({ resolveMarketplaceUrl: upstream.resolveMarketplaceUrl }));

import { GET, POST } from "./route";

describe("Super Admin Service Booking list route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    upstream.requestSuperAdminUpstreamJson.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20 });
  });

  it("forwards only the validated list request through the server auth bridge", async () => {
    const request = new NextRequest("http://platform.test/api/platform-super-admin/service-bookings/admin?page=2&page_size=25&when=upcoming");
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(upstream.resolveMarketplaceUrl).toHaveBeenCalledWith("/api/v1/service-bookings/admin", "?page=2&page_size=25&when=upcoming");
    expect(upstream.requestSuperAdminUpstreamJson).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/service-bookings/admin",
      { method: "GET" },
    );
  });

  it("rejects unknown query parameters before contacting the upstream", async () => {
    const response = await GET(new NextRequest("http://platform.test/api/platform-super-admin/service-bookings/admin?booking_id=booking-1"));
    expect(response.status).toBe(400);
    expect(upstream.requestSuperAdminUpstreamJson).not.toHaveBeenCalled();
  });

  it("rejects all mutations", () => {
    expect(POST().status).toBe(405);
  });
});
