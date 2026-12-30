import { describe, expect, it } from "vitest";

import { isPreviewConditionMet, isPreviewFieldVisible } from "./individual-preview.helpers";
import type { BuilderField } from "../types/builder.types";

function field(overrides: Partial<BuilderField> = {}): BuilderField {
  return {
    id: "dependent",
    order: 1,
    label: "Other profession",
    field_key: "other_profession",
    field_type: "text",
    placeholder: "",
    help_text: "",
    required: false,
    locked: false,
    visible: true,
    options: [],
    composite_config: {
      frontend_settings: {
        visibility: { field_key: "profession", operator: "equals", value: "other" },
      },
    },
    ...overrides,
  };
}

describe("individual preview visibility", () => {
  it("only shows conditionally visible fields when the applicant answer matches", () => {
    const dependent = field();
    expect(isPreviewConditionMet(dependent, { profession: "physician" })).toBe(false);
    expect(isPreviewConditionMet(dependent, { profession: "other" })).toBe(true);
    expect(isPreviewFieldVisible(dependent, { profession: "physician" }, "applicant")).toBe(false);
  });

  it("keeps admin-only and hidden fields available to the admin preview only", () => {
    const adminOnly = field({
      composite_config: { frontend_settings: { admin_only: true } },
    });
    expect(isPreviewFieldVisible(adminOnly, {}, "applicant")).toBe(false);
    expect(isPreviewFieldVisible(adminOnly, {}, "admin")).toBe(true);
    expect(isPreviewFieldVisible(field({ visible: false }), {}, "applicant")).toBe(false);
  });
});
