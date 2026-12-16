import assert from "node:assert/strict";
import test from "node:test";

import { formatAgreementStatus, normalizeAgreementItems, validateAgreementDraft } from "./platform-agreements.ts";

test("normalizeAgreementItems accepts valid arrays and paged objects and rejects malformed responses", () => {
  assert.equal(normalizeAgreementItems([{ id: "a" }]).length, 1);
  assert.equal(normalizeAgreementItems({ items: [{ id: "a" }] }).length, 1);
  assert.throws(() => normalizeAgreementItems({ items: [{ id: "a" }, null] }), /without an ID/);
  assert.throws(() => normalizeAgreementItems({ nope: true }), /response is invalid/);
});

test("validateAgreementDraft preserves multiline legal terms in the payload", () => {
  const tenantId = "11111111-1111-4111-8111-111111111111";
  const supersedesId = "22222222-2222-4222-8222-222222222222";
  const terms = " Payment terms\nSecond line\n";
  const commissionTerms = "Commission details agreed by both parties.\nPrinted as entered.";
  const settlementTerms = "Settlement details agreed by both parties.\nPaid on schedule.";
  const ok = validateAgreementDraft(
    { tenantId, title: "Agreement", terms, commissionTerms, settlementTerms, supersedesId },
    true,
  );
  assert.deepEqual(ok, {
    value: { tenant_id: tenantId, title: "Agreement", terms, commission_terms: commissionTerms, settlement_terms: settlementTerms, supersedes_id: supersedesId },
  });
  const missingTenant = validateAgreementDraft({ tenantId: "", title: "A", terms: "T", commissionTerms: "C", settlementTerms: "S", supersedesId: "" }, true);
  assert.deepEqual(missingTenant, { error: "Select a valid enterprise." });
  const noSupersedes = validateAgreementDraft(
    { tenantId, title: "Agreement", terms: "Terms", commissionTerms: "Commission", settlementTerms: "Settlement", supersedesId: "" },
    true,
  );
  assert.ok("value" in noSupersedes);
  if ("value" in noSupersedes) assert.equal(noSupersedes.value.tenant_id, tenantId);
});

test("validateAgreementDraft enforces required and bounded commission and settlement text", () => {
  const base = { tenantId: "11111111-1111-4111-8111-111111111111", title: "Agreement", terms: "Terms", commissionTerms: "Commission", settlementTerms: "Settlement", supersedesId: "" };
  assert.deepEqual(validateAgreementDraft({ ...base, commissionTerms: "  " }, true), { error: "Commission terms are required." });
  assert.deepEqual(validateAgreementDraft({ ...base, settlementTerms: "  " }, true), { error: "Settlement terms are required." });
  assert.deepEqual(validateAgreementDraft({ ...base, commissionTerms: "x".repeat(10_001) }, true), { error: "Commission terms must be 10,000 characters or fewer." });
  assert.deepEqual(validateAgreementDraft({ ...base, settlementTerms: "x".repeat(10_001) }, true), { error: "Settlement terms must be 10,000 characters or fewer." });
  assert.deepEqual(validateAgreementDraft({ ...base, terms: "x".repeat(50_001) }, true), { error: "Terms must be 50,000 characters or fewer." });
  const maximumLength = validateAgreementDraft({
    ...base,
    terms: "t".repeat(50_000),
    commissionTerms: "c".repeat(10_000),
    settlementTerms: "s".repeat(10_000),
  }, true);
  assert.ok("value" in maximumLength);
});

test("formatAgreementStatus normalizes status labels", () => {
  assert.equal(formatAgreementStatus("pending_signature"), "Pending Signature");
  assert.equal(formatAgreementStatus(""), "Unknown");
});
