import { strict as assert } from "node:assert";
import { test } from "vitest";

import {
  normalizeTrainingDeliveryMode,
  trainingApprovalFilterStatusLabel,
  trainingApprovalListQueryParams,
  TRAINING_APPROVAL_BACKEND_STATUSES,
  TRAINING_APPROVAL_FILTER_STATUSES,
} from "./training-approval-filters.ts";

test("Training approval filter tabs include every moderation outcome", () => {
  assert.deepEqual([...TRAINING_APPROVAL_FILTER_STATUSES], [
    "pending_approval",
    "approved",
    "changes_requested",
    "rejected",
  ]);
  assert.equal(trainingApprovalFilterStatusLabel("changes_requested"), "Changes Requested");
  assert.equal(trainingApprovalFilterStatusLabel("rejected"), "Rejected");
  assert.deepEqual([...TRAINING_APPROVAL_BACKEND_STATUSES.changes_requested], [
    "changes_requested",
    "needs_revision",
  ]);
});

test("Training delivery modes accept stored aliases and normalize to backend values", () => {
  assert.equal(normalizeTrainingDeliveryMode("Self-paced"), "self_paced");
  assert.equal(normalizeTrainingDeliveryMode("live online"), "live_online");
  assert.equal(normalizeTrainingDeliveryMode("IN-PERSON"), "in_person");
  assert.equal(normalizeTrainingDeliveryMode("hybrid"), "blended");
  assert.equal(normalizeTrainingDeliveryMode("unknown"), null);
});

test("Training approval query params stay on the BFF allowlist", () => {
  const parameters = trainingApprovalListQueryParams({
    status: "pending_approval",
    page: 2,
    search:  "  weekly orientation  ",
    enterpriseId: " enterprise-42 ",
    deliveryMode: "Self-paced",
  });
  assert.equal([...parameters.keys()].sort().join(","), "delivery_mode,enterprise_id,page,page_size,search,status");
  assert.equal(parameters.get("status"), "pending_approval");
  assert.equal(parameters.get("page"), "2");
  assert.equal(parameters.get("page_size"), "20");
  assert.equal(parameters.get("search"), "weekly orientation");
  assert.equal(parameters.get("enterprise_id"), "enterprise-42");
  assert.equal(parameters.get("delivery_mode"), "self_paced");
});
