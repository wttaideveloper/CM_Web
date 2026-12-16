import { describe, expect, it } from "vitest";

import { toTrainingUploadPercent } from "./training-upload-progress";

describe("toTrainingUploadPercent", () => {
  it("reports zero for indeterminate or invalid byte counts", () => {
    expect(toTrainingUploadPercent(0, 100)).toBe(0);
    expect(toTrainingUploadPercent(10, 0)).toBe(0);
    expect(toTrainingUploadPercent(-1, 100)).toBe(0);
    expect(toTrainingUploadPercent(10, Number.NaN)).toBe(0);
  });

  it("returns a clamped rounded integer percentage", () => {
    expect(toTrainingUploadPercent(25, 100)).toBe(25);
    expect(toTrainingUploadPercent(333, 1000)).toBe(33);
    expect(toTrainingUploadPercent(999, 100)).toBe(100);
    expect(toTrainingUploadPercent(1, 3)).toBe(33);
  });
});
