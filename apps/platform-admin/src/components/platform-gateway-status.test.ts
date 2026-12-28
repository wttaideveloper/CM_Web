import assert from "node:assert/strict";
import test from "node:test";

async function getGatewayHelpers() {
  return import(new URL("./platform-gateway-status.ts", import.meta.url).href);
}

test("gateway status mapping preserves authoritative provider and webhook fields without secrets", async () => {
  const { mapGatewayStatus } = await getGatewayHelpers();
  const view = mapGatewayStatus({
    editable: false,
    edit_note: "Managed by the platform service",
    active_gateway: "razorpay",
    active_mode: "live",
    base_currency: "INR",
    assigned_businesses: { razorpay: 3 },
    providers: [{
      provider: "razorpay",
      active: true,
      configured: true,
      mode: "live",
      webhook_secret_set: true,
      webhook_url: "https://example.test/webhook",
      webhook_events: ["payment_intent.amount_capturable_updated"],
    }],
    warnings: ["Review webhook delivery"],
  });

  assert.equal(view.activeGateway, "razorpay");
  assert.equal(view.activeMode, "live");
  assert.equal(view.editable, false);
  assert.equal(view.baseCurrency, "INR");
  assert.equal(view.providers[0]?.isConfigured, true);
  assert.equal(view.providers[0]?.webhookVerificationConfigured, true);
  assert.equal(view.providers[0]?.publishableKeySet, null);
  assert.equal(view.providers[0]?.assignedBusinesses, 3);
  assert.deepEqual(view.providers[0]?.webhookEvents, ["payment_intent.amount_capturable_updated"]);
  assert.deepEqual(view.warnings, ["generalSetupReview"]);
});

test("gateway status mapping handles unknown providers and missing optional fields honestly", async () => {
  const { mapGatewayStatus } = await getGatewayHelpers();
  const view = mapGatewayStatus({
    active_gateway: "future_gateway",
    providers: [{ provider: "future_gateway", active: null, configured: null, webhook_secret_set: null, webhook_url: null, webhook_events: null }],
    warnings: null,
  });

  assert.equal(view.activeGateway, "future_gateway");
  assert.equal(view.providers[0]?.isPlatformDefault, null);
  assert.equal(view.providers[0]?.isConfigured, null);
  assert.equal(view.providers[0]?.webhookVerificationConfigured, null);
  assert.equal(view.providers[0]?.webhookUrl, null);
  assert.deepEqual(view.warnings, []);
  assert.equal((await getGatewayHelpers()).getGatewayProviderNameKey("future_gateway"), "gateway.otherProvider");
});

test("webhook URL copy is offered only for absolute HTTP(S) addresses", async () => {
  const { isAbsoluteHttpUrl } = await getGatewayHelpers();
  assert.equal(isAbsoluteHttpUrl("https://api.example.test/api/v1/payments/webhook/stripe"), true);
  assert.equal(isAbsoluteHttpUrl("http://localhost:8000/api/v1/payments/webhook/stripe"), true);
  assert.equal(isAbsoluteHttpUrl("/api/v1/payments/webhook/stripe"), false);
  assert.equal(isAbsoluteHttpUrl("javascript:alert(1)"), false);
  assert.equal(isAbsoluteHttpUrl(null), false);
});

test("gateway warnings map to user-friendly categories without exposing source details", async () => {
  const { mapGatewayWarningToKey } = await getGatewayHelpers();
  assert.equal(mapGatewayWarningToKey("PUBLIC_API_BASE_URL is not set, so the webhook address shown is relative."), "webhookAddressIncomplete");
  assert.equal(mapGatewayWarningToKey("Stripe has no webhook secret, so its webhooks will be refused."), "webhookVerificationMissing");
  assert.equal(mapGatewayWarningToKey("The test gateway is active in production and will be refused."), "testGatewayProduction");
  assert.equal(mapGatewayWarningToKey("A live key is set while the server is in test mode."), "liveModeMismatch");
  assert.equal(mapGatewayWarningToKey("A test key is set while the server is in production mode."), "testModeMismatch");
  assert.equal(mapGatewayWarningToKey("New warning from a future server version"), "generalSetupReview");
});
