import { describe, expect, it } from "vitest";
import { resolveTrainingApprovalConfiguredSections } from "./training-approval-configured-fields";

describe("resolveTrainingApprovalConfiguredSections", () => {
  it("preserves historical section and field order while mapping core and custom values", () => {
    const sections = resolveTrainingApprovalConfiguredSections(
      {
        title: "Training title",
        category: "Wellness",
        start_date: "2026-12-17T10:00:00",
        custom_values: [{ field_id: "field-level", value: "advanced" }],
      },
      {
        definition: {
          sections: [
            {
              id: "section-two",
              label: "Second",
              position: 2,
              fields: [{ id: "field-two", key: "category", label: "Category", type: "text", position: 1 }],
            },
            {
              id: "section-disabled",
              label: "Disabled",
              position: 0,
              is_enabled: false,
              fields: [{ id: "hidden", key: "description", label: "Hidden", type: "text" }],
            },
            {
              id: "section-one",
              label: "First",
              position: 1,
              fields: [
                { id: "title-field", key: "title", label: "Title", type: "text", position: 0 },
                { id: "date-field", key: "start_date", label: "Starts", type: "datetime", position: 1 },
                {
                  id: "field-level",
                  source: "custom",
                  key: "level",
                  label: "Level",
                  type: "select",
                  position: 2,
                  options: [
                    { value: "beginner", label: "Beginner" },
                    { value: "advanced", label: "Advanced" },
                  ],
                },
              ],
            },
          ],
        },
      },
    );

    expect(sections.map((section) => section.title)).toEqual(["First", "Second"]);
    expect(sections[0]?.fields.map((field) => [field.label, field.value])).toEqual([
      ["Starts", "2026-12-17T10:00:00"],
      ["Level", "Advanced"],
    ]);
    expect(sections[1]?.fields[0]?.value).toBe("Wellness");
  });

  it("humanizes unnamed sections and excludes disabled fields", () => {
    const sections = resolveTrainingApprovalConfiguredSections(
      { description: "Course description" },
      {
        sections: [{
          id: "overview",
          title: "Section 1",
          position: 0,
          fields: [
            { id: "description", key: "description", label: "Description", type: "textarea" },
            { id: "disabled", key: "category", label: "Disabled", type: "text", is_enabled: false },
          ],
        }],
      },
    );

    expect(sections[0]?.title).toBe("Basic Information");
    expect(sections[0]?.fields.map((field) => field.label)).toEqual(["Description"]);
  });
});
