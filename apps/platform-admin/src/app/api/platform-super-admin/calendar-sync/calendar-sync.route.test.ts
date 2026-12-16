import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const proxy = vi.hoisted(() => ({
  read: vi.fn(async () => new Response(null, { status: 200 })),
  reject: vi.fn(() => new Response(null, { status: 405 })),
}));

vi.mock("./_read-proxy", () => ({ proxyCalendarSyncRead: proxy.read, rejectCalendarSyncMutation: proxy.reject }));

import * as overviewRoute from "./admin/overview/route";
import * as statusRoute from "./status/route";
import * as itemsRoute from "./items/route";
import * as invitesRoute from "./invites/route";

describe("Super Admin Calendar Sync read-only BFF routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("forwards only the aggregate overview through the authenticated read proxy", async () => {
    const request = new NextRequest("http://platform.test/api/platform-super-admin/calendar-sync/admin/overview");
    await overviewRoute.GET(request);
    expect(proxy.read).toHaveBeenCalledWith(request, "/api/v1/calendar-sync/admin/overview", expect.any(Function));
    expect(overviewRoute.POST().status).toBe(405);
  });

  it("forwards documented tenant reads and keeps every route GET-only", async () => {
    const statusRequest = new NextRequest("http://platform.test/api/platform-super-admin/calendar-sync/status?tenant_id=123e4567-e89b-12d3-a456-426614174000");
    await statusRoute.GET(statusRequest);
    expect(proxy.read).toHaveBeenCalledWith(statusRequest, "/api/v1/calendar-sync/status", expect.any(Function));

    const itemsRequest = new NextRequest("http://platform.test/api/platform-super-admin/calendar-sync/items?status=failed&page=2&page_size=25");
    await itemsRoute.GET(itemsRequest);
    expect(proxy.read).toHaveBeenCalledWith(itemsRequest, "/api/v1/calendar-sync/items", expect.any(Function));

    const invitesRequest = new NextRequest("http://platform.test/api/platform-super-admin/calendar-sync/invites?status=sent");
    await invitesRoute.GET(invitesRequest);
    expect(proxy.read).toHaveBeenCalledWith(invitesRequest, "/api/v1/calendar-sync/invites", expect.any(Function));
    expect(invitesRoute.DELETE().status).toBe(405);
  });
});
