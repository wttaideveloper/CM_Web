import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Shell eligible-providers BFF", () => {
  const enterpriseId = "6f1f7c2e-0d5b-4f5e-9a0d-9b6f0a4b1c11";
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("BACKEND_API_URL", "");
    vi.stubEnv("CHAT_API_BASE_URL", "https://marketplace.example.test/api/v1/");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      enterprise_id: enterpriseId,
      tenant_id: "a3b9d0f4-2a51-4c4b-8a43-52f1f4a7d9e2",
      business_type: "organisation",
      providers: [{ user_id: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f", name: "Dr Meera", eligibility: "team_member" }],
      ineligible_reason: null,
      team_members_checked: true,
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards a valid UUID with no body and no-store response caching", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest(`http://shell.test/api/enterprises/${enterpriseId}/eligible-providers`, {
        headers: { authorization: "Bearer test-access-token" },
      }),
      { params: Promise.resolve({ path: [enterpriseId, "eligible-providers"] }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      `https://marketplace.example.test/api/v1/enterprises/${enterpriseId}/eligible-providers`,
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.body).toBeUndefined();
    expect(new Headers(init?.headers).get("content-type")).toBeNull();
  });

  it("rejects non-UUIDs and unexpected queries before upstream fetch", async () => {
    const { GET } = await import("./route");
    const invalid = await GET(
      new NextRequest("http://shell.test/api/enterprises/not-a-uuid/eligible-providers", {
        headers: { authorization: "Bearer test-access-token" },
      }),
      { params: Promise.resolve({ path: ["not-a-uuid", "eligible-providers"] }) },
    );
    const query = await GET(
      new NextRequest(`http://shell.test/api/enterprises/${enterpriseId}/eligible-providers?tenant_id=other`, {
        headers: { authorization: "Bearer test-access-token" },
      }),
      { params: Promise.resolve({ path: [enterpriseId, "eligible-providers"] }) },
    );

    expect(invalid.status).toBe(403);
    expect(query.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
