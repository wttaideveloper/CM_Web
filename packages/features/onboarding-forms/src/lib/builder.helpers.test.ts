import { describe, expect, it } from "vitest";

import { buildFormPayload, findDuplicateFieldKey, hydrateSections, joinOptions, parseOptions, updateOptionLabel } from "./builder.helpers";
import { fieldTypes } from "./builder.constants";
import type { BuilderForm } from "../types/builder.types";

describe("onboarding form builder serialization", () => {
  it("preserves a distinct saved value when an option label is edited", () => {
    const edited = updateOptionLabel(
      [{ value: "fitness", label: "Fitness" }, { value: "wellness", label: "Wellness" }],
      0,
      "Fitness Coaching",
    );
    expect(edited).toEqual([
      { value: "fitness", label: "Fitness Coaching" },
      { value: "wellness", label: "Wellness" },
    ]);
  });

  it("serializes global and selective assignments and detects duplicate field keys", () => {
    const selectiveForm: BuilderForm = {
      name: "Selective provider form",
      description: "",
      entity_type: "enterprise",
      enterprise_type: null,
      registration_type: "individual",
      scope: "selective",
      status: "draft",
      assignment: {
        profession_codes: ["physician"],
        country_codes: ["IN", "US"],
        specialty_codes: ["cardiology"],
        domain_codes: ["health"],
        pillar_codes: ["care"],
      },
      sections: [{
        id: "section-1",
        title: "Details",
        order: 1,
        fields: [
          { id: "field-1", order: 1, label: "Name", field_key: "full_name", field_type: "text", placeholder: "", help_text: "", required: true, locked: false, visible: true, options: [] },
          { id: "field-2", order: 2, label: "Duplicate", field_key: "full_name", field_type: "text", placeholder: "", help_text: "", required: false, locked: false, visible: true, options: [] },
        ],
      }],
    };
    const payload = buildFormPayload(selectiveForm, "draft", null, "Individual (Professional)");
    expect(payload.scope).toBe("selective");
    expect(payload.assignment).toEqual(selectiveForm.assignment);
    expect(findDuplicateFieldKey(selectiveForm.sections)).toBe("full_name");
  });

  it("round-trips distinct option values and labels through hydration, editing, and serialization", () => {
    const sections = hydrateSections([{
      stable_key: "specialties",
      label: "Specialties",
      position: 1,
      fields: [{
        id: "field-1",
        source: "custom",
        stable_key: "specialty",
        label: "Specialty",
        renderer: "dropdown",
        required: false,
        position: 1,
        options: [{ value: "fitness", label: "Fitness", position: 1 }],
      }],
    }]);
    const field = sections[0]?.fields[0];
    expect(field?.optionItems).toEqual([{ value: "fitness", label: "Fitness" }]);
    expect(field?.options).toEqual(["Fitness"]);
    expect(parseOptions(joinOptions(field?.optionItems ?? []))).toEqual([
      { value: "fitness", label: "Fitness" },
    ]);
    expect(parseOptions("India, US")).toEqual([
      { value: "India", label: "India" },
      { value: "US", label: "US" },
    ]);

    const payload = buildFormPayload({
      name: "Provider form",
      description: "",
      entity_type: "enterprise",
      enterprise_type: null,
      registration_type: "individual",
      status: "draft",
      sections,
    }, "draft", null, "Individual (Professional)");
    expect(payload.sections[0]?.fields[0]?.options).toEqual([
      { value: "fitness", label: "Fitness", position: 1 },
    ]);
  });

  it("exposes all canonical renderers and serializes individual field settings", () => {
    const form: BuilderForm = {
      name: "Individual registration",
      description: "",
      entity_type: "enterprise",
      enterprise_type: null,
      registration_type: "individual",
      scope: "selective",
      status: "draft",
      sections: [{
        id: "section-local",
        title: "Details",
        order: 1,
        fields: fieldTypes.map((fieldType, index) => ({
          id: `field-${index}`,
          order: index + 1,
          label: fieldType,
          field_key: `${fieldType}_${index}`,
          field_type: fieldType,
          placeholder: "",
          help_text: "",
          required: false,
          locked: false,
          visible: true,
          source: "custom",
          options: ["One", "Two"],
          validation: { min: 1, max: 10 },
          composite_config: {
            frontend_settings: {
              step: 2,
              tooltip: "Explain",
              visibility: { field_key: "consent", operator: "equals", value: "yes" },
              content_visibility: "admin_only",
              upload: { allowed_mime_types: ["image/png"], max_file_size_mb: 4 },
            },
          },
        })),
      }],
    };

    const payload = buildFormPayload(form, "draft", null, "Individual (Professional)");
    expect(payload.registration_type).toBe("individual");
    expect(payload.scope).toBe("selective");
    expect(payload.sections[0]?.fields.map((field) => field.renderer)).toEqual([...fieldTypes]);
    expect(payload.sections[0]?.fields[0]?.options).toEqual([
      { value: "One", label: "One", position: 1 },
      { value: "Two", label: "Two", position: 2 },
    ]);
    expect(payload.sections[0]?.fields[0]?.composite_config?.frontend_settings).toMatchObject({
      step: 2,
      visibility: { field_key: "consent" },
      upload: { max_file_size_mb: 4 },
    });
  });

  it("serializes core fields in the documented shape and preserves legacy Enterprise payloads", () => {
      const individualForm: BuilderForm = {
        name: "Provider form",
        description: "",
        entity_type: "enterprise",
        enterprise_type: null,
        registration_type: "individual",
        scope: "global",
        status: "draft",
        sections: [{
          id: "section-local",
          stable_key: "about_you",
          title: "About you",
          order: 1,
          fields: [{
            id: "local-field",
            order: 1,
            label: "Full name",
            field_key: "full_name",
            field_type: "text",
            placeholder: "",
            help_text: "",
            required: true,
            locked: false,
            visible: true,
            source: "core",
            core_key: "full_name",
            options: [],
          }],
        }],
      };
      const individualPayload = buildFormPayload(individualForm, "draft", null, "Individual (Professional)");
      expect(individualPayload.sections[0]).toMatchObject({
        stable_key: "about_you",
        label: "About you",
        position: 1,
        fields: [{ source: "core", core_key: "full_name", renderer: "text", required: true, position: 1 }],
      });
      expect(individualPayload.sections[0]?.fields[0]).not.toHaveProperty("field_type");

      const enterpriseForm: BuilderForm = {
        ...individualForm,
        registration_type: "enterprise",
        sections: [{
          id: "local-section",
          title: "Contact",
          order: 1,
          fields: [{
            id: "local-email",
            order: 1,
            label: "Email",
            field_key: "email",
            field_type: "email",
            placeholder: "",
            help_text: "",
            required: true,
            locked: false,
            visible: true,
            options: [],
          }],
        }],
      };
      const enterprisePayload = buildFormPayload(enterpriseForm, "draft", "Healthcare", "Enterprise (Business)");
      expect(enterprisePayload.sections[0]?.fields[0]).toMatchObject({
        label: "Email",
        field_key: "email",
        field_type: "email",
        options: [],
      });
      expect(enterprisePayload.sections[0]?.fields[0]).not.toHaveProperty("renderer");
  });
});
