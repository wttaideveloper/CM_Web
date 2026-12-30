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
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      code: "SERVICE_NOT_CONFIGURED",
      message: "Backend API is not configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects oversized upload Content-Length before reading or forwarding the body", async () => {
    vi.stubEnv("PROVIDER_DOCUMENT_MAX_MB", "1");
    vi.stubEnv("PROVIDER_VIDEO_MAX_MB", "1");
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest(
        "http://shell.test/api/physicians/documents",
        {
          method: "POST",
          headers: {
            authorization: "Bearer test-access-token",
            "content-type": "multipart/form-data; boundary=test-boundary",
            "content-length": String(2 * 1024 * 1024 + 1),
          },
        },
      ),
      { params: Promise.resolve({ path: ["documents"] }) },
    );

    expect(response.status).toBe(413);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      detail: {
        code: "DOCUMENT_TOO_LARGE",
        message: "The request body exceeds the allowed size limit.",
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops forwarding a document upload when its streamed body exceeds the cap", async () => {
    vi.stubEnv("PROVIDER_DOCUMENT_MAX_MB", "1");
    vi.stubEnv("PROVIDER_VIDEO_MAX_MB", "1");
    let pulls = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls <= 40) {
          controller.enqueue(new Uint8Array(64 * 1024));
        } else {
          controller.close();
        }
      },
      cancel() {
        cancelled = true;
      },
    });
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://shell.test/api/physicians/documents", {
        method: "POST",
        headers: {
          authorization: "Bearer test-access-token",
          "content-type": "multipart/form-data; boundary=test-boundary",
        },
        body,
        duplex: "half",
      }),
      { params: Promise.resolve({ path: ["documents"] }) },
    );

    expect(response.status).toBe(413);
    expect(pulls).toBeGreaterThanOrEqual(33);
    expect(pulls).toBeLessThanOrEqual(34);
    expect(cancelled).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards a document upload within the file limit and multipart allowance", async () => {
    vi.stubEnv("PROVIDER_DOCUMENT_MAX_MB", "1");
    const uploadBytes = new Uint8Array(1024 * 1024 + 64 * 1024);
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://shell.test/api/physicians/documents", {
        method: "POST",
        headers: {
          authorization: "Bearer test-access-token",
          "content-type": "multipart/form-data; boundary=test-boundary",
        },
        body: uploadBytes,
      }),
      { params: Promise.resolve({ path: ["documents"] }) },
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.body).toBeInstanceOf(ArrayBuffer);
    expect((init?.body as ArrayBuffer).byteLength).toBe(uploadBytes.byteLength);
    expect(new Headers(init?.headers).get("content-type")).toContain(
      "multipart/form-data; boundary=test-boundary",
    );
  });

  it("forwards normal bounded draft JSON bodies unchanged", async () => {
    const payload = JSON.stringify({ full_name: "Alex Provider" });
    const { PUT } = await import("./route");
    const response = await PUT(
      new NextRequest("http://shell.test/api/physicians/applications/me", {
        method: "PUT",
        headers: {
          authorization: "Bearer test-access-token",
          "content-type": "application/json",
        },
        body: payload,
      }),
      { params: Promise.resolve({ path: ["applications", "me"] }) },
    );

    expect(response.status).toBe(200);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toBe(payload);
    expect(new Headers(init?.headers).get("content-type")).toBe(
      "application/json",
    );
  });

  it("allowlists active form query parameters and filters unknown parameters", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest(
        "http://shell.test/api/physicians/form-configuration/active?profession=physician&country=IN&specialty=&domain=fitness&pillar=wellness&extra=secret",
        { headers: { authorization: "Bearer test-access-token" } },
      ),
      { params: Promise.resolve({ path: ["form-configuration", "active"] }) },
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/physicians/form-configuration/active?profession=physician&country=IN&specialty=&domain=fitness&pillar=wellness",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("accepts UUIDv7 historical form routes and rejects malformed IDs", async () => {
    const { GET } = await import("./route");
    const validId = "01944c5e-7a2b-7c3d-8e4f-123456789abc";
    const valid = await GET(
      new NextRequest(
        `http://shell.test/api/physicians/applications/${validId}/form-configuration`,
        { headers: { authorization: "Bearer test-access-token" } },
      ),
      {
        params: Promise.resolve({
          path: ["applications", validId, "form-configuration"],
        }),
      },
    );
    expect(valid.status).toBe(200);

    const invalid = await GET(
      new NextRequest(
        "http://shell.test/api/physicians/applications/not-a-uuid/form-configuration",
        { headers: { authorization: "Bearer test-access-token" } },
      ),
      {
        params: Promise.resolve({
          path: ["applications", "not-a-uuid", "form-configuration"],
        }),
      },
    );
    expect(invalid.status).toBe(403);
  });

  it("rejects query parameters on historical form routes before fetch", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new NextRequest(
        "http://shell.test/api/physicians/applications/01944c5e-7a2b-7c3d-8e4f-123456789abc/form-configuration?unexpected=true",
        { headers: { authorization: "Bearer test-access-token" } },
      ),
      {
        params: Promise.resolve({
          path: [
            "applications",
            "01944c5e-7a2b-7c3d-8e4f-123456789abc",
            "form-configuration",
          ],
        }),
      },
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the default 100 MB video upload bound when PROVIDER_VIDEO_MAX_MB is unset", async () => {
    vi.stubEnv("PROVIDER_DOCUMENT_MAX_MB", "10");
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://shell.test/api/physicians/documents", {
        method: "POST",
        headers: {
          authorization: "Bearer test-access-token",
          "content-type": "multipart/form-data; boundary=test-boundary",
          "content-length": String(60 * 1024 * 1024),
        },
      }),
      { params: Promise.resolve({ path: ["documents"] }) },
    );
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects document upload bodies beyond the default 100 MB video bound", async () => {
    vi.stubEnv("PROVIDER_DOCUMENT_MAX_MB", "10");
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://shell.test/api/physicians/documents", {
        method: "POST",
        headers: {
          authorization: "Bearer test-access-token",
          "content-type": "multipart/form-data; boundary=test-boundary",
          "content-length": String(102 * 1024 * 1024),
        },
      }),
      { params: Promise.resolve({ path: ["documents"] }) },
    );

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
