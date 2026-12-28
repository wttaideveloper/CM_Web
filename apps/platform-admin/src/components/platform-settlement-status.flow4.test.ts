import { describe, expect, it } from "vitest";
import { PLATFORM_SETTLEMENT_STATUS_OPTIONS } from "./platform-reports";

describe("Platform settlement report status alignment", () => {
  it("contains only backend-confirmed settlement statuses", () => {
    expect(PLATFORM_SETTLEMENT_STATUS_OPTIONS.map((option) => option.value)).toEqual([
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
