import assert from "node:assert/strict";
import test from "node:test";

import { formatEnterpriseAgreementStatus, normalizeEnterpriseAgreementItems, validateAgreementSignInput } from "./enterprise-agreements.ts";

test("normalizeEnterpriseAgreementItems accepts valid arrays and rejects malformed responses", () => {
  assert.equal(normalizeEnterpriseAgreementItems([{ id: "a" }]).length, 1);
  assert.equal(normalizeEnterpriseAgreementItems({ items: [{ id: "a" }] }).length, 1);
  assert.throws(() => normalizeEnterpriseAgreementItems(null), /response is invalid/);
  assert.throws(() => normalizeEnterpriseAgreementItems({ items: [{ id: "a" }, null] }), /without an ID/);
});

test("validateAgreementSignInput validates hash, signer name, and acceptance", () => {
  const hash = "a".repeat(64);
  assert.deepEqual(validateAgreementSignInput({ contentHash: hash.toUpperCase(), signerName: " Jane ", acceptTerms: true }), {
    value: { content_hash: hash, signer_name: "Jane", accept_terms: true },
  });
  assert.deepEqual(validateAgreementSignInput({ contentHash: "abc", signerName: "Jane", acceptTerms: true }), { error: "Content hash must be 64 hexadecimal characters." });
  assert.deepEqual(validateAgreementSignInput({ contentHash: hash, signerName: "J", acceptTerms: true }), { error: "Signer name must be between 2 and 200 characters." });
  assert.deepEqual(validateAgreementSignInput({ contentHash: hash, signerName: "x".repeat(201), acceptTerms: true }), { error: "Signer name must be between 2 and 200 characters." });
  assert.deepEqual(validateAgreementSignInput({ contentHash: hash, signerName: "Jane", acceptTerms: false }), { error: "You must accept the terms before signing." });
});

test("normalizeEnterpriseAgreementItems preserves multiline agreement terms verbatim", () => {
  const commissionTerms = "Commission is 10% of each completed sale.\nNo other fees apply.";
  const [agreement] = normalizeEnterpriseAgreementItems([{ id: "a", commission_terms: commissionTerms }]);
  assert.equal(agreement.commission_terms, commissionTerms);
});

test("formatEnterpriseAgreementStatus normalizes labels", () => {
  assert.equal(formatEnterpriseAgreementStatus("issued"), "Issued");
  assert.equal(formatEnterpriseAgreementStatus(undefined), "Unknown");
});
