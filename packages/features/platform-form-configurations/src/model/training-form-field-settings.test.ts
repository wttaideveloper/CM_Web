import { describe, expect, it } from "vitest";
import type { ConfiguredField } from "./form-configuration.types";
import {
  getStepFromFrontendSettings,
  getTrainingFieldStep,
  getTrainingFieldTooltip,
  getTooltipFromFrontendSettings,
  withTrainingFieldStep,
  withTrainingFieldTooltip,
} from "./training-form-field-settings";

const field = (frontendSettings?: Record<string, unknown>): ConfiguredField => ({
  localId: "field-1", serverId: null, stableKey: "custom_notes", source: "custom", coreKey: null,
  label: "Notes", sectionLocalId: "section-1", position: 1, valueType: "string", required: false,
  renderer: "text", placeholder: "", helpText: "Existing help", options: [], validation: {}, enabled: true,
  compositeConfig: frontendSettings ? { frontend_settings: frontendSettings } : null,
});

describe("Training field frontend settings", () => {
  it("reads tooltip and step without mutating unknown metadata", () => {
    const configured = field({ tooltip: "Explain this field", step: 5, input_mode: "text", content_visibility: "admin_only" });
    expect(getTrainingFieldTooltip(configured)).toBe("Explain this field");
    expect(getTrainingFieldStep(configured)).toBe(5);
    expect(getTooltipFromFrontendSettings({ tooltip: "Tip" })).toBe("Tip");
    expect(getStepFromFrontendSettings({ step: -1 })).toBeNull();
  });

  it("clears tooltip and step by writing null while preserving existing settings", () => {
    const configured = field({ tooltip: "Old tip", step: 2, input_mode: "tags", upload: { max_file_size_mb: 10 } });
    const withoutTooltip = withTrainingFieldTooltip(configured, "   ");
    expect(withoutTooltip.frontend_settings).toMatchObject({ tooltip: null, step: 2, input_mode: "tags", upload: { max_file_size_mb: 10 } });
    const withoutStep = withTrainingFieldStep({ ...configured, compositeConfig: withoutTooltip }, null);
    expect(withoutStep.frontend_settings).toMatchObject({ tooltip: null, step: null, input_mode: "tags" });
  });

  it("rejects non-positive and non-finite step values", () => {
    expect(withTrainingFieldStep(field(), 0).frontend_settings.step).toBeNull();
    expect(withTrainingFieldStep(field(), Number.NaN).frontend_settings.step).toBeNull();
    expect(withTrainingFieldStep(field(), 0.5).frontend_settings.step).toBe(0.5);
  });
});
