import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildServiceCreationApprovalPayload,
  buildServiceApprovalUpdatePayload,
  canEditServiceApproval,
  formatServiceApprovalState,
  serviceApprovalCopy,
} from "./service-approval.ts";

test("omits the retired approval setting for Enterprise-created Services", () => {
  assert.deepEqual(buildServiceCreationApprovalPayload("enterprise-admin", true), {});
  assert.deepEqual(buildServiceCreationApprovalPayload("super-admin", true), { requires_approval: true });
  assert.deepEqual(buildServiceCreationApprovalPayload(undefined, false), { requires_approval: false });
});

test("formats the two authoritative Service booking approval states", () => {
  assert.equal(formatServiceApprovalState(true), "Approval Required");
  assert.equal(formatServiceApprovalState(false), "Automatic Confirmation");
  assert.equal(formatServiceApprovalState(null), "Unavailable");
});

test("keeps approval editing disabled without an authoritative Booking Settings value", () => {
  assert.equal(canEditServiceApproval(true, true), true);
  assert.equal(canEditServiceApproval(false, true), true);
  assert.equal(canEditServiceApproval(null, true), false);
  assert.equal(canEditServiceApproval(null, false), false);
  assert.deepEqual(buildServiceApprovalUpdatePayload(true, true), { requires_approval: true });
  assert.deepEqual(buildServiceApprovalUpdatePayload(false, true), { requires_approval: false });
  assert.deepEqual(buildServiceApprovalUpdatePayload(null, false), {});
  assert.deepEqual(buildServiceApprovalUpdatePayload(false, false), {});
  assert.match(serviceApprovalCopy.editNote, /Existing bookings remain unchanged/);
});
