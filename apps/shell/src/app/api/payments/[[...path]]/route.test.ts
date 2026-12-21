import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Shell payment BFF", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("BACKEND_API_URL", "");
    vi.stubEnv("CHAT_API_BASE_URL", "https://marketplace.example.test/api/v1/");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    fetchMock.mockReset();
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ payment: { id: "payment-1" } }), {
        status: 201,
        headers: { "content-type": "application/json" },
      })),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards the authenticated payment request and idempotency key", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://shell.test/api/payments", {
        method: "POST",
        headers: {
          authorization: "Bearer test-access-token",
          "content-type": "application/json",
          "Idempotency-Key": "checkout-attempt-1",
        },
        body: JSON.stringify({ purchase_type: "provider_verification" }),
      }),
      { params: Promise.resolve({ path: undefined }) },
    );

    expect(response.status).toBe(201);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://marketplace.example.test/api/v1/payments",
      expect.objectContaining({ method: "POST", cache: "no-store" }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer test-access-token",
    );
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe(
      "checkout-attempt-1",
    );
  });

  it("allows only quote, create, and payment verification paths and blocks admin-only gateway status", async () => {
    const { GET, POST } = await import("./route");
    const quote = await POST(
      new NextRequest("http://shell.test/api/payments/quote", {
        method: "POST",
        headers: { authorization: "Bearer test-access-token" },
        body: "{}",
      }),
      { params: Promise.resolve({ path: ["quote"] }) },
    );
    const verification = await POST(
      new NextRequest("http://shell.test/api/payments/payment-1/verify", {
        method: "POST",
        headers: { authorization: "Bearer test-access-token" },
        body: "{}",
      }),
      { params: Promise.resolve({ path: ["payment-1", "verify"] }) },
    );
    const status = await GET(
      new NextRequest("http://shell.test/api/payments/gateway/status", {
        headers: { authorization: "Bearer test-access-token" },
      }),
      { params: Promise.resolve({ path: ["gateway", "status"] }) },
    );
    expect(quote.status).toBe(201);
    expect(verification.status).toBe(201);
    expect(status.status).toBe(403);

    const blocked = await POST(
      new NextRequest("http://shell.test/api/payments/1/refund", {
        method: "POST",
        headers: { authorization: "Bearer test-access-token" },
        body: "{}",
      }),
      { params: Promise.resolve({ path: ["1", "refund"] }) },
    );
    expect(blocked.status).toBe(403);
  });

  it("rejects requests without authentication", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://shell.test/api/payments/quote", {
        method: "POST",
        body: "{}",
      }),
      { params: Promise.resolve({ path: ["quote"] }) },
    );
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
