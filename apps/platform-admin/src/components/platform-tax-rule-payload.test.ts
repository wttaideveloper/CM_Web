import assert from "node:assert/strict";
import test from "node:test";

import { buildNewTaxRulePayload, buildTaxRuleUpdatePayload } from "./platform-tax-rule-payload.ts";

const currentRule = {
  id: "rule-1",
  rule_key: "rule-key-1",
  version: 1,
  tax_type: "gst",
  name: "GST",
  country: "IN",
  state: null,
  rate: "18.000000",
  applies_to: "standard",
  condition: "any",
  rounding_mode: "half_up",
  reverse_charge_allowed: false,
  priority: 100,
  valid_from: "2026-01-01T00:00:00Z",
  is_active: true,
  is_current: true,
  created_at: "2026-01-01T00:00:00Z",
} as const;

test("builds manual tax rule requests with backend field names and lower-case types", () => {
  const createPayload = buildNewTaxRulePayload({
    taxType: "GST",
    name: " India GST ",
    country: "in",
    state: "",
    rate: "18.00",
    appliesTo: "product",
    condition: "intra_state",
  });
  assert.deepEqual(createPayload, {
    tax_type: "gst",
    name: "India GST",
    country: "IN",
    state: null,
    rate: "18.00",
    applies_to: "product",
    condition: "intra_state",
  });
  assert.equal("tax_class" in createPayload, false);
});

test("updates only changed fields supported by the versioned tax-rule contract", () => {
  assert.deepEqual(
    buildTaxRuleUpdatePayload(
      { name: "New GST", rate: "018.000", appliesTo: "standard", condition: "inter_state" },
      currentRule,
    ),
    { name: "New GST", condition: "inter_state" },
  );
  assert.deepEqual(
    buildTaxRuleUpdatePayload(
      { name: "GST", rate: "18.00", appliesTo: "standard", condition: "any" },
      currentRule,
    ),
    {},
  );
});
