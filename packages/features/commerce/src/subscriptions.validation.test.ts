import assert from "node:assert/strict";
import test from "node:test";

import { validateBillingPlanDraft } from "./subscriptions.validation.ts";
import type { CreateBillingPlanInput } from "./subscriptions.types.ts";

const PRODUCT_ID = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
const TENANT_ID = "66fcd847-ee32-4f75-bbc8-a3cbb9d6a174";

function draft(overrides: Partial<CreateBillingPlanInput> = {}): CreateBillingPlanInput {
  return {
    tenant_id: TENANT_ID,
    name: "Monthly plan",
    kind: "product",
    item_reference: PRODUCT_ID,
    amount: "12.50",
    currency: "USD",
    interval: "month",
    interval_count: 1,
    ...overrides,
  };
}

test("validates plan details against backend constraints", () => {
  assert.equal(validateBillingPlanDraft(draft(), ["USD"], "Choose an active currency.", true), null);
  assert.equal(validateBillingPlanDraft(draft({ tenant_id: "" }), ["USD"], "Choose an active currency.", true), "Select a valid enterprise.");
  assert.equal(validateBillingPlanDraft(draft({ item_reference: "sku-1" }), ["USD"], "Choose an active currency.", true), "A product plan requires a valid product ID.");
});

test("rejects amounts, names, references and intervals outside backend limits", () => {
  assert.match(validateBillingPlanDraft(draft({ amount: "0.0000" }), ["USD"], "Choose an active currency.", true) ?? "", /greater than zero/);
  assert.match(validateBillingPlanDraft(draft({ amount: "1.12345" }), ["USD"], "Choose an active currency.", true) ?? "", /greater than zero/);
  assert.match(validateBillingPlanDraft(draft({ name: "x".repeat(201) }), ["USD"], "Choose an active currency.", true) ?? "", /200 characters/);
  assert.match(validateBillingPlanDraft(draft({ item_reference: "x".repeat(101), kind: "service" }), ["USD"], "Choose an active currency.", true) ?? "", /100 characters/);
  assert.match(validateBillingPlanDraft(draft({ interval_count: 37 }), ["USD"], "Choose an active currency.", true) ?? "", /between 1 and 36/);
  assert.equal(validateBillingPlanDraft(draft({ tenant_id: undefined }), ["USD"], "Choose an active currency.", false), null);
});
