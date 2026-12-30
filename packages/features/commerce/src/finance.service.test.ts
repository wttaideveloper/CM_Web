import assert from "node:assert/strict";
import test from "node:test";

import { updateProductCommission, updateServiceFeePolicy } from "./finance.service.ts";
import type { ServiceFeePolicyUpdatePayload } from "./finance.types.ts";

const POLICY: ServiceFeePolicyUpdatePayload = {
  enabled: true,
  percent: "1.25",
  fixed: "0.10",
  currency: null,
  min: null,
  max: "50.00",
  label: "Platform service fee",
  buyer_service_fee_taxable: false,
  tax_class: null,
  tax_supplier_country: null,
  tax_supplier_state: null,
  refundable: true,
  purchase_types: {
    cart_order: { enabled: true, percent: "2.5", fixed: "0" },
    service_order: { enabled: false },
  },
};

test("commission updates preserve null inheritance and string zero overrides", async () => {
  let requestBody = "";
  await updateProductCommission("46fcd847-ee32-4f75-bbc8-a3cbb9d6a174", {
    commission_percent: null,
    commission_fixed_fee: "0",
  }, {
    fetcher: async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({});
    },
  });

  assert.deepEqual(JSON.parse(requestBody), {
    commission_percent: null,
    commission_fixed_fee: "0",
  });
});

test("service-fee policy PUT sends the complete replacement purchase_types map", async () => {
  let requestBody = "";
  let requestUrl = "";
  await updateServiceFeePolicy(POLICY, {
    baseUrl: "/api/platform-super-admin/commerce",
    fetcher: async (input, init) => {
      requestUrl = String(input);
      requestBody = String(init?.body);
      return Response.json(POLICY);
    },
  });

  const parsed = JSON.parse(requestBody) as ServiceFeePolicyUpdatePayload;
  assert.equal(requestUrl, "/api/platform-super-admin/commerce/finance/service-fee-policy");
  assert.deepEqual(parsed.purchase_types, POLICY.purchase_types);
  assert.deepEqual(Object.keys(parsed.purchase_types), ["cart_order", "service_order"]);
  assert.equal(parsed.purchase_types.cart_order?.fixed, "0");
});
