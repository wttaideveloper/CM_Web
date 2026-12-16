import { describe, expect, it } from "vitest";
import type { ConfiguredField, FormConfiguration } from "./form-configuration.types";
import type { TrainingFormConfiguration } from "./training-form-configuration-api.types";
import { toBuilderTrainingFormConfiguration, toTrainingFormConfigurationCreateCandidate } from "./training-form-configuration.mappers";
import { getTrainingFieldStep, getTrainingFieldTooltip } from "./training-form-field-settings";

const builderField = (overrides: Partial<ConfiguredField> = {}): ConfiguredField => ({
  localId: "field-1", serverId: null, stableKey: "custom_email", source: "custom", coreKey: null,
  label: "Work email", sectionLocalId: "section-1", position: 1, valueType: "string", required: false,
  renderer: "text", placeholder: "", helpText: "Used for Contact", options: [], validation: { pattern: "^[^@]+@example\\.com$" },
  compositeConfig: { frontend_settings: { tooltip: "Use your work address", input_mode: "text" } }, enabled: true,
  ...overrides,
});

const builderConfiguration = (field: ConfiguredField): FormConfiguration => ({
  id: "config-1", type: "training", name: "Registration", description: "", scope: "global", status: "draft",
  active: false, version: 1, tenantIds: [], updatedAt: "", sections: [{ localId: "section-1", serverId: null, stableKey: "section_details", name: "Details", description: "", enabled: true, position: 1 }], fields: [field],
});

describe("Training form configuration mappers", () => {
  it("writes tooltip, step, upload and regex metadata into the backward-compatible payload", () => {
    const field = builderField({
      renderer: "dropdown",
      validation: { pattern: "TRAIN-[0-9]+", minLength: 2 },
      compositeConfig: { frontend_settings: { tooltip: "Choose a track", input_mode: "text", upload: { allowed_mime_types: ["application/pdf"], max_file_size_mb: 20 } } },
    });
    const payload = toTrainingFormConfigurationCreateCandidate(builderConfiguration(field));
    const mapped = payload.sections[0]?.fields[0];
    expect(mapped?.renderer).toBe("select");
    expect(mapped?.validation).toEqual({ min_length: 2, max_length: undefined, min: undefined, max: undefined, pattern: "TRAIN-[0-9]+" });
    expect(mapped?.help_text).toBe("Used for Contact");
    expect(mapped?.composite_config?.frontend_settings).toMatchObject({
      tooltip: "Choose a track",
      step: null,
      input_mode: "text",
      upload: { allowed_mime_types: ["application/pdf"], max_file_size_mb: 20 },
      content_visibility: "published",
    });
  });

  it("maps a persisted alias payload into canonical builder fields and reads metadata", () => {
    const persisted: TrainingFormConfiguration = {
      id: "config-1", name: "Registration", description: null, scope: "global", status: "published", is_active: true,
      current_version: 2, created_by: null, created_at: null, updated_at: null, published_at: null,
      draft_version: {
        id: "version-1", configuration_id: "config-1", version: 2, status: "published", created_by: null, created_at: null, published_at: null,
        sections: [{
          id: "section-1", stable_key: "section_details", label: "Details", description: null, position: 1, is_enabled: true,
          fields: [{
            id: "field-1", source: "custom", core_key: null, stable_key: "custom_count", label: "Attendees", renderer: "image_uploader",
            value_type: "number", required: false, is_enabled: true, position: 1, placeholder: null, help_text: null, options: [],
            validation: { min: 1, max: 10, pattern: null },
            composite_config: { frontend_settings: { tooltip: "Add a group photo", step: 2, upload: { allowed_mime_types: ["image/png"] } } },
          }],
        }],
      },
    };
    const builder = toBuilderTrainingFormConfiguration(persisted);
    const field = builder.fields[0];
    expect(field.renderer).toBe("media_upload");
    expect(field.validation).toMatchObject({ min: 1, max: 10, pattern: null });
    expect(getTrainingFieldTooltip(field)).toBe("Add a group photo");
    expect(getTrainingFieldStep(field)).toBe(2);

    const roundTrip = toTrainingFormConfigurationCreateCandidate(builder);
    expect(roundTrip.sections[0]?.fields[0]?.renderer).toBe("image_uploader");
    expect(roundTrip.sections[0]?.fields[0]?.composite_config?.frontend_settings).toMatchObject({
      tooltip: "Add a group photo", step: null, upload: { allowed_mime_types: ["image/png"] },
    });
  });
});
