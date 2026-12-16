import assert from "node:assert/strict";
import test from "node:test";

import {
  getPlatformProductPlanOptions,
  getPlatformServicePlanOptions,
} from "./platform-subscription-item-options";

const products = [
  { id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", tenant_id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", enterprise_id: "different-enterprise-id", product_name: "Starter Pack" },
  { id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a175", tenant_id: "56fcd847-ee32-4f75-bbc8-a3cbb9d6a175", enterprise_id: "enterprise-a", product_name: "Other Pack" },
];

const services = [
  { id: "56fcd847-ee32-4f75-bbc8-a3cbb9d6a174", tenant_id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", enterprise_id: "different-enterprise-id", service_name: "Consultation" },
  { id: "56fcd847-ee32-4f75-bbc8-a3cbb9d6a175", tenant_id: "56fcd847-ee32-4f75-bbc8-a3cbb9d6a175", enterprise_id: "enterprise-a", service_name: "Other Service" },
];

test("product plan options match the selected tenant ID, not enterprise_id", () => {
  assert.deepEqual(getPlatformProductPlanOptions(products, "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"), [
    { value: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", label: "Starter Pack" },
  ]);
});

test("service plan options match the selected tenant ID, not enterprise_id", () => {
  assert.deepEqual(getPlatformServicePlanOptions(services, "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"), [
    { value: "56fcd847-ee32-4f75-bbc8-a3cbb9d6a174", label: "Consultation" },
  ]);
});

test("item options reject malformed response shapes and non-UUID identifiers", () => {
  assert.equal(getPlatformProductPlanOptions({ products }, "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"), null);
  assert.deepEqual(getPlatformProductPlanOptions([
    { id: "not-a-uuid", tenant_id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", product_name: "Invalid" },
  ], "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"), []);
  assert.deepEqual(getPlatformProductPlanOptions([
    { id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", enterprise_id: "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", product_name: "Missing tenant ID" },
  ], "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174"), []);
});
