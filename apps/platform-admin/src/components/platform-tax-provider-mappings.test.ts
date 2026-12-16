import assert from "node:assert/strict";
import test from "node:test";

import type { TaxRegistrationEntry } from "@ihp/commerce";

import { toEditableRegistrations, toRegistrationPayload } from "./platform-tax-registration.ts";

test("tax registration mappings preserve editable values, normalize payloads, and validate country codes", () => {
  const registrations: TaxRegistrationEntry[] = [{ country: "in", state: "KA", type: "gst", number: " 29ABCDE ", valid_until: "2027-01-01" }];
  assert.deepEqual(toEditableRegistrations(registrations), [{ country: "in", state: "KA", type: "gst", number: " 29ABCDE ", valid_until: "2027-01-01" }]);
  assert.deepEqual(toRegistrationPayload([{ country: " in ", state: " KA ", type: " gst ", number: " 29ABCDE ", valid_until: " 2027-01-01 " }]), [{ country: "IN", state: "KA", type: "gst", number: "29ABCDE", valid_until: "2027-01-01" }]);
  assert.throws(() => toRegistrationPayload([{ country: "IND", state: "", type: "", number: "", valid_until: "" }]), /invalidCountry/);
});
