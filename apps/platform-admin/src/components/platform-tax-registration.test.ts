import { describe, expect, it } from "vitest";

import {
  TAX_REGISTRATION_TYPES,
  toEditableRegistrations,
  toRegistrationPayload,
  validateTaxRegistrations,
} from "./platform-tax-registration";

describe("platform tax registrations", () => {
  it("uses documented registration type values", () => {
    expect(TAX_REGISTRATION_TYPES).toEqual(["gstin", "eu_vat", "gb_vat", "us_sales_tax", "other"]);
  });

  it("requires a valid country and registration type for every populated row", () => {
    expect(validateTaxRegistrations([{ country: "", state: "", type: "", number: "", valid_until: "" }])).toBeNull();
    expect(validateTaxRegistrations([{ country: "USA", state: "", type: "other", number: "", valid_until: "" }])).toBe("invalidCountry");
    expect(validateTaxRegistrations([{ country: "US", state: "CA", type: "", number: "", valid_until: "" }])).toBe("missingType");
  });

  it("preserves decimal-free registration fields in the API shape", () => {
    const input = [{ country: "in", state: "KA", type: "gstin", number: "REG-1", valid_until: "2027-03-31" }];
    expect(toRegistrationPayload(input)).toEqual([{
      country: "IN",
      state: "KA",
      type: "gstin",
      number: "REG-1",
      valid_until: "2027-03-31",
    }]);
    expect(toEditableRegistrations(toRegistrationPayload(input))).toEqual([{ ...input[0], country: "IN" }]);
  });
});
