import { describe, expect, it } from "vitest";

import {
  buildTrainingConfiguredDisplaySections,
  getTrainingConfiguredFieldAliases,
  resolveTrainingConfiguredFieldValue,
  sortTrainingFormFields,
  sortTrainingFormSections,
} from "./training-configured-display";
import type { TrainingFormConfig, TrainingFormField } from "./training-form-config.service";

function field(overrides: Partial<TrainingFormField>): TrainingFormField {
  return {
    id: "field-id",
    key: "field_key",
    label: "Field",
    type: "text",
    order: 0,
    ...overrides,
  };
}

function config(fields: TrainingFormField[]): TrainingFormConfig {
  return {
    id: "form-1",
    title: "Training form",
    status: "active",
    is_global: true,
    enterprise_ids: [],
    sections: [
      {
        id: "later",
        title: "Second section",
        order: 10,
        fields: [field({ id: "summary-id", key: "summary", label: "Summary", type: "rich_text", order: 2 })],
      },
      { id: "first", title: "First section", order: 1, fields },
    ],
  };
}

describe("configured display helpers", () => {
  it("stable-sorts sections and fields by configured order", () => {
    const sections = [{ id: "b", order: 2 }, { id: "a", order: 1 }, { id: "a2", order: 1 }];
    expect(sortTrainingFormSections(sections).map((section) => section.id)).toEqual(["a", "a2", "b"]);

    const fields = [
      field({ id: "second", key: "second", order: 2 }),
      field({ id: "first", key: "first", order: 1 }),
    ];
    expect(sortTrainingFormFields(fields).map((candidate) => candidate.id)).toEqual(["first", "second"]);
  });

  it("includes uuid, api, stable, label, and camelCase aliases", () => {
    const aliases = getTrainingConfiguredFieldAliases(field({
      id: "uuid",
      key: "custom.deliveryMode",
      apiKey: "legacy_mode",
      stable_key: "mode_v1",
      label: "Delivery Mode",
    }));
    expect(aliases).toContain("uuid");
    expect(aliases).toContain("delivery_mode");
    expect(aliases).toContain("legacy_mode");
    expect(aliases).toContain("mode_v1");
    expect(aliases).toContain("delivery_mode");
  });

  it("resolves custom option labels and free-text Other values from hydrated values", () => {
    const select = field({
      id: "focus-id",
      key: "focus",
      label: "Focus",
      type: "select",
      source: "custom",
      configuredOptions: [
        { value: "a", label: "Alpha", position: 0 },
        { value: "b", label: "Beta", position: 1 },
      ],
    });
    const aliases = getTrainingConfiguredFieldAliases(select);

    expect(resolveTrainingConfiguredFieldValue(select, aliases, {
      hydratedCustomValues: { "focus-id": "a" },
    })).toBe("Alpha");

    expect(resolveTrainingConfiguredFieldValue(select, aliases, {
      customValues: { focus: "A new focus" },
    })).toBe("A new focus");
  });

  it("projects sections in configured order and omits empty values", () => {
    const formConfig = config([
      field({ id: "empty-id", key: "empty", label: "Empty", order: 2 }),
      field({ id: "name-id", key: "name", label: "Name", order: 1 }),
    ]);
    const sections = buildTrainingConfiguredDisplaySections(formConfig, (candidate, aliases) =>
      resolveTrainingConfiguredFieldValue(candidate, aliases, {
        formValues: { empty: "", name: "Ada" },
        record: { summary: "<p>Summary</p>" },
      }),
    );

    expect(sections.map((section) => section.title)).toEqual(["First section", "Second section"]);
    expect(sections[0]?.fields.map((candidate) => candidate.label)).toEqual(["Name"]);
    expect(sections[0]?.fields[0]?.kind).toBe("text");
    expect(sections[1]?.fields[0]?.kind).toBe("rich_text");
  });

  it("classifies date, datetime, time, and schedule aliases as date/time values", () => {
    const formConfig = config([
      field({ id: "start-id", key: "starts_at", label: "Starts", type: "text", order: 1 }),
      field({ id: "duration-id", key: "custom_time", label: "Custom time", type: "time", order: 2 }),
    ]);
    const sections = buildTrainingConfiguredDisplaySections(formConfig, (candidate, aliases) =>
      resolveTrainingConfiguredFieldValue(candidate, aliases, {
        formValues: { starts_at: "2026-11-19T15:00:00", custom_time: "14:59" },
      }),
    );

    expect(sections[0]?.fields.map((candidate) => candidate.kind)).toEqual(["date_time", "date_time"]);
  });
});
