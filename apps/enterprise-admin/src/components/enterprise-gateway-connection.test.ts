import assert from "node:assert/strict";
import test from "node:test";

import {
  getStripeGatewayErrorKey,
  normalizeStripeGatewayConnectionResponse,
  validateStripeConnectCountry,
} from "../lib/enterprise-gateway-connection";
import { CommerceApiError } from "@ihp/commerce";

test("validateStripeConnectCountry accepts uppercase ISO-like 2-letter codes and rejects invalid values", () => {
  assert.deepEqual(validateStripeConnectCountry("us"), { error: "invalid_country_code" });
  assert.deepEqual(validateStripeConnectCountry(" IN "), { value: "IN" });
  assert.deepEqual(validateStripeConnectCountry("U1"), { error: "invalid_country_code" });
  assert.deepEqual(validateStripeConnectCountry("USA"), { error: "invalid_country_code" });
});

test("normalizeStripeGatewayConnectionResponse returns only safe https onboarding URLs", () => {
  assert.deepEqual(normalizeStripeGatewayConnectionResponse({ onboarding_url: "https://connect.stripe.test/setup", status: "pending" }), {
    onboardingUrl: "https://connect.stripe.test/setup",
    statusMessage: "pending",
    status: "pending",
    accountId: null,
    requirementsDue: [],
    expiresAt: null,
  });
  assert.deepEqual(normalizeStripeGatewayConnectionResponse({ url: "javascript:alert(1)", message: "bad" }), {
    onboardingUrl: null,
    statusMessage: "bad",
    status: null,
    accountId: null,
    requirementsDue: [],
    expiresAt: null,
  });
});

test("Stripe Connect errors map provider setup failures to safe, actionable messages", () => {
  const providerError = new CommerceApiError(
    400,
    "You can only create new accounts if you've signed up for Connect. Enable Connect in Stripe.",
  );
  assert.equal(getStripeGatewayErrorKey(providerError, "connect"), "stripeConnectPlatformNotEnabled");
  assert.equal(getStripeGatewayErrorKey(new CommerceApiError(401, "expired"), "connect"), "stripeGatewaySessionExpired");
  assert.equal(getStripeGatewayErrorKey(new CommerceApiError(403, "denied"), "refresh"), "stripeGatewayPermissionDenied");
  assert.equal(getStripeGatewayErrorKey(new CommerceApiError(404, "Gateway connection not found"), "refresh"), "stripeRefreshConnectionMissing");
  assert.equal(getStripeGatewayErrorKey(new CommerceApiError(404, "Gateway connection not found"), "connect"), "stripeGatewayNotFound");
  assert.equal(getStripeGatewayErrorKey(new CommerceApiError(422, "invalid"), "connect"), "stripeGatewayInvalidRequest");
  assert.equal(getStripeGatewayErrorKey(new CommerceApiError(503, "provider response"), "refresh"), "stripeGatewayUnavailable");
  assert.equal(getStripeGatewayErrorKey(new Error("provider internals"), "connect"), "stripeConnectFailed");
});
