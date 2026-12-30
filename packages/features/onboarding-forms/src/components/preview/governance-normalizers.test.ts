import { describe, expect, it } from "vitest";

import { normalizeCollectionItems, normalizeFormAssignment } from "./governance-normalizers";

describe("governance response normalization", () => {
  it("normalizes wrapped, raw, and null collections", () => {
    expect(normalizeCollectionItems<{ id: string }>({ items: null })).toEqual([]);
    expect(normalizeCollectionItems<{ id: string }>(null)).toEqual([]);
    expect(normalizeCollectionItems([{ id: "version-1" }])).toEqual([{ id: "version-1" }]);
    expect(normalizeCollectionItems({ items: [{ id: "audit-1" }] })).toEqual([{ id: "audit-1" }]);
  });

  it("normalizes missing and null assignment code arrays", () => {
    expect(normalizeFormAssignment({
      profession_codes: null,
      country_codes: ["IN", null, 1],
      specialty_codes: undefined,
      domain_codes: ["health"],
      pillar_codes: null,
    })).toEqual({
      profession_codes: [],
      country_codes: ["IN"],
      specialty_codes: [],
      domain_codes: ["health"],
      pillar_codes: [],
    });
  });
});
