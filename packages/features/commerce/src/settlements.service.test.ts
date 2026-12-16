import assert from "node:assert/strict";
import test from "node:test";

import { updateSettlementConfig } from "./settlements.service.ts";

test("updateSettlementConfig sends the supported Open Mode gateway assignment field", async () => {
  let requestUrl = "";
  let requestMethod = "";
  let requestBody = "";
  await updateSettlementConfig(
    { payment_gateway: "razorpay" },
    {
      baseUrl: "/api/enterprise-commerce",
      fetcher: async (input, init) => {
        requestUrl = String(input);
        requestMethod = String(init?.method);
        requestBody = String(init?.body);
        return new Response(JSON.stringify({}), { status: 200 });
      },
    },
  );

  assert.equal(requestUrl, "/api/enterprise-commerce/settlements/config");
  assert.equal(requestMethod, "PUT");
  assert.deepEqual(JSON.parse(requestBody), { payment_gateway: "razorpay" });
});
