import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const shellOrigin = "https://marketplace.example.test";
const backendBase = "https://marketplace.example.test/api/v1";
const productId = "550e8400-e29b-41d4-a716-446655440000";
const fetchMock = vi.fn<typeof fetch>();

interface ProductRouteContext {
  params: Promise<{ path?: string[] }>;
}

interface RequestOptions {
  readonly body?: BodyInit;
  readonly contentType?: string;
  readonly headers?: HeadersInit;
  readonly query?: string;
}

function routeContext(path: string[] = []): ProductRouteContext {
  return { params: Promise.resolve({ path }) };
}

function productRequest(method: string, options: RequestOptions = {}): NextRequest {
  const headers = new Headers(options.headers);
  if (!headers.has("Origin")) headers.set("Origin", shellOrigin);
  if (options.contentType) headers.set("Content-Type", options.contentType);
  const bodyOptions = options.body === undefined ? {} : { body: options.body };
  return new NextRequest(
    `http://shell.test/api/v1/products${options.query ?? ""}`,
    { method, headers, ...bodyOptions },
  );
}

function textBody(body: BodyInit | null | undefined): string {
  if (body instanceof ArrayBuffer) return new TextDecoder().decode(body);
  throw new Error("Expected the product proxy to forward a bounded ArrayBuffer body.");
}

describe("Shell product read BFF", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("BACKEND_API_URL", "");
    vi.stubEnv("CHAT_API_BASE_URL", backendBase);
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SHELL_ORIGIN", shellOrigin);
    vi.stubEnv("GEO_COUNTRY_HEADER", "X-Edge-Country");
    fetchMock.mockReset();
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ id: productId }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards product creation with auth, cookies, content type, and bounded body", async () => {
    const { POST } = await import("./route");
    const payload = JSON.stringify({ product_name: "Clinical support kit" });
    const response = await POST(
      productRequest("POST", {
        body: payload,
        contentType: "application/json; charset=utf-8",
        headers: {
          authorization: "Bearer product-token",
          cookie: "access_token=cookie-token; csrf_token=opaque",
        },
      }),
      routeContext(),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      `${backendBase}/products/`,
      expect.objectContaining({ method: "POST", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1];
    const forwardedHeaders = new Headers(init?.headers);
    expect(forwardedHeaders.get("authorization")).toBe("Bearer product-token");
    expect(forwardedHeaders.get("cookie")).toBe("access_token=cookie-token; csrf_token=opaque");
    expect(forwardedHeaders.get("content-type")).toBe("application/json; charset=utf-8");
    expect(textBody(init?.body)).toBe(payload);
  });

  it("forwards product updates by UUID using PUT", async () => {
    const { PUT } = await import("./route");
    const payload = JSON.stringify({ product_status: false });
    const response = await PUT(
      productRequest("PUT", {
        body: payload,
        contentType: "application/json; charset=utf-8",
        headers: { cookie: "access_token=cookie-token" },
      }),
      routeContext([productId]),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      `${backendBase}/products/${productId}`,
      expect.objectContaining({ method: "PUT", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1];
    const forwardedHeaders = new Headers(init?.headers);
    expect(forwardedHeaders.get("authorization")).toBe("Bearer cookie-token");
    expect(forwardedHeaders.get("cookie")).toBe("access_token=cookie-token");
    expect(forwardedHeaders.get("content-type")).toBe("application/json; charset=utf-8");
    expect(textBody(init?.body)).toBe(payload);
  });

  it("forwards multipart media uploads with their original boundary and body", async () => {
    const { POST } = await import("./route");
    const boundary = "product-upload-boundary";
    const body = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="kit.jpg"\r\nContent-Type: image/jpeg\r\n\r\nimage-bytes\r\n--${boundary}--\r\n`;
    const contentType = `multipart/form-data; boundary=${boundary}`;
    const response = await POST(
      productRequest("POST", {
        body,
        contentType,
        headers: { authorization: "Bearer product-token" },
      }),
      routeContext(["upload"]),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      `${backendBase}/products/upload`,
      expect.objectContaining({ method: "POST", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("content-type")).toBe(contentType);
    expect(textBody(init?.body)).toBe(body);
  });

  it("rejects unlisted, traversing, invalid-ID, and mismatched method paths", async () => {
    const { POST, PUT } = await import("./route");
    const responses: Promise<Response>[] = [
      POST(productRequest("POST"), routeContext([productId])),
      POST(productRequest("POST"), routeContext(["categories"])),
      POST(productRequest("POST"), routeContext(["%2e%2e"])),
      POST(productRequest("POST"), routeContext(["%2fetc"])),
      PUT(
        productRequest("PUT", { body: "{}", contentType: "application/json" }),
        routeContext(["not-a-uuid"]),
      ),
      PUT(
        productRequest("PUT", { body: "{}", contentType: "application/json" }),
        routeContext(["upload"]),
      ),
    ];

    for (const response of responses) {
      expect((await response).status).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects mutation query parameters and untrusted origins", async () => {
    const { POST } = await import("./route");
    const queryResponse = await POST(
      productRequest("POST", {
        body: "{}",
        contentType: "application/json",
        query: "?redirect=https://attacker.example",
      }),
      routeContext(),
    );
    const untrustedOrigin = productRequest("POST", {
      body: "{}",
      contentType: "application/json",
      headers: { origin: "https://attacker.example" },
    });
    const originResponse = await POST(untrustedOrigin, routeContext());

    expect(queryResponse.status).toBe(400);
    expect(originResponse.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unsafe mutation content types before upstream fetch", async () => {
    const { POST, PUT } = await import("./route");
    const plainTextResponse = await POST(
      productRequest("POST", {
        body: "product",
        contentType: "text/plain",
        headers: { authorization: "Bearer product-token" },
      }),
      routeContext(),
    );
    const formEncodedResponse = await PUT(
      productRequest("PUT", {
        body: "product_name=kit",
        contentType: "application/x-www-form-urlencoded",
        headers: { authorization: "Bearer product-token" },
      }),
      routeContext([productId]),
    );

    expect(plainTextResponse.status).toBe(415);
    expect(formEncodedResponse.status).toBe(415);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects oversized JSON and media bodies before upstream fetch", async () => {
    const { POST } = await import("./route");
    const jsonResponse = await POST(
      productRequest("POST", {
        body: "{}",
        contentType: "application/json",
        headers: {
          authorization: "Bearer product-token",
          "content-length": String(1024 * 1024 + 1),
        },
      }),
      routeContext(),
    );
    const mediaResponse = await POST(
      productRequest("POST", {
        body: "small body",
        contentType: "multipart/form-data; boundary=test-boundary",
        headers: {
          authorization: "Bearer product-token",
          "content-length": String(26 * 1024 * 1024 + 1),
        },
      }),
      routeContext(["upload"]),
    );

    expect(jsonResponse.status).toBe(413);
    expect(jsonResponse.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await jsonResponse.json()).toMatchObject({ code: "REQUEST_TOO_LARGE" });
    expect(mediaResponse.status).toBe(413);
    expect(mediaResponse.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await mediaResponse.json()).toMatchObject({ code: "REQUEST_TOO_LARGE" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enforces the JSON limit while reading a streamed request body", async () => {
    const { POST } = await import("./route");
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(1024 * 1024));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    });
    const request = new NextRequest("http://shell.test/api/v1/products", {
      method: "POST",
      headers: {
        Origin: shellOrigin,
        Authorization: "Bearer product-token",
        "Content-Type": "application/json",
      },
      body,
      duplex: "half",
    });
    const response = await POST(request, routeContext());

    expect(response.status).toBe(413);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards display and country queries with all buyer geo headers and no-store response caching", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest(
      "http://shell.test/api/v1/products?display_currency=EUR&country=IN",
      {
        headers: {
          "CF-IPCountry": "IN",
          "CloudFront-Viewer-Country": "US",
          "X-Country-Code": "FR",
          "X-Edge-Country": "CA",
        },
      },
    );
    const response = await GET(request, routeContext());

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      `${backendBase}/products/?display_currency=EUR&country=IN`,
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.get("CF-IPCountry")).toBe("IN");
    expect(headers.get("CloudFront-Viewer-Country")).toBe("US");
    expect(headers.get("X-Country-Code")).toBe("FR");
    expect(headers.get("X-Edge-Country")).toBe("CA");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Vary")).toContain("CF-IPCountry");
    expect(response.headers.get("Vary")).toContain("CloudFront-Viewer-Country");
    expect(response.headers.get("Vary")).toContain("X-Country-Code");
    expect(response.headers.get("Vary")).toContain("X-Edge-Country");
  });

  it("normalizes lowercase country queries and rejects invalid country values", async () => {
    const { GET } = await import("./route");
    const normalized = await GET(
      new NextRequest("http://shell.test/api/v1/products?country=in"),
      routeContext(),
    );
    const invalid = await GET(
      new NextRequest("http://shell.test/api/v1/products?country=invalid"),
      routeContext(),
    );

    expect(normalized.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      `${backendBase}/products/?country=IN`,
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
    expect(invalid.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards detail reads and rejects unlisted or traversal paths", async () => {
    const { GET } = await import("./route");
    const id = "550e8400-e29b-41d4-a716-446655440000";
    const detail = await GET(
      new NextRequest(`http://shell.test/api/v1/products/${id}?country=US`),
      routeContext([id]),
    );
    const blocked = await GET(
      new NextRequest("http://shell.test/api/v1/products/upload"),
      routeContext(["upload"]),
    );
    const traversal = await GET(
      new NextRequest("http://shell.test/api/v1/products/../payments"),
      routeContext(["..", "payments"]),
    );

    expect(detail.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      `https://marketplace.example.test/api/v1/products/${id}?country=US`,
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(blocked.status).toBe(403);
    expect(traversal.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
