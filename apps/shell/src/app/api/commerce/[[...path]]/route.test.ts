import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Shell commerce country BFF", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("BACKEND_API_URL", "");
    vi.stubEnv("CHAT_API_BASE_URL", "https://marketplace.example.test/api/v1/");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      items: [{ code: "IN", name: "India" }, { code: "US", name: "United States" }],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("allowlists only the public countries route with no-store caching", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest("http://shell.test/api/commerce/countries"),
      { params: Promise.resolve({ path: ["countries"] }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/commerce/countries",
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
  });

  it("rejects unexpected paths and query parameters locally", async () => {
    const { GET } = await import("./route");
    const blocked = await GET(
      new NextRequest("http://shell.test/api/commerce/other"),
      { params: Promise.resolve({ path: ["other"] }) },
    );
    const query = await GET(
      new NextRequest("http://shell.test/api/commerce/countries?tenant_id=other"),
      { params: Promise.resolve({ path: ["countries"] }) },
    );

    expect(blocked.status).toBe(403);
    expect(query.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
