import { describe, expect, it } from "vitest";

import { getTaxHistoryTaxTypeOptions } from "./platform-tax-history";

describe("tax history tax type choices", () => {
  it("provides canonical rule types and recorded GST component choices", () => {
    const options = getTaxHistoryTaxTypeOptions((key) => key);

    expect(options.map(({ value }) => value)).toEqual([
      "gst",
      "vat",
      "sales_tax",
      "service_tax",
      "CGST",
      "SGST",
      "IGST",
    ]);
    expect(options.find(({ value }) => value === "CGST")?.label).toBe("taxHistory.taxTypes.CGST");
  });
});
