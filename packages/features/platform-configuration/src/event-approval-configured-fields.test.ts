import { describe, expect, it } from "vitest";
import {
  getApprovalConfiguredSections,
} from "./event-approval-configured-fields";
import type {
  EventApprovalReview,
  HistoricalEventFormConfigurationVersion,
} from "./event-approval-review.types";

function configuredField(
  overrides: Partial<HistoricalEventFormConfigurationVersion["sections"][number]["fields"][number]> = {},
): HistoricalEventFormConfigurationVersion["sections"][number]["fields"][number] {
  return {
    id: "field-id",
    source: "custom",
    core_key: null,
    stable_key: "field_key",
    label: "Configured field",
    value_type: "string",
    renderer: "text",
    options: [],
    composite_config: null,
    visibility: "published",
    position: 1,
    is_enabled: true,
    ...overrides,
  };
}

const event: EventApprovalReview = {
  id: "event-id",
  enterprise_id: "enterprise-id",
  title: "Event",
  category: "Health",
  status: "pending_approval",
  start_date: "2026-12-17T10:00:00",
  custom_values: [{ field_id: "custom-id", value: "Saved custom value" }],
};

describe("getApprovalConfiguredSections", () => {
  it("uses configured section and field order and omits disabled items", () => {
    const version: HistoricalEventFormConfigurationVersion = {
      id: "version-id",
      configuration_id: "configuration-id",
      sections: [
        {
          label: "Second section",
          position: 2,
          is_enabled: true,
          fields: [configuredField({ id: "second-field", position: 1 })],
        },
        {
          label: "Disabled section",
          position: 0,
          is_enabled: false,
          fields: [configuredField()],
        },
        {
          label: "First section",
          position: 1,
          is_enabled: true,
          fields: [
            configuredField({ id: "later-field", label: "Later", position: 2 }),
            configuredField({ id: "earlier-field", label: "Earlier", position: 1 }),
            configuredField({ id: "hidden-field", is_enabled: false, position: 0 }),
          ],
        },
      ],
    };

    const sections = getApprovalConfiguredSections(version, event);

    expect(sections.map((section) => section.label)).toEqual(["First section", "Second section"]);
    expect(sections[0]?.fields.map((field) => field.label)).toEqual(["Earlier", "Later"]);
  });

  it("resolves custom values by field ID and core values by configured key", () => {
    const version: HistoricalEventFormConfigurationVersion = {
      id: "version-id",
      configuration_id: "configuration-id",
      sections: [{
        label: "Details",
        position: 1,
        is_enabled: true,
        fields: [
          configuredField({ id: "custom-id", label: "Custom", stable_key: "custom_key" }),
          configuredField({
            id: "date-field",
            source: "core",
            core_key: "start_date",
            stable_key: "start_date",
            label: "Starts",
            position: 2,
          }),
          configuredField({ id: "missing-field", label: "Missing", position: 3 }),
        ],
      }],
    };

    const fields = getApprovalConfiguredSections(version, event)[0]?.fields;

    expect(fields?.map((field) => field.value)).toEqual([
      "Saved custom value",
      "2026-12-17T10:00:00",
      undefined,
    ]);
  });
});
