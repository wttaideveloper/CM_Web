import { describe, expect, it, vi } from "vitest";

import { exportSettlementCsv, listPayoutAttempts } from "./settlements.service";

describe("settlement service backend routes", () => {
  it("requests the documented per-settlement CSV export as text/csv without caching", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("GET");
      expect(init?.cache).toBe("no-store");
      expect(new Headers(init?.headers).get("accept")).toBe("text/csv");
      return new Response("reference,currency\nSET-1,USD\n", {
        status: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
      });
    });

    const result = await exportSettlementCsv("018f6b54-2a10-7cc4-8b7d-44c5f4b305a1", {
      baseUrl: "/api/enterprise-commerce",
      fetcher,
    });

    expect(fetcher).toHaveBeenCalledWith(
      "/api/enterprise-commerce/settlements/018f6b54-2a10-7cc4-8b7d-44c5f4b305a1/export",
      expect.any(Object),
    );
    await expect(result.text()).resolves.toContain("SET-1");
  });

  it("uses offset and limit on the payout attempts collection endpoint", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("GET");
      return Response.json({ items: [], total: 0 });
    });

    await expect(listPayoutAttempts({ offset: 50, limit: 50 }, { fetcher })).resolves.toEqual({ items: [], total: 0 });
    expect(fetcher).toHaveBeenCalledWith("/api/v1/billing/payout-attempts?offset=50&limit=50", expect.any(Object));
  });
});
