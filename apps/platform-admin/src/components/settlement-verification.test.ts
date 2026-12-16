import assert from "node:assert/strict";
import test from "node:test";
import { getSettlementVerificationOutcome } from "./settlement-verification.ts";

test("settlement verification requires an explicit pass or mismatch signal", () => {
  assert.equal(getSettlementVerificationOutcome({ verified: true }), "pass");
  assert.equal(getSettlementVerificationOutcome({ is_balanced: false }), "mismatch");
  assert.equal(getSettlementVerificationOutcome({ status: "unbalanced" }), "mismatch");
  assert.equal(getSettlementVerificationOutcome({ details: "Math checked" }), "unknown");
});
