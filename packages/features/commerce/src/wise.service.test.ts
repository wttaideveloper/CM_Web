import assert from "node:assert/strict";
import { test } from "vitest";

import { createWiseSweep, updateWiseSettings } from "./wise.service.ts";

test("Wise settings serialization preserves explicit null reset values", async () => {
  let serializedBody: string | null = null;
  await updateWiseSettings(
    { wise_account_country: null, wise_target_sweep_currency: null, wise_funding_mode: "manual" },
    {
      baseUrl: "/wise-test",
      fetcher: async (_input, init) => {
        serializedBody = typeof init?.body === "string" ? init.body : null;
        return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
      },
    },
  );
  assert.deepEqual(JSON.parse(serializedBody ?? "null"), {
    wise_account_country: null,
    wise_target_sweep_currency: null,
    wise_funding_mode: "manual",
  });
});

test("Wise sweep request forwards a fresh idempotency key and preserves decimal strings", async () => {
  let requestHeaders: HeadersInit | undefined;
  let serializedBody: string | null = null;
  await createWiseSweep(
    { source_account_id: "balance_123", amount: "9007199254740993.01", quote_key: "quote-once" },
    "wise-sweep-attempt-1",
    {
      baseUrl: "/wise-test",
      fetcher: async (_input, init) => {
        requestHeaders = init?.headers;
        serializedBody = typeof init?.body === "string" ? init.body : null;
        return new Response("{}", { status: 201, headers: { "content-type": "application/json" } });
      },
    },
  );
  assert.equal(new Headers(requestHeaders).get("Idempotency-Key"), "wise-sweep-attempt-1");
  assert.deepEqual(JSON.parse(serializedBody ?? "null"), {
    source_account_id: "balance_123",
    amount: "9007199254740993.01",
    quote_key: "quote-once",
  });
});
