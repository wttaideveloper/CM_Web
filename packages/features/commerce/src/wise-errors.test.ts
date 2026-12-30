import assert from "node:assert/strict";
import { test } from "vitest";

import { readCommerceResponse } from "./commerce-response.ts";
import { mapWiseError } from "./wise-errors.ts";

test("Wise structured errors retain documented details for localized safe mapping", async () => {
  let parsed: unknown;
  try {
    await readCommerceResponse(new Response(JSON.stringify({
      detail: {
        code: "SWEEP_ALREADY_IN_PROGRESS",
        message: "Already in progress",
        sweep_id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174",
        sweep_status: "pending",
      },
    }), { status: 409 }));
  } catch (error) {
    parsed = error;
  }
  const presentation = mapWiseError(parsed);
  assert.equal(presentation.code, "SWEEP_ALREADY_IN_PROGRESS");
  assert.equal(presentation.sweepId, "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174");
  assert.equal(presentation.sweepStatus, "pending");
  assert.equal(presentation.refreshQuote, false);
});

test("Wise expired and invalidated quotes both expose the fresh-quote action", async () => {
  for (const code of ["SWEEP_QUOTE_EXPIRED", "SWEEP_QUOTE_INVALIDATED"]) {
    const presentation = mapWiseError(
      await readErrorFor(code),
    );
    assert.equal(presentation.code, code);
    assert.equal(presentation.refreshQuote, true);
  }
});

test("Wise insufficient balance exposes exact decimal available amount and currency", async () => {
  const presentation = mapWiseError(await readErrorFor("INSUFFICIENT_BALANCE", {
    available_amount: "0.000000000000000001",
    currency: "USD",
  }));
  assert.equal(presentation.availableAmount, "0.000000000000000001");
  assert.equal(presentation.currency, "USD");
});

async function readErrorFor(code: string, details: Record<string, string> = {}): Promise<unknown> {
  try {
    await readCommerceResponse(new Response(JSON.stringify({ detail: { code, message: "Structured message", ...details } }), { status: 409 }));
    return null;
  } catch (error) {
    return error;
  }
}
