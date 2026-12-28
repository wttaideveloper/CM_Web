import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Shell product search BFF", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("BACKEND_API_URL", "");
    vi.stubEnv("CHAT_API_BASE_URL", "https://marketplace.example.test/api/v1/");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    vi.stubEnv("GEO_COUNTRY_HEADER", "");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards search queries and buyer geo headers without caching", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest(
        "http://shell.test/api/v1/search/products?query=mat&display_currency=EUR&country=DE",
        {
          headers: {
            "CF-IPCountry": "DE",
            "CloudFront-Viewer-Country": "US",
            "X-Country-Code": "FR",
          },
        },
      ),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/search/products?query=mat&display_currency=EUR&country=DE",
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get("CF-IPCountry")).toBe("DE");
    expect(headers.get("CloudFront-Viewer-Country")).toBe("US");
    expect(headers.get("X-Country-Code")).toBe("FR");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Vary")).toContain("X-Country-Code");
  });

  it("rejects unlisted query parameters before forwarding", async () => {
    const { GET } = await import("./route");
    const response = await GET(new NextRequest("http://shell.test/api/v1/search/products?debug=true"));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
