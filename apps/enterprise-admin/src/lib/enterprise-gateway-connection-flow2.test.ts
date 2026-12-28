import { describe, expect, it } from "vitest";

import { CommerceApiError } from "@ihp/commerce";

import {
  getStripeGatewayErrorKey,
  normalizeStripeGatewayConnectionResponse,
  validateStripeConnectCountry,
} from "./enterprise-gateway-connection";

describe("Stripe Connect contract handling", () => {
  it("accepts only uppercase ISO alpha-2 country codes", () => {
    expect(validateStripeConnectCountry("US")).toEqual({ value: "US" });
    expect(validateStripeConnectCountry("IN")).toEqual({ value: "IN" });
    expect(validateStripeConnectCountry("us")).toEqual({ error: "invalid_country_code" });
    expect(validateStripeConnectCountry("ZZ")).toEqual({ error: "invalid_country_code" });
    expect(validateStripeConnectCountry("USA")).toEqual({ error: "invalid_country_code" });
  });

  it("supports either documented onboarding URL field", () => {
    expect(normalizeStripeGatewayConnectionResponse({ onboarding_url: "https://connect.example/onboarding" }).onboardingUrl)
      .toBe("https://connect.example/onboarding");
    expect(normalizeStripeGatewayConnectionResponse({ url: "https://connect.example/refresh" }).onboardingUrl)
      .toBe("https://connect.example/refresh");
    expect(normalizeStripeGatewayConnectionResponse({ url: "javascript:alert(1)" }).onboardingUrl).toBeNull();
  });

  it("preserves refresh status and requirements plus safe onboarding expiry", () => {
    expect(normalizeStripeGatewayConnectionResponse({
      status: "pending",
      account_id: "acct_123",
      requirements_due: ["business verification", "", null],
      expires_at: "2026-12-27T15:00:00Z",
    })).toEqual({
      onboardingUrl: null,
      statusMessage: "pending",
      status: "pending",
      accountId: "acct_123",
      requirementsDue: ["business verification"],
      expiresAt: "2026-12-27T15:00:00Z",
    });
    expect(normalizeStripeGatewayConnectionResponse({ expires_at: "not-a-date" }).expiresAt).toBeNull();
    expect(normalizeStripeGatewayConnectionResponse({ expires_at: 1790000000 }).expiresAt)
      .toBe(new Date(1790000000 * 1000).toISOString());
  });

  it("maps authentication, permission, missing-resource, validation, and provider failures", () => {
    expect(getStripeGatewayErrorKey(new CommerceApiError(401, "Expired"), "connect")).toBe("stripeGatewaySessionExpired");
    expect(getStripeGatewayErrorKey(new CommerceApiError(403, "Denied"), "connect")).toBe("stripeGatewayPermissionDenied");
    expect(getStripeGatewayErrorKey(new CommerceApiError(404, "Missing"), "connect")).toBe("stripeGatewayNotFound");
    expect(getStripeGatewayErrorKey(new CommerceApiError(404, "Missing"), "refresh")).toBe("stripeRefreshConnectionMissing");
    expect(getStripeGatewayErrorKey(new CommerceApiError(422, "Invalid"), "connect")).toBe("stripeGatewayInvalidRequest");
    expect(getStripeGatewayErrorKey(new CommerceApiError(503, "Unavailable"), "connect")).toBe("stripeGatewayUnavailable");
  });

  it("recognizes Stripe Connect enablement/signup errors from the structured or message payload", () => {
    expect(getStripeGatewayErrorKey(
      new CommerceApiError(502, "You can only create new accounts if you have signed up for Connect"),
      "connect",
    )).toBe("stripeConnectPlatformNotEnabled");
    expect(getStripeGatewayErrorKey(
      new CommerceApiError(502, "Provider rejected request", { code: "ENABLE_CONNECT_REQUIRED" }),
      "connect",
    )).toBe("stripeConnectPlatformNotEnabled");
  });
});
