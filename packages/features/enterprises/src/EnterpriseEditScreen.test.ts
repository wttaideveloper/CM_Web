import assert from "node:assert/strict";
import { test } from "vitest";

import { splitPhoneValue } from "./screens/EnterpriseEditScreen";

test("hydrates Indian phone numbers without retaining the country code in the input", () => {
  assert.deepEqual(splitPhoneValue("+919789687092"), {
    code: "+91",
    number: "9789687092",
  });
});

test("hydrates separated phone values without duplicating country codes", () => {
  assert.deepEqual(splitPhoneValue("+91 9789687092"), {
    code: "+91",
    number: "9789687092",
  });
  assert.deepEqual(splitPhoneValue("+971 50 123 4567"), {
    code: "+971",
    number: "501234567",
  });
});
