import { beforeEach, describe, expect, it, vi } from "vitest";

const { authenticatedFetchMock } = vi.hoisted(() => ({
  authenticatedFetchMock: vi.fn(),
}));

vi.mock("@ihp/auth", () => ({
  authenticatedFetch: authenticatedFetchMock,
}));

import {
  createVerificationPayment,
  getVerificationPaymentCheckout,
  getVerificationPaymentQuote,
  verifyVerificationPayment,
  type VerificationPaymentRequest,
} from "./provider-verification-payment";
import { parseProviderPaymentReturn } from "./useProviderVerificationPaymentReturn";

const request: VerificationPaymentRequest = {
  purchase_type: "provider_verification",
  purchase_id: "application-1",
  currency: "INR",
  billing: {
    name: "Provider",
    email: "provider@example.test",
    country: "IN",
    is_business: false,
  },
};

describe("provider verification payments", () => {
  beforeEach(() => {
    authenticatedFetchMock.mockReset();
  });

  it("requests and validates a gateway quote", async () => {
    authenticatedFetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          gateway: "stripe",
          quote_key: "quote-1",
          charge_currency: "INR",
          charge_total: "118.00",
          charge_tax: "18.00",
          description: "Verification",
        }),
        { status: 200 },
      ),
    );

    await expect(getVerificationPaymentQuote(request)).resolves.toMatchObject({
      gateway: "stripe",
      charge_total: "118.00",
    });
    expect(authenticatedFetchMock).toHaveBeenCalledWith(
      "/api/payments/quote",
      expect.objectContaining({ method: "POST", cache: "no-store" }),
    );
    expect(JSON.parse(authenticatedFetchMock.mock.calls[0][1].body)).toEqual(
      request,
    );
  });

  it("sends the idempotency key and parses payment creation", async () => {
    authenticatedFetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          payment: { id: "payment-1", status: "pending" },
          checkout: { gateway: "test", test_tokens: ["tok_success"] },
        }),
        { status: 201 },
      ),
    );

    await expect(
      createVerificationPayment(
        { ...request, quote_key: "quote-1", return_url: "https://shell.test/return" },
        "attempt-1",
      ),
    ).resolves.toMatchObject({ payment: { id: "payment-1" } });
    expect(authenticatedFetchMock.mock.calls[0][0]).toBe("/api/payments");
    expect(
      new Headers(authenticatedFetchMock.mock.calls[0][1].headers).get(
        "Idempotency-Key",
      ),
    ).toBe("attempt-1");
  });

  it("loads dynamic Stripe publishable and client parameters from checkout", async () => {
    authenticatedFetchMock.mockResolvedValue(
      new Response(JSON.stringify({
        payment: { id: "payment-1", status: "pending" },
        checkout: {
          gateway: "stripe",
          publishable_key: "pk_live_dynamic",
          client_secret: "pi_secret_dynamic",
          payment_intent_id: "pi_dynamic",
        },
      }), { status: 200 }),
    );

    await expect(getVerificationPaymentCheckout("payment-1")).resolves.toMatchObject({
      checkout: {
        gateway: "stripe",
        publishable_key: "pk_live_dynamic",
        client_secret: "pi_secret_dynamic",
        payment_intent_id: "pi_dynamic",
      },
    });
  });

  it("preserves shipping and incomplete-billing 422 details", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "SHIPPING_COUNTRY_REQUIRED", message: "Send a valid delivery country." },
      }), { status: 422 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "PRODUCT_NOT_SHIPPABLE", message: "This item cannot be shipped to US." },
      }), { status: 422 }));

    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({
      status: 422,
      code: "SHIPPING_COUNTRY_REQUIRED",
    });
    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({
      status: 422,
      code: "PRODUCT_NOT_SHIPPABLE",
    });
  });

  it("maps FastAPI billing validation arrays to a readable field error", async () => {
    authenticatedFetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: [
            {
              loc: ["body", "billing", "postal_code"],
              msg: "Field required",
              type: "missing",
            },
          ],
        }),
        { status: 422 },
      ),
    );

    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({
      status: 422,
      code: "BILLING_ADDRESS_INCOMPLETE",
      field: "postal_code",
      validationKind: "required",
      message: "Billing postal code is required.",
    });
  });

  it("maps tax and plain-text checkout exchange-rate 503 errors distinctly", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "unsupported_tax_country", message: "Tax is unsupported for ZZ." },
      }), { status: 422 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "tax_class_missing", message: "Tax class missing." },
      }), { status: 422 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "tax_calculation_unavailable", message: "Tax service unavailable." },
      }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: "The exchange rate for USD is out of date",
      }), { status: 503 }));

    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({ status: 422, code: "unsupported_tax_country" });
    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({ status: 422, code: "tax_class_missing" });
    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({ status: 503, code: "tax_calculation_unavailable" });
    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({
      status: 503,
      code: "CHECKOUT_EXCHANGE_RATE_UNAVAILABLE",
    });
  });

  it("maps structured quote expiration and invalidation errors", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "quote_expired", message: "The price shown has expired." },
      }), { status: 409 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "quote_invalidated", message: "The billing details changed." },
      }), { status: 409 }));

    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({
      status: 409,
      code: "quote_expired",
    });
    await expect(getVerificationPaymentQuote(request)).rejects.toMatchObject({
      status: 409,
      code: "quote_invalidated",
    });
  });

  it("URL-encodes the payment ID when verifying a gateway result", async () => {
    authenticatedFetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: "payment/1", status: "succeeded" }), {
        status: 200,
      }),
    );

    await expect(
      verifyVerificationPayment("payment/1", { test_token: "tok_success" }),
    ).resolves.toEqual({ id: "payment/1", status: "succeeded" });
    expect(authenticatedFetchMock.mock.calls[0][0]).toBe(
      "/api/payments/payment%2F1/verify",
    );
  });

  it("removes Stripe client secrets from the return URL while preserving unrelated parameters", () => {
    const url = new URL(
      "https://shell.test/onboarding/individual?tab=profile&provider_payment_return=1&payment_intent=pi_123&payment_intent_client_secret=secret&redirect_status=succeeded",
    );

    expect(parseProviderPaymentReturn(url)).toEqual({
      clientData: { payment_intent_id: "pi_123" },
      cancelled: false,
      cleanUrl: "/onboarding/individual?tab=profile",
    });
    expect(url.searchParams.has("payment_intent_client_secret")).toBe(false);
  });

  it("parses PayPal order returns without retaining gateway tokens in the URL", () => {
    const url = new URL(
      "https://shell.test/onboarding/individual?provider_payment_return=1&token=order-123&PayerID=buyer-1",
    );

    expect(parseProviderPaymentReturn(url)).toEqual({
      clientData: { order_id: "order-123" },
      cancelled: false,
      cleanUrl: "/onboarding/individual",
    });
    expect(url.searchParams.has("token")).toBe(false);
    expect(url.searchParams.has("PayerID")).toBe(false);
  });

  it("does not treat unrelated page visits as payment returns", () => {
    const url = new URL("https://shell.test/onboarding/individual?tab=profile");
    expect(parseProviderPaymentReturn(url)).toBeNull();
    expect(url.search).toBe("?tab=profile");
  });

  it("recognizes abandoned returns and removes their cancellation indicators", () => {
    const url = new URL(
      "https://shell.test/onboarding/individual?tab=profile&abandoned=true",
    );

    expect(parseProviderPaymentReturn(url)).toEqual({
      clientData: null,
      cancelled: true,
      cleanUrl: "/onboarding/individual?tab=profile",
    });
    expect(url.searchParams.has("abandoned")).toBe(false);
  });
});
