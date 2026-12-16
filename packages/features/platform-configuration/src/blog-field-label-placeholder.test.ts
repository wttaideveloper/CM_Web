import { describe, expect, it } from "vitest";

import { beginFieldLabelEdit, restoreFieldLabel } from "./blog-field-label-placeholder";

describe("blog field label placeholder helpers", () => {
  it("moves the generated label into the hint when editing begins", () => {
    expect(beginFieldLabelEdit("Dropdown", "e.g., Reference Number")).toEqual({
      label: "",
      placeholder: "Dropdown",
    });
  });

  it("uses the fallback hint when no label has been assigned", () => {
    expect(beginFieldLabelEdit("  ", "e.g., Reference Number")).toEqual({
      label: "",
      placeholder: "e.g., Reference Number",
    });
  });

  it("restores the original label when the input is left empty", () => {
    expect(restoreFieldLabel("", "Dropdown", "e.g., Reference Number")).toBe("Dropdown");
  });

  it("keeps a replacement label typed by the author", () => {
    expect(restoreFieldLabel("Location", "Dropdown", "e.g., Reference Number")).toBe("Location");
  });
});
