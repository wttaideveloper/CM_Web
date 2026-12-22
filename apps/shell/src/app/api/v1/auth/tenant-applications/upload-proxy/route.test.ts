import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const applicationId = "12a8e505-dc10-40f0-bc97-cbe9d4a1c702";
const userId = "adfff0b6-aec3-4bb3-b304-f2a92a707f77";
const storageKey = `tenant-applications/${applicationId}/business_registration/proof.pdf`;
const shellOrigin = "https://marketplace.example.test";
const uploadOrigin = "https://uploads.example.test";
const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
}

function createRequest(
  origin = shellOrigin,
  fileSize = "3",
  body = "pdf",
  cookie: string | null = "access_token=test-token",
): NextRequest {
  const headers = new Headers({
    Origin: origin,
    "Content-Type": "application/pdf",
    "X-Tenant-Application-Id": applicationId,
    "X-Tenant-User-Id": userId,
    "X-Document-Type": "business_registration",
    "X-File-Name": "proof.pdf",
    "X-File-Size-Bytes": fileSize,
  });
  if (cookie) headers.set("Cookie", cookie);

  return new NextRequest(`${shellOrigin}/api/v1/auth/tenant-applications/upload-proxy`, {
    method: "POST",
    headers,
    body,
  });
}

describe("tenant application upload route", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("AUTH_API_BASE_URL", "https://api.example.test");
    vi.stubEnv("NEXT_PUBLIC_SHELL_ORIGIN", shellOrigin);
    vi.stubEnv("NEXT_PUBLIC_TENANT_APPLICATION_UPLOAD_ORIGIN", uploadOrigin);
    vi.stubEnv("NODE_ENV", "production");
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("initializes, streams to the configured storage origin, and completes the upload", async () => {
    const uploadUrl = `${uploadOrigin}/${storageKey}?Signature=temporary`;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        data: { uploadUrl, storageKey, documentType: "business_registration", expiresInSeconds: 300 },
      }))
      .mockImplementationOnce(async (_input, init) => {
        const uploadedBody = await new Response(init?.body).arrayBuffer();
        expect(uploadedBody.byteLength).toBe(3);
        return new Response(null, { status: 200 });
      })
      .mockResolvedValueOnce(jsonResponse({ data: { id: applicationId, documents: [] } }));

    const { POST } = await import("./route");
    const response = await POST(createRequest());
    const responseBody = await response.json();

    expect(response.status).toBe(200);
    expect(responseBody).toEqual({ data: { id: applicationId, documents: [] } });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [initUrl, initRequest] = fetchMock.mock.calls[0]!;
    expect(String(initUrl)).toBe(`https://api.example.test/api/v1/auth/tenant-applications/${applicationId}/documents/upload/init?userId=${userId}`);
    expect(new Headers(initRequest?.headers).get("authorization")).toBe("Bearer test-token");
    expect(new Headers(initRequest?.headers).get("cookie")).toBe("access_token=test-token");

    const [storageUrl, storageRequest] = fetchMock.mock.calls[1]!;
    expect(String(storageUrl)).toBe(uploadUrl);
    expect(storageRequest?.method).toBe("PUT");
    expect(new Headers(storageRequest?.headers).get("content-length")).toBe("3");
    expect(new Headers(storageRequest?.headers).has("authorization")).toBe(false);

    const [completeUrl] = fetchMock.mock.calls[2]!;
    expect(String(completeUrl)).toBe(`https://api.example.test/api/v1/auth/tenant-applications/${applicationId}/documents/upload/complete?userId=${userId}`);
    expect(JSON.stringify(responseBody)).not.toContain("Signature");
  });

  it("supports pre-login registration uploads without an access-token cookie", async () => {
    const uploadUrl = `${uploadOrigin}/${storageKey}?Signature=temporary`;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        data: { uploadUrl, storageKey, documentType: "business_registration", expiresInSeconds: 300 },
      }))
      .mockImplementationOnce(async (_input, init) => {
        await new Response(init?.body).arrayBuffer();
        return new Response(null, { status: 200 });
      })
      .mockResolvedValueOnce(jsonResponse({ data: { id: applicationId, documents: [] } }));

    const { POST } = await import("./route");
    const response = await POST(createRequest(shellOrigin, "3", "pdf", null));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [, initRequest] = fetchMock.mock.calls[0]!;
    expect(new Headers(initRequest?.headers).has("authorization")).toBe(false);
    expect(new Headers(initRequest?.headers).has("cookie")).toBe(false);
  });

  it("rejects a streamed body that differs from its declared size", async () => {
    const uploadUrl = `${uploadOrigin}/${storageKey}?Signature=temporary`;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        data: { uploadUrl, storageKey, documentType: "business_registration", expiresInSeconds: 300 },
      }))
      .mockImplementationOnce(async (_input, init) => {
        await new Response(init?.body).arrayBuffer();
        return new Response(null, { status: 200 });
      });

    const { POST } = await import("./route");
    const response = await POST(createRequest(shellOrigin, "4", "pdf"));

    expect(response.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects foreign origins before making upstream requests", async () => {
    const { POST } = await import("./route");
    const response = await POST(createRequest("https://attacker.example.test"));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
