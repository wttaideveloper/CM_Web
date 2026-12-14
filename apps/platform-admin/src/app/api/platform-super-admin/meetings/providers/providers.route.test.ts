import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const proxy = vi.hoisted(() => ({
  list: vi.fn(async () => new Response(null, { status: 200 })),
  update: vi.fn(async () => new Response(null, { status: 200 })),
  reject: vi.fn(() => new Response(null, { status: 405 })),
}));

vi.mock("../_provider-proxy", () => ({
  proxyPlatformMeetingProviderList: proxy.list,
  proxyPlatformMeetingProviderUpdate: proxy.update,
  rejectPlatformMeetingProviderMutation: proxy.reject,
}));

import * as collectionRoute from "./route";
import * as providerRoute from "./[provider]/route";

describe("Super Admin Meeting Provider BFF routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses the authenticated GET collection proxy and rejects mutations", async () => {
    const request = new NextRequest("http://platform.test/api/platform-super-admin/meetings/providers");
    await collectionRoute.GET(request);
    expect(proxy.list).toHaveBeenCalledWith(request);
    expect(collectionRoute.POST().status).toBe(405);
  });

  it("uses the authenticated PUT provider proxy and rejects unsupported methods", async () => {
    const request = new NextRequest("http://platform.test/api/platform-super-admin/meetings/providers/zoom", { method: "PUT", body: JSON.stringify({ enabled: false }) });
    await providerRoute.PUT(request, { params: Promise.resolve({ provider: "zoom" }) });
    expect(proxy.update).toHaveBeenCalledWith(request, "zoom");
    expect(providerRoute.GET().status).toBe(405);
  });
});
