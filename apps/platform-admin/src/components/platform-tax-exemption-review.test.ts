import assert from "node:assert/strict";
import test from "node:test";

import { exemptionReviewValidationError } from "./platform-tax-exemption-review.ts";

test("enforces backend exemption transitions and decision-note requirements", () => {
  assert.equal(exemptionReviewValidationError("approve", "", "pending"), null);
  assert.equal(exemptionReviewValidationError("reject", "   ", "pending"), "noteRequired");
  assert.equal(exemptionReviewValidationError("revoke", "", "validated"), "noteRequired");
  assert.equal(exemptionReviewValidationError("reject", "Reviewed evidence", "pending"), null);
  assert.equal(exemptionReviewValidationError("approve", "", "validated"), "actionUnavailable");
  assert.equal(exemptionReviewValidationError("revoke", "Reviewed evidence", "pending"), "actionUnavailable");
});
