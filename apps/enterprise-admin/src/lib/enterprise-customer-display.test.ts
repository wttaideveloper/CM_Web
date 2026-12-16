import assert from "node:assert/strict";
import test from "node:test";

import { resolveEnterpriseCustomerDisplay } from "./enterprise-customer-display";

test("prefers the customer name, then email, before billing details", () => {
  assert.deepEqual(resolveEnterpriseCustomerDisplay({
    customer_name: "  Alex Customer ",
    customer_email: "alex@example.test",
    billing: { name: "Billing Name", email: "billing@example.test" },
  }), { kind: "text", value: "Alex Customer" });

  assert.deepEqual(resolveEnterpriseCustomerDisplay({
    customer_email: "alex@example.test",
    billing: { name: "Billing Name" },
  }), { kind: "text", value: "alex@example.test" });

  assert.deepEqual(resolveEnterpriseCustomerDisplay({ user_name: "Payment customer" }), {
    kind: "text",
    value: "Payment customer",
  });
});

test("uses billing name and email before falling back to the customer ID", () => {
  assert.deepEqual(resolveEnterpriseCustomerDisplay({ billing: { name: "Billing Name", email: "billing@example.test" } }), {
    kind: "text",
    value: "Billing Name",
  });
  assert.deepEqual(resolveEnterpriseCustomerDisplay({ billing: { email: "billing@example.test" } }), {
    kind: "text",
    value: "billing@example.test",
  });
  assert.deepEqual(resolveEnterpriseCustomerDisplay({ customer_user_id: "customer-123456789" }), {
    kind: "id",
    value: "customer-123456789",
  });
  assert.equal(resolveEnterpriseCustomerDisplay({ billing: [], customer_user_id: " " }), null);
});
