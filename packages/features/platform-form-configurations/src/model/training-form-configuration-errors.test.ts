import { describe, expect, it } from "vitest";
import { trainingFormConfigurationCopy as copy } from "../constants/training-form-configuration-copy";
import { TRAINING_ACTIVE_FORM_CONFIGURATION_QUERY_KEY } from "./training-form-configuration-cache-keys";
import { friendlyTrainingFormConfigurationError, isReferencedConfigurationError } from "./training-form-configuration-errors";

describe("Training configuration lifecycle feedback", () => {
  it("shares the Enterprise active configuration cache prefix", () => {
    expect(TRAINING_ACTIVE_FORM_CONFIGURATION_QUERY_KEY).toEqual(["trainings", "form-configuration"]);
  });

  it("maps known backend and transport failures to friendly copy", () => {
    expect(friendlyTrainingFormConfigurationError(new Error("name already exists"), "save")).toBe(copy.duplicateConfigurationName);
    expect(friendlyTrainingFormConfigurationError(new Error("Failed to fetch"), "publish")).toBe(copy.networkError);
    expect(friendlyTrainingFormConfigurationError(new Error("unexpected backend detail"), "activate")).toBe(copy.activateError);
    expect(friendlyTrainingFormConfigurationError(undefined, "load")).toBe(copy.loadError);
  });

  it("detects referenced configuration failures for delete guidance", () => {
    expect(isReferencedConfigurationError(new Error("configuration is referenced by training"))).toBe(true);
    expect(isReferencedConfigurationError(new Error("network down"))).toBe(false);
    expect(friendlyTrainingFormConfigurationError(new Error("referenced by training"), "delete")).toBe(copy.referencedConfiguration);
  });
});
