import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Shell physician BFF", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("BACKEND_API_URL", "");
    vi.stubEnv("CHAT_API_BASE_URL", "https://marketplace.example.test/api/v1/");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the configured Marketplace API base and forwards the applicant token", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest(
        "http://shell.test/api/physicians/countries?include_inactive=false",
        { headers: { authorization: "Bearer test-access-token" } },
      ),
      { params: Promise.resolve({ path: ["countries"] }) },
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/physicians/countries?include_inactive=false",
      expect.objectContaining({
        method: "GET",
        cache: "no-store",
        signal: expect.any(AbortSignal),
      }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer test-access-token",
    );
  });

  it("returns a no-store configuration error when no backend URL is configured", async () => {
    vi.stubEnv("CHAT_API_BASE_URL", "");
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest("http://shell.test/api/physicians/professions"),
      { params: Promise.resolve({ path: ["professions"] }) },
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      code: "SERVICE_NOT_CONFIGURED",
      message: "Backend API is not configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
