import { describe, expect, it } from "vitest";
import { ENTERPRISE_SETTLEMENT_STATUS_OPTIONS } from "../lib/enterprise-finance-reports";

describe("Enterprise settlement report status alignment", () => {
  it("contains only backend-confirmed settlement statuses", () => {
    expect(ENTERPRISE_SETTLEMENT_STATUS_OPTIONS.map((option) => option.value)).toEqual([
      "pending",
      "processing",
      "paid",
      "review",
      "failed",
      "cancelled",
      "on_hold",
    ]);
  });
});
