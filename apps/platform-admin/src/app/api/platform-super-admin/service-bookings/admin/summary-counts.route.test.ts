import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const proxy = vi.hoisted(() => ({
  read: vi.fn(async () => new Response(null, { status: 200 })),
  reject: vi.fn(() => new Response(null, { status: 405 })),
}));

vi.mock("./_read-proxy", () => ({
  proxyAdminServiceBookingRead: proxy.read,
  rejectAdminServiceBookingMutation: proxy.reject,
}));

import * as summaryRoute from "./summary/route";
import * as countsRoute from "./service-counts/route";

describe("Super Admin Service Booking summary/count BFF routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses the authenticated read proxy for summary and rejects mutations", async () => {
    const request = new NextRequest("http://platform.test/api/platform-super-admin/service-bookings/admin/summary");
    await summaryRoute.GET(request);
    expect(proxy.read).toHaveBeenCalledWith(request, "/api/v1/service-bookings/admin/summary", expect.any(Function));
    expect(summaryRoute.POST().status).toBe(405);
  });

  it("uses the authenticated read proxy for bulk Service counts and rejects mutations", async () => {
    const request = new NextRequest("http://platform.test/api/platform-super-admin/service-bookings/admin/service-counts?service_ids=service-1");
    await countsRoute.GET(request);
    expect(proxy.read).toHaveBeenCalledWith(request, "/api/v1/service-bookings/admin/service-counts", expect.any(Function));
    expect(countsRoute.DELETE().status).toBe(405);
  });
});
