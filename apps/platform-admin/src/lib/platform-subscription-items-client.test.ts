import { afterEach, describe, expect, it, vi } from "vitest";

import { getPlatformSubscriptionItemOptions } from "./platform-subscription-items-client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getPlatformSubscriptionItemOptions", () => {
  it("uses the authenticated Platform Admin BFF for the selected enterprise", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      items: [{ value: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", label: "Starter Pack" }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPlatformSubscriptionItemOptions("46fcd847-ee32-4f75-bbc8-a3cbb9d6a175", "product"))
      .resolves.toEqual([{ value: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", label: "Starter Pack" }]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/platform-super-admin/plan-items?tenant_id=46fcd847-ee32-4f75-bbc8-a3cbb9d6a175&kind=product",
      { credentials: "include", cache: "no-store" },
    );
  });

  it("surfaces authentication failures instead of treating them as empty options", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      detail: "Super Admin authentication is required.",
    }), { status: 401 })));

    await expect(getPlatformSubscriptionItemOptions("46fcd847-ee32-4f75-bbc8-a3cbb9d6a175", "product"))
      .rejects.toThrow("Super Admin authentication is required.");
  });
});
