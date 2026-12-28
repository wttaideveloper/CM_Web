import { describe, expect, it, vi } from "vitest";

import {
  forwardEnterpriseCommercePut,
  forwardEnterpriseCommerceRead,
  isEnterpriseCommerceReadPath,
} from "./enterprise-commerce-proxy";

const SETTLEMENT_ID = "018f6b54-2a10-7cc4-8b7d-44c5f4b305a1";

describe("Enterprise settlement BFF Flow 2 contracts", () => {
  it("allows only the settlement-specific CSV route and streams it privately without caching", async () => {
    const fetcher = vi.fn(async (_input: string | URL, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({ Accept: "text/csv", Authorization: "Bearer session-token" });
      expect(init?.cache).toBe("no-store");
      return new Response("reference,currency\nSET-1,USD\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="SET-1.csv"',
        },
      });
    });
    const result = await forwardEnterpriseCommerceRead({
      path: ["settlements", SETTLEMENT_ID, "export"],
      requestUrl: `https://enterprise.test/api/enterprise-commerce/settlements/${SETTLEMENT_ID}/export`,
      accessToken: "session-token",
      apiBaseUrl: "https://chat.example",
      fetcher,
    });

    expect(isEnterpriseCommerceReadPath(["settlements", SETTLEMENT_ID, "export"])).toBe(true);
    expect(isEnterpriseCommerceReadPath(["settlements", SETTLEMENT_ID, "verify"])).toBe(false);
    expect(fetcher).toHaveBeenCalledWith(
      `https://chat.example/api/v1/settlements/${SETTLEMENT_ID}/export`,
      expect.any(Object),
    );
    expect(result.response.status).toBe(200);
    expect(result.response.headers.get("cache-control")).toBe("private, no-store");
    expect(result.response.headers.get("content-type")).toContain("text/csv");
    expect(result.response.headers.get("content-disposition")).toBe('attachment; filename="SET-1.csv"');
    await expect(result.response.text()).resolves.toContain("SET-1");
  });

  it("rejects export query filters because the backend export is scoped to one settlement ID only", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    const result = await forwardEnterpriseCommerceRead({
      path: ["settlements", SETTLEMENT_ID, "export"],
      requestUrl: `https://enterprise.test/api/enterprise-commerce/settlements/${SETTLEMENT_ID}/export?page=2`,
      accessToken: "session-token",
      apiBaseUrl: "https://chat.example",
      fetcher,
    });

    expect(result.response.status).toBe(400);
    expect(result.response.headers.get("cache-control")).toBe("private, no-store");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["net_by_currency", "commission_percent", "fixed_fee", "hold", "payment_gateway"])(
    "keeps Enterprise settlement mutation field %s forbidden with 403",
    async (field) => {
      const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
      const result = await forwardEnterpriseCommercePut({
        path: ["settlements", "config"],
        requestUrl: "https://enterprise.test/api/enterprise-commerce/settlements/config",
        body: JSON.stringify({ [field]: field === "hold" || field === "net_by_currency" ? true : "1" }),
        accessToken: "session-token",
        apiBaseUrl: "https://chat.example",
        fetcher,
      });

      expect(result.response.status).toBe(403);
      expect(result.response.headers.get("cache-control")).toBe("private, no-store");
      expect(fetcher).not.toHaveBeenCalled();
    },
  );
});
