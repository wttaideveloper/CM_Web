import { describe, expect, it } from "vitest";

import { createEmptyEventForm, validateEventForm } from "./create-event-form";

describe("Event tax class requirements", () => {
  it("requires a tax class for paid events when platform settings require it", () => {
    const paidEvent = {
      ...createEmptyEventForm(),
      pricing_type: "paid" as const,
      price: "100",
      currency: "USD",
    };

    expect(validateEventForm(paidEvent, "create", true).tax_class).toEqual([
      "Choose a tax class for this paid Event.",
    ]);
    expect(validateEventForm(paidEvent, "create", false).tax_class).toBeUndefined();
    expect(validateEventForm({ ...paidEvent, pricing_type: "free" }, "create", true).tax_class).toBeUndefined();
  });
});
