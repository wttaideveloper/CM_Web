import assert from "node:assert/strict";
import test from "node:test";

import type { ProductDto } from "@ihp/products";
import type { ServiceDto } from "@ihp/services";

import {
  getEnterpriseProductPlanOptions,
  getEnterpriseServicePlanOptions,
} from "./enterprise-subscription-item-options";

const products: Pick<ProductDto, "id" | "enterprise_id" | "product_name">[] = [
  { id: "product-1", enterprise_id: "enterprise-a", product_name: "Starter Pack" },
  { id: "product-2", enterprise_id: "enterprise-b", product_name: "Other Pack" },
];

const services: Pick<ServiceDto, "id" | "enterprise_id" | "service_name">[] = [
  { id: "service-1", enterprise_id: "enterprise-a", service_name: "Consultation" },
  { id: "service-2", enterprise_id: "enterprise-b", service_name: "Other Service" },
];

test("product plan options expose only this enterprise's product names and IDs", () => {
  assert.deepEqual(getEnterpriseProductPlanOptions(products, "enterprise-a"), [
    { value: "product-1", label: "Starter Pack" },
  ]);
});

test("service plan options expose only this enterprise's service names and IDs", () => {
  assert.deepEqual(getEnterpriseServicePlanOptions(services, "enterprise-a"), [
    { value: "service-1", label: "Consultation" },
  ]);
});
