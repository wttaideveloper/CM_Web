import assert from "node:assert/strict";
import test from "node:test";
import { buildRecentTransactionRows } from "./platform-commerce-recent.ts";

test("recent transaction rows preserve readable identity and deep-link to payment details", () => {
  const [row] = buildRecentTransactionRows([{
    id: "payment-123456789",
    status: "requires_action",
    purchase_type: "training_order",
    tenant_id: "tenant-123456789",
    customer_name: "Asha Rao",
    customer_email: "asha@example.test",
    total_amount: "120.50",
    item_currency: "INR",
  }]);

  assert.equal(row?.customer, "Asha Rao");
  assert.equal(row?.customerEmail, "asha@example.test");
  assert.equal(row?.enterprise, "tenant-123456789");
  assert.equal(row?.module, "Training Order");
  assert.equal(row?.statusLabel, "Requires Action");
  assert.equal(row?.href, "/commerce/transactions?id=payment-123456789");
});
