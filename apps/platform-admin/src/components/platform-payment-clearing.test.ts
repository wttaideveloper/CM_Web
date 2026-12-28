import assert from "node:assert/strict";
import test from "node:test";

import { canSubmitClearingEvidence, normalizeEligibility, validateClearingEvidenceDraft } from "./platform-payment-clearing.ts";

test("cleared evidence requires reference and cleared_at", () => {
  assert.deepEqual(
    validateClearingEvidenceDraft({
      fulfilledAt: "",
      clearingStatus: "cleared",
      clearedAt: "",
      source: "bank_statement",
      reference: "bank-ref-001",
      disputed: false,
    }),
    { error: "clearingClearedAtRequired" },
  );
});

test("clearing evidence rejects future timestamps", () => {
  const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  assert.deepEqual(
    validateClearingEvidenceDraft({
      fulfilledAt: "",
      clearingStatus: "cleared",
      clearedAt: future,
      source: "gateway_report",
      reference: "gateway-ref-001",
      disputed: false,
    }),
    { error: "clearingDateFuture" },
  );
});

test("clearing evidence is unavailable until payment is completed", () => {
  assert.equal(canSubmitClearingEvidence("requires_action"), false);
  assert.equal(canSubmitClearingEvidence("processing"), false);
  assert.equal(canSubmitClearingEvidence("succeeded"), true);
  assert.equal(canSubmitClearingEvidence("refunded"), true);
});

test("eligibility display uses the Payments API response fields", () => {
  assert.deepEqual(normalizeEligibility({
    eligible: false,
    eligible_at: null,
    reasons: ["funds_not_cleared", "disputed"],
  }), {
    status: "Not eligible",
    hold: "Yes",
    reason: "Funds not cleared, Payment is disputed",
    eligibleAt: null,
  });
});

test("clearing evidence timestamps are serialized as UTC", () => {
  const localDateTime = "2026-04-15T10:00";
  const validated = validateClearingEvidenceDraft({
    fulfilledAt: localDateTime,
    clearingStatus: "pending",
    clearedAt: "",
    source: "bank_statement",
    reference: "bank-ref-001",
    disputed: false,
  });

  assert.ok("value" in validated);
  if ("value" in validated) {
    assert.equal(validated.value.fulfilled_at, new Date(localDateTime).toISOString());
    assert.equal(validated.value.cleared_at, null);
  }
});

test("clearing evidence enforces reference length and cleared_at status rules", () => {
  for (const reference of ["xy", "x".repeat(201)]) {
    assert.deepEqual(
      validateClearingEvidenceDraft({
        fulfilledAt: "",
        clearingStatus: "cleared",
        clearedAt: "2026-04-15T10:00",
        source: "gateway_report",
        reference,
        disputed: false,
      }),
      { error: "clearingReferenceLength" },
    );
  }

  for (const clearingStatus of ["pending", "reversed"] as const) {
    assert.deepEqual(
      validateClearingEvidenceDraft({
        fulfilledAt: "",
        clearingStatus,
        clearedAt: "2026-04-15T10:00",
        source: "gateway_report",
        reference: "gateway-ref-001",
        disputed: false,
      }),
      { error: "clearingClearedAtNotAllowed" },
    );
  }

  const cleared = validateClearingEvidenceDraft({
    fulfilledAt: "",
    clearingStatus: "cleared",
    clearedAt: "2026-04-15T10:00",
    source: "gateway_report",
    reference: "gateway-ref-001",
    disputed: false,
  });
  assert.ok("value" in cleared);
  if ("value" in cleared) {
    assert.equal(cleared.value.cleared_at, new Date("2026-04-15T10:00").toISOString());
  }
});
