import { describe, expect, it } from "vitest";

import {
  buildSettlementConfigUpdatePayload,
  createSettlementConfigFormState,
  validateSettlementConfigForm,
} from "./enterprise-settlements";

const config = {
  tenant_id: "tenant-1",
  schedule: "weekly",
  weekday: 0,
  month_day: 1,
  currency: "USD",
  fixed_fee: "0.25",
  min_payout: "10.00",
  hold: false,
};

describe("Enterprise settlement payout validation", () => {
  it.each(["123", "12345", "123456", "123456789012", "12a4"])(
    "rejects malformed or full payout account numbers (%s)",
    (accountLast4) => {
      const form = { ...createSettlementConfigFormState(config), accountLast4 };
      expect(validateSettlementConfigForm(form)).toContain("exactly 4 digits");
    },
  );

  it("accepts exactly four digits and keeps platform-managed fields out of merchant updates", () => {
    const form = { ...createSettlementConfigFormState(config), accountLast4: "1234" };
    expect(validateSettlementConfigForm(form)).toBeNull();
    expect(buildSettlementConfigUpdatePayload(form)).toMatchObject({
      payout_account: { account_last4: "1234" },
    });
    expect(buildSettlementConfigUpdatePayload(form)).not.toHaveProperty("commission_percent");
    expect(buildSettlementConfigUpdatePayload(form)).not.toHaveProperty("net_by_currency");
  });

  it("enforces the documented weekday and month-day ranges", () => {
    const base = createSettlementConfigFormState(config);
    expect(validateSettlementConfigForm({ ...base, weekday: "7" })).toContain("Weekday");
    expect(validateSettlementConfigForm({ ...base, schedule: "monthly", monthDay: "29" })).toContain("Month day");
  });
});
