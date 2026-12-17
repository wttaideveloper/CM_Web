import { describe, expect, it } from "vitest";

import { serializeCustomFieldValue } from "./event-custom-field-values";
import type { ActiveEventFormField } from "./events.service";

function createField(overrides: Partial<ActiveEventFormField>): ActiveEventFormField {
  return {
    id: "field-1",
    source: "custom",
    core_key: null,
    stable_key: "event_schedule_brochure",
    label: "Event Schedule Brochure",
    renderer: "file_upload",
    value_type: "string",
    required: false,
    position: 0,
    is_enabled: true,
    placeholder: null,
    help_text: null,
    options: [],
    validation: {},
    composite_config: null,
    ...overrides,
  };
}

describe("serializeCustomFieldValue", () => {
  it("serializes repeatable media entries as a string when the configured field expects a string", () => {
    expect(serializeCustomFieldValue(createField({}), ["https://example.test/agenda.pdf", "https://example.test/guide.pdf"]))
      .toBe("https://example.test/agenda.pdf, https://example.test/guide.pdf");
  });

  it("serializes an empty repeatable media field as null", () => {
    expect(serializeCustomFieldValue(createField({}), [])).toBeNull();
  });

  it("preserves arrays for fields configured to accept multiple string values", () => {
    expect(serializeCustomFieldValue(createField({ renderer: "multi_select", value_type: "string[]" }), ["morning", "evening"]))
      .toEqual(["morning", "evening"]);
  });

  it("retains numeric and boolean value serialization", () => {
    expect(serializeCustomFieldValue(createField({ renderer: "number", value_type: "number" }), "12.5")).toBe(12.5);
    expect(serializeCustomFieldValue(createField({ renderer: "number", value_type: "string" }), "12.5")).toBe(12.5);
    expect(serializeCustomFieldValue(createField({ renderer: "checkbox", value_type: "boolean" }), "true")).toBe(true);
  });
});
