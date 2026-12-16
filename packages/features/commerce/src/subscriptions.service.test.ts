import assert from "node:assert/strict";
import test from "node:test";

import {
  cancelBillingSubscription,
  completeBillingServiceCycle,
  getBillingSubscription,
  listBillingSubscriptionHistory,
} from "./subscriptions.service.ts";

const SUBSCRIPTION_ID = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
const CYCLE_ID = "56fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

test("subscription details and history use the backend detail routes", async () => {
  const requests: string[] = [];
  await getBillingSubscription(SUBSCRIPTION_ID, {
    baseUrl: "/api/enterprise-commerce",
    fetcher: async (input) => {
      requests.push(String(input));
      return Response.json({ id: SUBSCRIPTION_ID, plan_id: "plan", status: "active" });
    },
  });
  const history = await listBillingSubscriptionHistory(SUBSCRIPTION_ID, { offset: 25, limit: 50 }, {
    baseUrl: "/api/enterprise-commerce",
    fetcher: async (input) => {
      requests.push(String(input));
      return Response.json({ items: [], total: 0 });
    },
  });

  assert.deepEqual(requests, [
    `/api/enterprise-commerce/billing/subscriptions/${SUBSCRIPTION_ID}`,
    `/api/enterprise-commerce/billing/subscriptions/${SUBSCRIPTION_ID}/history?offset=25&limit=50`,
  ]);
  assert.deepEqual(history, { items: [], total: 0 });
});

test("subscription cancellation and service-cycle completion use the scoped action routes", async () => {
  const requests: Array<{ url: string; method: string; body: string }> = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), method: String(init?.method), body: String(init?.body ?? "") });
    return Response.json({ id: SUBSCRIPTION_ID, status: "active" });
  };
  await cancelBillingSubscription(SUBSCRIPTION_ID, { at_period_end: true }, {
    baseUrl: "/api/enterprise-commerce",
    fetcher,
  });
  await completeBillingServiceCycle(CYCLE_ID, {
    baseUrl: "/api/enterprise-commerce",
    fetcher,
  });

  assert.deepEqual(requests, [
    {
      url: `/api/enterprise-commerce/billing/subscriptions/${SUBSCRIPTION_ID}/cancel`,
      method: "POST",
      body: JSON.stringify({ at_period_end: true }),
    },
    {
      url: `/api/enterprise-commerce/subscription-cycles/${CYCLE_ID}/complete`,
      method: "POST",
      body: "{}",
    },
  ]);
});
