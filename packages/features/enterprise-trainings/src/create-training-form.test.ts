import { describe, expect, it } from "vitest";

import {
  buildCreateTrainingPayload,
  buildUpdateTrainingPayload,
  createEmptyTrainingForm,
  trainingToFormValues,
  validateTrainingForm,
} from "./create-training-form";
import type { Training } from "./trainings.service";

describe("Training meeting link form values", () => {
  it("includes an aliased meeting link in create and update payloads for live modes", () => {
    const values = { ...createEmptyTrainingForm(), title: "Live session", delivery_mode: "hybrid" };
    (values as unknown as Record<string, unknown>).meeting_url = "  https://zoom.us/j/123456789  ";

    const created = buildCreateTrainingPayload(values, "tenant-1", "enterprise-1") as unknown as Record<string, unknown>;
    const updated = buildUpdateTrainingPayload(values) as unknown as Record<string, unknown>;

    expect(created.meeting_link).toBe("https://zoom.us/j/123456789");
    expect(updated.meeting_link).toBe("https://zoom.us/j/123456789");
  });

  describe("Training tax class requirements", () => {
    it("requires a tax class for paid trainings only when platform settings require it", () => {
      const paidTraining = {
        ...createEmptyTrainingForm(),
        pricing_type: "paid" as const,
        price: "100",
        currency: "USD",
      };

      expect(validateTrainingForm(paidTraining, undefined, true).tax_class).toEqual([
        "Choose a tax class for this paid Training.",
      ]);
      expect(validateTrainingForm(paidTraining, undefined, false).tax_class).toBeUndefined();
      expect(validateTrainingForm({ ...paidTraining, pricing_type: "free" }, undefined, true).tax_class).toBeUndefined();
    });
  });

  it("omits the meeting link for physical trainings", () => {
    const values = { ...createEmptyTrainingForm(), delivery_mode: "physical", meeting_link: "https://zoom.us/j/1" };

    const created = buildCreateTrainingPayload(values, "tenant-1", "enterprise-1") as unknown as Record<string, unknown>;

    expect(created.meeting_link).toBeNull();
  });

  it("does not submit the legacy coupon code when creating or editing a Training", () => {
    const values = {
      ...createEmptyTrainingForm(),
      pricing_type: "paid" as const,
      price: "100",
      currency: "USD",
      coupon_code: "LEGACY10",
    };

    const created = buildCreateTrainingPayload(values, "tenant-1", "enterprise-1") as unknown as Record<string, unknown>;
    const updated = buildUpdateTrainingPayload(values) as unknown as Record<string, unknown>;

    expect(created).not.toHaveProperty("coupon_code");
    expect(updated).not.toHaveProperty("coupon_code");
  });

  it("hydrates the meeting link from stored custom values and composite records", () => {
    const training = {
      id: "t1",
      title: "Live session",
      delivery_mode: "online",
      custom_values: [
        { field_id: "field-1", value: { meeting_link: "https://meet.google.com/abc", meeting_provider: "meet" } },
      ],
    } as unknown as Training;

    expect(trainingToFormValues(training).meeting_link).toBe("https://meet.google.com/abc");
  });
});
